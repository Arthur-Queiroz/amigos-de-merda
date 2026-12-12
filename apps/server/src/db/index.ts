import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { eq, inArray } from 'drizzle-orm';
import type { DeckDetail, DeckSummary, QuestionDTO } from '@amigos/shared';
import { config } from '../config.js';
import { decks, questions } from './schema.js';
import { SEED_DECKS } from './seed-data.js';

fs.mkdirSync(path.dirname(config.databasePath), { recursive: true });

const sqlite = new Database(config.databasePath);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS decks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    language TEXT NOT NULL DEFAULT 'pt-BR',
    tag TEXT NOT NULL DEFAULT 'Custom',
    is_default INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    deck_id INTEGER NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
    text TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_questions_deck_id ON questions(deck_id);
`);

export const db = drizzle(sqlite, { schema: { decks, questions } });

function slugify(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || `deck-${Date.now()}`;
}

export function seedDefaultDecksIfNeeded(): void {
  const now = new Date().toISOString();
  const tx = sqlite.transaction(() => {
    for (const seed of SEED_DECKS) {
      let deckRow = db.select().from(decks).where(eq(decks.slug, seed.slug)).get();
      if (!deckRow) {
        deckRow = db
          .insert(decks)
          .values({
            slug: seed.slug,
            name: seed.name,
            description: seed.description,
            language: seed.language,
            tag: seed.tag,
            isDefault: true,
            isActive: true,
            createdAt: now,
            updatedAt: now,
          })
          .returning()
          .get();
      }

      const existingTexts = new Set(
        db
          .select({ text: questions.text })
          .from(questions)
          .where(eq(questions.deckId, deckRow.id))
          .all()
          .map((q) => q.text)
      );

      const missing = seed.questions
        .filter((text) => !existingTexts.has(text))
        .map((text) => ({ deckId: deckRow!.id, text }));

      if (missing.length > 0) {
        db.insert(questions).values(missing).run();
      }
    }
  });
  tx();
}

export function listDecks(onlyActive = false): DeckSummary[] {
  const rows = onlyActive
    ? db.select().from(decks).where(eq(decks.isActive, true)).all()
    : db.select().from(decks).all();

  const counts = sqlite
    .prepare(`SELECT deck_id, COUNT(*) as cnt FROM questions GROUP BY deck_id`)
    .all() as Array<{ deck_id: number; cnt: number }>;

  const countMap = new Map(counts.map((r) => [r.deck_id, r.cnt]));

  return rows.map((d) => ({
    id: d.id,
    slug: d.slug,
    name: d.name,
    description: d.description,
    language: d.language,
    tag: d.tag,
    isDefault: Boolean(d.isDefault),
    isActive: Boolean(d.isActive),
    questionCount: countMap.get(d.id) ?? 0,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  }));
}

export function getDeckDetail(deckId: number): DeckDetail | null {
  const summary = listDecks(false).find((d) => d.id === deckId);
  if (!summary) return null;

  const items = db
    .select()
    .from(questions)
    .where(eq(questions.deckId, deckId))
    .all()
    .map(
      (q): QuestionDTO => ({
        id: q.id,
        deckId: q.deckId,
        text: q.text,
      })
    );

  return {
    ...summary,
    questions: items,
  };
}

export function createDeck(input: {
  name: string;
  description: string;
  language: string;
  tag: string;
  isActive: boolean;
}): DeckSummary {
  const now = new Date().toISOString();
  let slug = slugify(input.name);
  const exists = db.select().from(decks).where(eq(decks.slug, slug)).get();
  if (exists) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }

  const inserted = db
    .insert(decks)
    .values({
      slug,
      name: input.name,
      description: input.description,
      language: input.language,
      tag: input.tag,
      isDefault: false,
      isActive: input.isActive,
      createdAt: now,
      updatedAt: now,
    })
    .returning()
    .get();

  return {
    id: inserted.id,
    slug: inserted.slug,
    name: inserted.name,
    description: inserted.description,
    language: inserted.language,
    tag: inserted.tag,
    isDefault: false,
    isActive: Boolean(inserted.isActive),
    questionCount: 0,
    createdAt: inserted.createdAt,
    updatedAt: inserted.updatedAt,
  };
}

export function updateDeck(
  deckId: number,
  input: {
    name: string;
    description: string;
    language: string;
    tag: string;
    isActive: boolean;
  }
): DeckSummary | null {
  const existing = db.select().from(decks).where(eq(decks.id, deckId)).get();
  if (!existing) return null;

  db.update(decks)
    .set({
      name: input.name,
      description: input.description,
      language: input.language,
      tag: input.tag,
      isActive: input.isActive,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(decks.id, deckId))
    .run();

  return listDecks(false).find((d) => d.id === deckId) ?? null;
}

export function deleteDeck(deckId: number): boolean {
  const res = db.delete(decks).where(eq(decks.id, deckId)).run();
  return res.changes > 0;
}

export function addQuestionToDeck(deckId: number, text: string): QuestionDTO | null {
  const deck = db.select().from(decks).where(eq(decks.id, deckId)).get();
  if (!deck) return null;

  const inserted = db
    .insert(questions)
    .values({ deckId, text: text.trim() })
    .returning()
    .get();

  db.update(decks)
    .set({ updatedAt: new Date().toISOString() })
    .where(eq(decks.id, deckId))
    .run();

  return { id: inserted.id, deckId: inserted.deckId, text: inserted.text };
}

export function addQuestionsBulk(deckId: number, texts: string[]): number {
  const deck = db.select().from(decks).where(eq(decks.id, deckId)).get();
  if (!deck || texts.length === 0) return 0;

  let added = 0;
  const tx = sqlite.transaction(() => {
    for (const raw of texts) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      db.insert(questions)
        .values({ deckId, text: trimmed.slice(0, 260) })
        .run();
      added += 1;
    }
    db.update(decks)
      .set({ updatedAt: new Date().toISOString() })
      .where(eq(decks.id, deckId))
      .run();
  });
  tx();
  return added;
}

export function deleteQuestion(questionId: number): boolean {
  const res = db.delete(questions).where(eq(questions.id, questionId)).run();
  return res.changes > 0;
}

export function loadQuestionsForDecks(
  deckIds: number[]
): Array<{ id: number; text: string; deckName: string }> {
  if (deckIds.length === 0) return [];

  const selectedDecks = db.select().from(decks).where(inArray(decks.id, deckIds)).all();
  const deckNameMap = new Map(selectedDecks.map((d) => [d.id, d.name]));

  const rows = db.select().from(questions).where(inArray(questions.deckId, deckIds)).all();
  return rows.map((r) => ({
    id: r.id,
    text: r.text,
    deckName: deckNameMap.get(r.deckId) ?? 'Baralho',
  }));
}

export function closeDatabase(): void {
  sqlite.close();
}
