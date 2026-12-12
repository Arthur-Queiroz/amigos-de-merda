import crypto from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import {
  REACTION_EMOJIS,
  type ClientToServerEvents,
  type GamePhase,
  type PlayerPublicState,
  type PublicRoomSummary,
  type QuestionInstance,
  type RoomSettings,
  type RoomStatePayload,
  type RoundResultInfo,
  type ServerToClientEvents,
  type VoteTallyItem,
} from '@amigos/shared';
import { listDecks, loadQuestionsForDecks } from '../db/index.js';

interface InternalPlayer {
  id: string;
  sessionToken: string;
  socketId: string | null;
  nickname: string;
  avatarId: string;
  score: number;
  isConnected: boolean;
  isWaitingNextRound: boolean;
  disconnectedAt: number | null;
}

interface InternalRoom {
  code: string;
  name: string;
  isPublic: boolean;
  password: string;
  hostId: string;
  phase: GamePhase;
  roundNumber: number;
  settings: RoomSettings;
  players: InternalPlayer[];
  questionDrawPile: Array<{ id: number; text: string; deckName: string }>;
  questionDiscardPile: Array<{ id: number; text: string; deckName: string }>;
  currentQuestion: QuestionInstance | null;
  votes: Map<string, string>; // voterPlayerId -> targetPlayerId
  roundResult: RoundResultInfo | null;
  gameWinnerIds: string[];
  phaseEndsAt: number | null;
  phaseTimer: NodeJS.Timeout | null;
  lastActivityAt: number;
}

