import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { deckUpsertSchema, questionCreateSchema } from '@amigos/shared';
import {
  clearAdminCookie,
  getAdminSession,
  requireAdmin,
  setAdminCookie,
  verifyAdminCredentials,
} from '../auth/adminAuth.js';
import {
  addQuestionsBulk,
  addQuestionToDeck,
  createDeck,
  deleteDeck,
  deleteQuestion,
  getDeckDetail,
  listDecks,
  updateDeck,
} from '../db/index.js';
import type { RoomManager } from '../game/RoomManager.js';

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

const importSchema = z.object({
  format: z.enum(['json', 'csv']),
  content: z.string().min(1),
});

function parseCsvQuestions(content: string): string[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (i === 0 && /^(text|pergunta|question)$/i.test(line.replace(/^"|"$/g, ''))) continue;
    const cleaned = line.replace(/^"|"$/g, '').replace(/""/g, '"').trim();
    if (cleaned) items.push(cleaned);
  }
  return items;
}

export function registerApiRoutes(app: FastifyInstance, roomManager: RoomManager): void {
  app.get('/healthz', async () => ({ ok: true, service: 'amigos' }));

  app.get('/api/decks', async () => ({ decks: listDecks(true) }));

  app.get<{ Querystring: { q?: string } }>('/api/rooms', async (req) => ({
    rooms: roomManager.listPublicRooms(req.query.q),
  }));

  app.get<{ Params: { code: string } }>('/api/rooms/:code', async (req, reply) => {
    const meta = roomManager.getRoomMeta(req.params.code);
    if (!meta) return reply.code(404).send({ error: 'Sala não encontrada' });
    return { room: meta };
  });

  // Admin auth
  app.get('/api/admin/me', async (req) => {
    const session = getAdminSession(req);
    return { authenticated: Boolean(session), username: session?.username ?? null };
  });

  app.post('/api/admin/login', async (req, reply) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Usuário e senha são obrigatórios.' });
    }
    if (!verifyAdminCredentials(parsed.data.username, parsed.data.password)) {
      return reply.code(401).send({ error: 'Credenciais inválidas.' });
    }
    setAdminCookie(reply, parsed.data.username.trim());
    return { ok: true, username: parsed.data.username.trim() };
  });

  app.post('/api/admin/logout', async (_req, reply) => {
    clearAdminCookie(reply);
    return { ok: true };
  });

  // Admin decks CRUD
  app.get('/api/admin/decks', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    return { decks: listDecks(false) };
  });

  app.get<{ Params: { id: string } }>('/api/admin/decks/:id', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const detail = getDeckDetail(Number(req.params.id));
    if (!detail) return reply.code(404).send({ error: 'Baralho não encontrado.' });
    return { deck: detail };
  });

  app.post('/api/admin/decks', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const parsed = deckUpsertSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' });
    }
    const created = createDeck(parsed.data);
    return reply.code(201).send({ deck: created });
  });

  app.put<{ Params: { id: string } }>('/api/admin/decks/:id', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const parsed = deckUpsertSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' });
    }
    const updated = updateDeck(Number(req.params.id), parsed.data);
    if (!updated) return reply.code(404).send({ error: 'Baralho não encontrado.' });
    return { deck: updated };
  });

  app.delete<{ Params: { id: string } }>('/api/admin/decks/:id', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const ok = deleteDeck(Number(req.params.id));
    if (!ok) return reply.code(404).send({ error: 'Baralho não encontrado.' });
    return { ok: true };
  });

  // Admin questions CRUD
  app.post<{ Params: { id: string } }>('/api/admin/decks/:id/questions', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const parsed = questionCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message ?? 'Pergunta inválida.' });
    }
    const question = addQuestionToDeck(Number(req.params.id), parsed.data.text);
    if (!question) return reply.code(404).send({ error: 'Baralho não encontrado.' });
    return reply.code(201).send({ question });
  });

  app.delete<{ Params: { questionId: string } }>(
    '/api/admin/questions/:questionId',
    async (req, reply) => {
      if (!(await requireAdmin(req, reply))) return;
      const ok = deleteQuestion(Number(req.params.questionId));
      if (!ok) return reply.code(404).send({ error: 'Pergunta não encontrada.' });
      return { ok: true };
    }
  );

  // Import & export
  app.post<{ Params: { id: string } }>('/api/admin/decks/:id/import', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const parsed = importSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Formato inválido.' });
    }

    let items: string[] = [];
    if (parsed.data.format === 'csv') {
      items = parseCsvQuestions(parsed.data.content);
    } else {
      try {
        const json = JSON.parse(parsed.data.content) as unknown;
        if (Array.isArray(json)) {
          items = json.filter((x): x is string => typeof x === 'string');
        } else if (typeof json === 'object' && json !== null) {
          const obj = json as { questions?: string[] };
          if (Array.isArray(obj.questions)) {
            items = obj.questions.filter((x): x is string => typeof x === 'string');
          }
        }
      } catch {
        return reply.code(400).send({ error: 'JSON inválido.' });
      }
    }

    if (items.length === 0) {
      return reply.code(400).send({ error: 'Nenhuma pergunta válida encontrada.' });
    }

    const added = addQuestionsBulk(Number(req.params.id), items);
    return { ok: true, added };
  });

  app.get<{ Params: { id: string } }>('/api/admin/decks/:id/export', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const detail = getDeckDetail(Number(req.params.id));
    if (!detail) return reply.code(404).send({ error: 'Baralho não encontrado.' });
    return {
      name: detail.name,
      description: detail.description,
      language: detail.language,
      tag: detail.tag,
      questions: detail.questions.map((q) => q.text),
    };
  });
}
