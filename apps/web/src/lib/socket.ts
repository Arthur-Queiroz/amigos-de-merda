import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@amigos/shared';

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socketInstance: GameSocket | null = null;

export function getSocket(): GameSocket {
  if (!socketInstance) {
    socketInstance = io({
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
  }
  return socketInstance;
}

const PROFILE_KEY = 'amigos_profile';
const SESSION_PREFIX = 'amigos_session_';

export interface SavedProfile {
  nickname: string;
  avatarId: string;
}

export function loadProfile(): SavedProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedProfile>;
      return {
        nickname: parsed.nickname ?? '',
        avatarId: parsed.avatarId ?? 'devil',
      };
    }
  } catch {
    // ignore
  }
  return { nickname: '', avatarId: 'devil' };
}

export function saveProfile(profile: SavedProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function loadRoomSession(code: string): string | null {
  try {
    return sessionStorage.getItem(`${SESSION_PREFIX}${code.toUpperCase()}`);
  } catch {
    return null;
  }
}

export function saveRoomSession(code: string, token: string): void {
  try {
    sessionStorage.setItem(`${SESSION_PREFIX}${code.toUpperCase()}`, token);
  } catch {
    // ignore
  }
}

export function clearRoomSession(code: string): void {
  try {
    sessionStorage.removeItem(`${SESSION_PREFIX}${code.toUpperCase()}`);
  } catch {
    // ignore
  }
}