type TypedIO = Server<ClientToServerEvents, ServerToClientEvents>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private socketToRoom = new Map<string, { code: string; playerId: string }>();
  private cleanupInterval: NodeJS.Timeout;

  constructor(private io: TypedIO) {
    this.cleanupInterval = setInterval(() => this.cleanupIdleRooms(), 60_000);
  }

  private generateCode(): string {
    for (let attempt = 0; attempt < 20; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase();
  }

  public listPublicRooms(query?: string): PublicRoomSummary[] {
    const decks = listDecks(false);
    const deckNameMap = new Map(decks.map((d) => [d.id, d.name]));
    const q = query?.trim().toLowerCase() ?? '';

    const result: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      const connectedCount = room.players.filter((p) => p.isConnected).length;
      if (connectedCount === 0) continue;

      const matchesCode = q !== '' && room.code.toLowerCase() === q;
      if (!room.isPublic && !matchesCode) continue;

      if (q) {
        const host = room.players.find((p) => p.id === room.hostId);
        const hay = `${room.name} ${room.code} ${host?.nickname ?? ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }

      const host = room.players.find((p) => p.id === room.hostId);
      result.push({
        code: room.code,
        name: room.name,
        hostNickname: host?.nickname ?? 'Host',
        playerCount: connectedCount,
        maxPlayers: room.settings.maxPlayers,
        phase: room.phase,
        hasPassword: room.password.length > 0,
        deckNames: room.settings.selectedDeckIds
          .map((id) => deckNameMap.get(id))
          .filter((n): n is string => Boolean(n)),
      });
    }

    return result.sort((a, b) => b.playerCount - a.playerCount);
  }

  public getRoomMeta(code: string): PublicRoomSummary | null {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return null;
    const decks = listDecks(false);
    const deckNameMap = new Map(decks.map((d) => [d.id, d.name]));
    const host = room.players.find((p) => p.id === room.hostId);
    return {
      code: room.code,
      name: room.name,
      hostNickname: host?.nickname ?? 'Host',
      playerCount: room.players.filter((p) => p.isConnected).length,
      maxPlayers: room.settings.maxPlayers,
      phase: room.phase,
      hasPassword: room.password.length > 0,
      deckNames: room.settings.selectedDeckIds
        .map((id) => deckNameMap.get(id))
        .filter((n): n is string => Boolean(n)),
    };
  }

  public createRoom(
    socket: TypedSocket,
    input: {
      roomName: string;
      isPublic: boolean;
      password: string;
      nickname: string;
      avatarId: string;
      sessionToken?: string;
    }
  ): { code: string; sessionToken: string; playerId: string } {
    this.leaveCurrentRoom(socket);

    const activeDecks = listDecks(true);
    const defaultDeckIds = activeDecks.slice(0, 1).map((d) => d.id);

    const code = this.generateCode();
    const playerId = randomId('p');
    const sessionToken = input.sessionToken || randomId('tok');

    const player: InternalPlayer = {
      id: playerId,
      sessionToken,
      socketId: socket.id,
      nickname: input.nickname,
      avatarId: input.avatarId,
      score: 0,
      isConnected: true,
      isWaitingNextRound: false,
      disconnectedAt: null,
    };

    const room: InternalRoom = {
      code,
      name: input.roomName,
      isPublic: input.isPublic,
      password: input.password ?? '',
      hostId: playerId,
      phase: 'LOBBY',
      roundNumber: 0,
      settings: {
        maxPlayers: 10,
        pointsToWin: 5,
        roundTimerSeconds: 30,
        allowSelfVote: true,
        tieBreakerMode: 'all_tied',
        selectedDeckIds: defaultDeckIds,
      },
      players: [player],
      questionDrawPile: [],
      questionDiscardPile: [],
      currentQuestion: null,
      votes: new Map(),
      roundResult: null,
      gameWinnerIds: [],
      phaseEndsAt: null,
      phaseTimer: null,
      lastActivityAt: Date.now(),
    };

    this.rooms.set(code, room);
    this.socketToRoom.set(socket.id, { code, playerId });
    socket.join(code);
    this.broadcastRoomState(room);

    return { code, sessionToken, playerId };
  }

  public joinRoom(
    socket: TypedSocket,
    input: {
      code: string;
      password: string;
      nickname: string;
      avatarId: string;
      sessionToken?: string;
    }
  ): { ok: true; code: string; sessionToken: string; playerId: string } | { ok: false; error: string } {
    const code = input.code.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Sala não encontrada. Verifique o código.' };

    if (input.sessionToken) {
      const existing = room.players.find((p) => p.sessionToken === input.sessionToken);
      if (existing) {
        const currentRef = this.socketToRoom.get(socket.id);
        if (!currentRef || currentRef.code !== code || currentRef.playerId !== existing.id) {
          this.leaveCurrentRoom(socket);
        }
        existing.socketId = socket.id;
        existing.isConnected = true;
        existing.disconnectedAt = null;
        existing.nickname = input.nickname || existing.nickname;
        existing.avatarId = input.avatarId || existing.avatarId;
        this.socketToRoom.set(socket.id, { code, playerId: existing.id });
        socket.join(code);
        room.lastActivityAt = Date.now();
        this.broadcastRoomState(room);
        return { ok: true, code, sessionToken: existing.sessionToken, playerId: existing.id };
      }
    }

    if (room.password && room.password !== (input.password ?? '')) {
      return { ok: false, error: 'Senha incorreta para entrar nesta sala.' };
    }

    const activeCount = room.players.filter((p) => p.isConnected).length;
    if (activeCount >= room.settings.maxPlayers) {
      return { ok: false, error: 'Esta sala já está cheia.' };
    }

    this.leaveCurrentRoom(socket);

    const playerId = randomId('p');
    const sessionToken = input.sessionToken || randomId('tok');
    const player: InternalPlayer = {
      id: playerId,
      sessionToken,
      socketId: socket.id,
      nickname: input.nickname,
      avatarId: input.avatarId,
      score: 0,
      isConnected: true,
      isWaitingNextRound: room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER',
      disconnectedAt: null,
    };

    room.players.push(player);
    room.lastActivityAt = Date.now();
    this.socketToRoom.set(socket.id, { code, playerId });
    socket.join(code);

    this.io.to(code).emit('room:toast', {
      type: 'info',
      message: `${player.nickname} entrou na sala!`,
    });

    this.broadcastRoomState(room);
    return { ok: true, code, sessionToken, playerId };
  }

  public reconnectRoom(
    socket: TypedSocket,
    codeRaw: string,
    sessionToken: string
  ): { ok: true; code: string; playerId: string } | { ok: false; error: string } {
    const code = codeRaw.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };

    const player = room.players.find((p) => p.sessionToken === sessionToken);
    if (!player) return { ok: false, error: 'Sessão expirada.' };

    const currentRef = this.socketToRoom.get(socket.id);
    if (!currentRef || currentRef.code !== code || currentRef.playerId !== player.id) {
      this.leaveCurrentRoom(socket);
    }

    player.socketId = socket.id;
    player.isConnected = true;
    player.disconnectedAt = null;
    this.socketToRoom.set(socket.id, { code, playerId: player.id });
    socket.join(code);
    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);

    return { ok: true, code, playerId: player.id };
  }

  public handleDisconnect(socket: TypedSocket): void {
    const ref = this.socketToRoom.get(socket.id);
    if (!ref) return;
    this.socketToRoom.delete(socket.id);

    const room = this.rooms.get(ref.code);
    if (!room) return;

    const player = room.players.find((p) => p.id === ref.playerId);
    if (!player || player.socketId !== socket.id) return;

    player.isConnected = false;
    player.socketId = null;
    player.disconnectedAt = Date.now();

    this.ensureHost(room);
    this.broadcastRoomState(room);

    if (room.phase === 'LOBBY') {
      setTimeout(() => {
        const current = this.rooms.get(ref.code);
        if (!current || current.phase !== 'LOBBY') return;
        const idx = current.players.findIndex((x) => x.id === player.id && !x.isConnected);
        if (idx !== -1) {
          current.players.splice(idx, 1);
          if (current.players.filter((x) => x.isConnected).length === 0) {
            this.clearTimer(current);
            this.rooms.delete(current.code);
            return;
          }
          this.ensureHost(current);
          this.broadcastRoomState(current);
        }
      }, 10_000);
    } else if (room.phase === 'VOTING') {
      this.checkAllVoted(room);
    }
  }

  public leaveCurrentRoom(socket: TypedSocket): void {
    const ref = this.socketToRoom.get(socket.id);
    if (!ref) return;
    this.socketToRoom.delete(socket.id);
    socket.leave(ref.code);

    const room = this.rooms.get(ref.code);
    if (!room) return;

    const idx = room.players.findIndex((p) => p.id === ref.playerId);
    if (idx === -1) return;
    const [removed] = room.players.splice(idx, 1);

    if (room.players.filter((p) => p.isConnected).length === 0) {
      this.clearTimer(room);
      this.rooms.delete(room.code);
      return;
    }

    this.ensureHost(room);
    this.io.to(room.code).emit('room:toast', {
      type: 'info',
      message: `${removed.nickname} saiu da sala.`,
    });

    if (room.phase === 'VOTING') {
      this.checkAllVoted(room);
    }

    this.broadcastRoomState(room);
  }

  public updateSettings(
    socket: TypedSocket,
    patch: Partial<RoomSettings> & { isPublic?: boolean; password?: string }
  ): { ok: boolean; error?: string } {
    const ctx = this.getSocketRoomAndPlayer(socket);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };
    const { room, player } = ctx;

    if (room.hostId !== player.id) {
      return { ok: false, error: 'Apenas o criador da sala pode alterar configurações.' };
    }
    if (room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER') {
      return { ok: false, error: 'Configurações só podem ser alteradas no lobby.' };
    }

    if (patch.maxPlayers !== undefined) room.settings.maxPlayers = patch.maxPlayers;
    if (patch.pointsToWin !== undefined) room.settings.pointsToWin = patch.pointsToWin;
    if (patch.roundTimerSeconds !== undefined)
      room.settings.roundTimerSeconds = patch.roundTimerSeconds;
    if (patch.allowSelfVote !== undefined) room.settings.allowSelfVote = patch.allowSelfVote;
    if (patch.tieBreakerMode !== undefined) room.settings.tieBreakerMode = patch.tieBreakerMode;
    if (patch.selectedDeckIds !== undefined)
      room.settings.selectedDeckIds = patch.selectedDeckIds;
    if (patch.isPublic !== undefined) room.isPublic = patch.isPublic;
    if (patch.password !== undefined) room.password = patch.password;

    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
    return { ok: true };
  }

  public startGame(socket: TypedSocket): { ok: boolean; error?: string } {
    const ctx = this.getSocketRoomAndPlayer(socket);
    if (!ctx) return { ok: false, error: 'Você não está em uma sala.' };
    const { room, player } = ctx;

    if (room.hostId !== player.id) {
      return { ok: false, error: 'Apenas o criador da sala pode iniciar a partida.' };
    }

    const connected = room.players.filter((p) => p.isConnected);
    if (connected.length < 2) {
      return { ok: false, error: 'São necessários pelo menos 2 jogadores para começar.' };
    }

    if (room.settings.selectedDeckIds.length === 0) {
      return { ok: false, error: 'Selecione pelo menos 1 baralho antes de iniciar.' };
    }

    const loaded = loadQuestionsForDecks(room.settings.selectedDeckIds);
    if (loaded.length < 3) {
      return {
        ok: false,
        error: 'Os baralhos selecionados precisam ter pelo menos 3 perguntas.',
      };
    }

    room.players = connected;
    room.questionDrawPile = shuffle(loaded);
    room.questionDiscardPile = [];
    room.roundNumber = 0;
    room.gameWinnerIds = [];

    for (const p of room.players) {
      p.score = 0;
      p.isWaitingNextRound = false;
    }

    this.startNextRound(room);
    return { ok: true };
  }

  public castVote(
    socket: TypedSocket,
    targetPlayerId: string
  ): { ok: boolean; error?: string } {
    const ctx = this.getSocketRoomAndPlayer(socket);
    if (!ctx) return { ok: false, error: 'Sala não encontrada.' };
    const { room, player } = ctx;

    if (room.phase !== 'VOTING') {
      return { ok: false, error: 'A votação não está aberta agora.' };
    }
    if (player.isWaitingNextRound) {
      return { ok: false, error: 'Você entrará na próxima rodada.' };
    }
    if (room.votes.has(player.id)) {
      return { ok: false, error: 'Você já votou nesta rodada!' };
    }

    const target = room.players.find(
      (p) => p.id === targetPlayerId && p.isConnected && !p.isWaitingNextRound
    );
    if (!target) {
      return { ok: false, error: 'Jogador inválido para votar.' };
    }
    if (!room.settings.allowSelfVote && target.id === player.id) {
      return { ok: false, error: 'Autovoto está desativado nesta sala.' };
    }

    room.votes.set(player.id, target.id);
    room.lastActivityAt = Date.now();

    if (!this.checkAllVoted(room)) {
      this.broadcastRoomState(room);
    }
    return { ok: true };
  }

  public nextRoundNow(socket: TypedSocket): { ok: boolean; error?: string } {
    const ctx = this.getSocketRoomAndPlayer(socket);
    if (!ctx) return { ok: false, error: 'Sala não encontrada.' };
    const { room, player } = ctx;

    if (room.phase !== 'ROUND_END') {
      return { ok: false, error: 'A rodada ainda não terminou.' };
    }
    if (room.hostId !== player.id) {
      return { ok: false, error: 'Apenas o criador da sala pode avançar manualmente.' };
    }

    this.startNextRound(room);
    return { ok: true };
  }

  public playAgain(socket: TypedSocket): { ok: boolean; error?: string } {
    const ctx = this.getSocketRoomAndPlayer(socket);
    if (!ctx) return { ok: false, error: 'Sala não encontrada.' };
    const { room, player } = ctx;

    if (room.hostId !== player.id) {
      return { ok: false, error: 'Apenas o criador da sala pode reiniciar.' };
    }

    this.clearTimer(room);
    room.phase = 'LOBBY';
    room.roundNumber = 0;
    room.currentQuestion = null;
    room.votes.clear();
    room.roundResult = null;
    room.gameWinnerIds = [];
    room.phaseEndsAt = null;

    for (const p of room.players) {
      p.score = 0;
      p.isWaitingNextRound = false;
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  public sendReaction(socket: TypedSocket, emoji: string): void {
    const ctx = this.getSocketRoomAndPlayer(socket);
    if (!ctx) return;
    if (!(REACTION_EMOJIS as readonly string[]).includes(emoji)) return;

    this.io.to(ctx.room.code).emit('room:reaction', {
      id: randomId('rx'),
      emoji,
      playerId: ctx.player.id,
      playerNickname: ctx.player.nickname,
      x: 12 + Math.floor(Math.random() * 76),
    });
  }

  public notifyShutdown(): void {
    clearInterval(this.cleanupInterval);
    for (const room of this.rooms.values()) {
      this.clearTimer(room);
    }
    this.io.emit('server:shutdown', {
      message: 'O servidor está sendo atualizado. A sala será reiniciada em instantes.',
    });
  }

  // --- Internal Helpers ---

  private startNextRound(room: InternalRoom): void {
    this.clearTimer(room);

    const activePlayers = room.players.filter((p) => p.isConnected);
    if (activePlayers.length < 2) {
      room.phase = 'LOBBY';
      room.currentQuestion = null;
      room.votes.clear();
      room.roundResult = null;
      room.phaseEndsAt = null;
      this.io.to(room.code).emit('room:toast', {
        type: 'warning',
        message: 'Jogadores insuficientes (mínimo 2). Voltando ao lobby.',
      });
      this.broadcastRoomState(room);
      return;
    }

    for (const p of activePlayers) {
      p.isWaitingNextRound = false;
    }

    if (room.questionDrawPile.length === 0) {
      room.questionDrawPile = shuffle(room.questionDiscardPile);
      room.questionDiscardPile = [];
    }
    const nextQ = room.questionDrawPile.pop();
    if (!nextQ) {
      room.phase = 'LOBBY';
      this.broadcastRoomState(room);
      return;
    }
    room.questionDiscardPile.push(nextQ);

    room.roundNumber += 1;
    room.votes.clear();
    room.roundResult = null;
    room.currentQuestion = {
      id: randomId('q'),
      questionId: nextQ.id,
      text: nextQ.text,
      deckName: nextQ.deckName,
    };

    room.phase = 'VOTING';
    if (room.settings.roundTimerSeconds > 0) {
      const durationMs = room.settings.roundTimerSeconds * 1000;
      room.phaseEndsAt = Date.now() + durationMs;
      room.phaseTimer = setTimeout(() => {
        this.autoVoteRemainingAndResolve(room);
      }, durationMs);
    } else {
      room.phaseEndsAt = null;
    }

    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
  }

  private checkAllVoted(room: InternalRoom): boolean {
    if (room.phase !== 'VOTING') return false;
    const eligible = room.players.filter((p) => p.isConnected && !p.isWaitingNextRound);
    const allVoted = eligible.length > 0 && eligible.every((p) => room.votes.has(p.id));
    if (allVoted) {
      this.resolveRound(room);
      return true;
    }
    return false;
  }

  private autoVoteRemainingAndResolve(room: InternalRoom): void {
    if (room.phase !== 'VOTING') return;
    const eligible = room.players.filter((p) => p.isConnected && !p.isWaitingNextRound);
    for (const voter of eligible) {
      if (room.votes.has(voter.id)) continue;
      const candidates = room.settings.allowSelfVote
        ? eligible
        : eligible.filter((c) => c.id !== voter.id);
      const pool = candidates.length > 0 ? candidates : eligible;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (picked) {
        room.votes.set(voter.id, picked.id);
      }
    }
    this.resolveRound(room);
  }

  private resolveRound(room: InternalRoom): void {
    this.clearTimer(room);

    const eligible = room.players.filter((p) => p.isConnected && !p.isWaitingNextRound);
    const tallyMap = new Map<string, VoteTallyItem>();

    for (const p of eligible) {
      tallyMap.set(p.id, {
        targetId: p.id,
        targetNickname: p.nickname,
        targetAvatarId: p.avatarId,
        voteCount: 0,
        voters: [],
        isWinner: false,
      });
    }

    let totalVotes = 0;
    for (const [voterId, targetId] of room.votes.entries()) {
      const voter = room.players.find((p) => p.id === voterId);
      const entry = tallyMap.get(targetId);
      if (voter && entry) {
        entry.voteCount += 1;
        entry.voters.push({
          playerId: voter.id,
          nickname: voter.nickname,
          avatarId: voter.avatarId,
        });
        totalVotes += 1;
      }
    }

    const tallies = Array.from(tallyMap.values()).sort((a, b) => b.voteCount - a.voteCount);
    const maxVotes = tallies[0]?.voteCount ?? 0;
    const topTied = maxVotes > 0 ? tallies.filter((t) => t.voteCount === maxVotes) : [];

    const wasTie = topTied.length > 1;
    let tieResolvedByRoulette = false;
    let winnerIds: string[] = [];

    if (topTied.length > 0) {
      if (wasTie && room.settings.tieBreakerMode === 'roulette') {
        const chosen = topTied[Math.floor(Math.random() * topTied.length)];
        winnerIds = [chosen.targetId];
        tieResolvedByRoulette = true;
      } else {
        winnerIds = topTied.map((t) => t.targetId);
      }
    }

    for (const t of tallies) {
      t.isWinner = winnerIds.includes(t.targetId);
    }

    for (const wid of winnerIds) {
      const p = room.players.find((x) => x.id === wid);
      if (p) p.score += 1;
    }

    room.roundResult = {
      tallies,
      winnerIds,
      wasTie,
      tieResolvedByRoulette,
      totalVotes,
    };

    const reachedGoal = room.players.filter((p) => p.score >= room.settings.pointsToWin);
    if (reachedGoal.length > 0) {
      const topScore = Math.max(...reachedGoal.map((p) => p.score));
      room.gameWinnerIds = reachedGoal.filter((p) => p.score === topScore).map((p) => p.id);
      room.phase = 'GAME_OVER';
      room.phaseEndsAt = null;
      this.broadcastRoomState(room);
      return;
    }

    room.phase = 'ROUND_END';
    const nextDelayMs = 8000;
    room.phaseEndsAt = Date.now() + nextDelayMs;
    room.phaseTimer = setTimeout(() => {
      if (room.phase === 'ROUND_END') {
        this.startNextRound(room);
      }
    }, nextDelayMs);

    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
  }

  private ensureHost(room: InternalRoom): void {
    const host = room.players.find((p) => p.id === room.hostId && p.isConnected);
    if (!host) {
      const next = room.players.find((p) => p.isConnected);
      if (next) {
        room.hostId = next.id;
        this.io.to(room.code).emit('room:toast', {
          type: 'info',
          message: `${next.nickname} agora é o anfitrião da sala.`,
        });
      }
    }
  }

  private clearTimer(room: InternalRoom): void {
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }
  }

  private getSocketRoomAndPlayer(
    socket: TypedSocket
  ): { room: InternalRoom; player: InternalPlayer } | null {
    const ref = this.socketToRoom.get(socket.id);
    if (!ref) return null;
    const room = this.rooms.get(ref.code);
    if (!room) return null;
    const player = room.players.find((p) => p.id === ref.playerId);
    if (!player) return null;
    return { room, player };
  }

  private buildPayloadForPlayer(
    room: InternalRoom,
    viewer: InternalPlayer,
    availableDecks: ReturnType<typeof listDecks>
  ): RoomStatePayload {
    const players: PlayerPublicState[] = room.players.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      avatarId: p.avatarId,
      score: p.score,
      isHost: p.id === room.hostId,
      isConnected: p.isConnected,
      isWaitingNextRound: p.isWaitingNextRound,
      hasVoted: room.votes.has(p.id),
    }));

    return {
      code: room.code,
      name: room.name,
      isPublic: room.isPublic,
      hasPassword: room.password.length > 0,
      phase: room.phase,
      roundNumber: room.roundNumber,
      settings: room.settings,
      players,
      currentQuestion: room.currentQuestion,
      roundResult: room.roundResult,
      gameWinnerIds: room.gameWinnerIds,
      phaseEndsAt: room.phaseEndsAt,
      myPlayerId: viewer.id,
      myVotedTargetId: room.votes.get(viewer.id) ?? null,
      availableDecks,
    };
  }

  private broadcastRoomState(room: InternalRoom): void {
    const availableDecks = listDecks(true);
    for (const p of room.players) {
      if (!p.socketId || !p.isConnected) continue;
      const targetSocket = this.io.sockets.sockets.get(p.socketId);
      if (!targetSocket) continue;
      targetSocket.emit('room:state', this.buildPayloadForPlayer(room, p, availableDecks));
    }
  }

  private cleanupIdleRooms(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = room.players.some((p) => p.isConnected);
      const idleMs = now - room.lastActivityAt;
      if ((!anyConnected && idleMs > 5 * 60_000) || idleMs > 4 * 60 * 60_000) {
        this.clearTimer(room);
        this.rooms.delete(code);
      }
    }
  }
}
