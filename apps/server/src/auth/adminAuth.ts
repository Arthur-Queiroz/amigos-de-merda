import crypto from 'node:crypto';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { config } from '../config.js';

const COOKIE_NAME = 'amigos_admin';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;

function sign(payload: string): string {
  return crypto
    .createHmac('sha256', config.sessionSecret)
    .update(payload)
    .digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getAdminAccounts(): Array<{ username: string; password: string }> {
  const accounts: Array<{ username: string; password: string }> = [
    { username: config.adminUsername, password: config.adminPassword },
  ];

  if (config.adminUsersRaw.trim()) {
    for (const entry of config.adminUsersRaw.split(/[\n,]+/)) {
      const idx = entry.indexOf(':');
      if (idx <= 0) continue;
      const u = entry.slice(0, idx).trim();
      const p = entry.slice(idx + 1);
      if (u && p) accounts.push({ username: u, password: p });
    }
  }

  return accounts;
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  const trimmed = username.trim();
  let matched = false;
  for (const acc of getAdminAccounts()) {
    const uOk = safeEqual(trimmed, acc.username);
    const pOk = safeEqual(password, acc.password);
    if (uOk && pOk) matched = true;
  }
  return matched;
}

export function createAdminToken(username: string): string {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ u: username, exp })).toString('base64url');
  const sig = sign(payload);
  return `${payload}.${sig}`;
}

export function verifyAdminToken(token: string | undefined): { username: string } | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = sign(payload);
  if (!safeEqual(sig, expected)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      u?: string;
      exp?: number;
    };
    if (!parsed.u || !parsed.exp || parsed.exp < Date.now()) return null;
    return { username: parsed.u };
  } catch {
    return null;
  }
}

export function setAdminCookie(reply: FastifyReply, username: string): void {
  const token = createAdminToken(username);
  reply.setCookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export function clearAdminCookie(reply: FastifyReply): void {
  reply.clearCookie(COOKIE_NAME, { path: '/' });
}

export function getAdminSession(request: FastifyRequest): { username: string } | null {
  const token = request.cookies[COOKIE_NAME];
  return verifyAdminToken(token);
}

export async function requireAdmin(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<{ username: string } | null> {
  const session = getAdminSession(request);
  if (!session) {
    reply.code(401).send({ error: 'Não autenticado' });
    return null;
  }
  return session;
}
