import { z } from 'zod';

// --- Avatars & Reactions ---

export const AVATARS = [
  { id: 'fox', emoji: '🦊', color: '#f97316', label: 'Raposa' },
  { id: 'alien', emoji: '👾', color: '#a855f7', label: 'Alien' },
  { id: 'cat', emoji: '😼', color: '#ec4899', label: 'Gato' },
  { id: 'skull', emoji: '💀', color: '#06b6d4', label: 'Caveira' },
  { id: 'devil', emoji: '😈', color: '#ef4444', label: 'Diabinho' },
  { id: 'robot', emoji: '🤖', color: '#3b82f6', label: 'Robô' },
  { id: 'crown', emoji: '👑', color: '#eab308', label: 'Rei' },
  { id: 'ghost', emoji: '👻', color: '#14b8a6', label: 'Fantasma' },
  { id: 'fire', emoji: '🔥', color: '#f43f5e', label: 'Chama' },
  { id: 'unicorn', emoji: '🦄', color: '#8b5cf6', label: 'Unicórnio' },
  { id: 'octopus', emoji: '🐙', color: '#d946ef', label: 'Polvo' },
  { id: 'frog', emoji: '🐸', color: '#22c55e', label: 'Sapo' },
] as const;

export const REACTION_EMOJIS = ['😂', '💀', '🔥', '😱', '🫵', '🤡', '💩', '👑'] as const;

export type AvatarId = (typeof AVATARS)[number]['id'];

// --- Decks & Question Cards ---

export interface DeckSummary {
  id: number;
  slug: string;
  name: string;
  description: string;
  language: string;
  tag: string;
  isDefault: boolean;
  isActive: boolean;
  questionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface QuestionDTO {
  id: number;
  deckId: number;
  text: string;
}

export interface DeckDetail extends DeckSummary {
  questions: QuestionDTO[];
}

export interface QuestionInstance {
  id: string;
  questionId: number;
  text: string;
  deckName: string;
}

// --- Room & Game State ---

export type GamePhase = 'LOBBY' | 'VOTING' | 'ROUND_END' | 'GAME_OVER';
export type TieBreakerMode = 'all_tied' | 'roulette';

export interface RoomSettings {
  maxPlayers: number; // 2..14
  pointsToWin: number; // 5 | 7 | 10 | 15
  roundTimerSeconds: number; // 0 | 20 | 30 | 45 | 60
  allowSelfVote: boolean;
  tieBreakerMode: TieBreakerMode;
  selectedDeckIds: number[];
}

export interface PlayerPublicState {
  id: string;
  nickname: string;
  avatarId: string;
  score: number; // cartas de "Amigo de Merda" acumuladas
  isHost: boolean;
  isConnected: boolean;
  isWaitingNextRound: boolean;
  hasVoted: boolean;
}

export interface VoteTallyItem {
  targetId: string;
  targetNickname: string;
  targetAvatarId: string;
  voteCount: number;
  voters: Array<{
    playerId: string;
    nickname: string;
    avatarId: string;
  }>;
  isWinner: boolean;
}

export interface RoundResultInfo {
  tallies: VoteTallyItem[];
  winnerIds: string[];
  wasTie: boolean;
  tieResolvedByRoulette: boolean;
  totalVotes: number;
}

export interface RoomStatePayload {
  code: string;
  name: string;
  isPublic: boolean;
  hasPassword: boolean;
  phase: GamePhase;
  roundNumber: number;
  settings: RoomSettings;
  players: PlayerPublicState[];
  currentQuestion: QuestionInstance | null;
  roundResult: RoundResultInfo | null;
  gameWinnerIds: string[];
  phaseEndsAt: number | null;
  myPlayerId: string;
  myVotedTargetId: string | null;
  availableDecks: DeckSummary[];
}

export interface PublicRoomSummary {
  code: string;
  name: string;
  hostNickname: string;
  playerCount: number;
  maxPlayers: number;
  phase: GamePhase;
  hasPassword: boolean;
  deckNames: string[];
}

export interface ReactionEventPayload {
  id: string;
  emoji: string;
  playerId: string;
  playerNickname: string;
  x: number;
}

// --- Zod Schemas ---

export const nicknameSchema = z
  .string()
  .trim()
  .min(2, 'Apelido deve ter pelo menos 2 caracteres')
  .max(20, 'Apelido deve ter no máximo 20 caracteres');

export const createRoomSchema = z.object({
  roomName: z.string().trim().min(2, 'Nome da sala muito curto').max(40, 'Nome muito longo'),
  isPublic: z.boolean().default(true),
  password: z.string().max(32).optional().default(''),
  nickname: nicknameSchema,
  avatarId: z.string().min(1).max(20).default('devil'),
  sessionToken: z.string().optional(),
});

export const joinRoomSchema = z.object({
  code: z.string().trim().min(4).max(12),
  password: z.string().max(32).optional().default(''),
  nickname: nicknameSchema,
  avatarId: z.string().min(1).max(20).default('devil'),
  sessionToken: z.string().optional(),
});

export const updateSettingsSchema = z.object({
  maxPlayers: z.number().int().min(2).max(14).optional(),
  pointsToWin: z.union([z.literal(5), z.literal(7), z.literal(10), z.literal(15)]).optional(),
  roundTimerSeconds: z.union([z.literal(0), z.literal(20), z.literal(30), z.literal(45), z.literal(60)]).optional(),
  allowSelfVote: z.boolean().optional(),
  tieBreakerMode: z.enum(['all_tied', 'roulette']).optional(),
  selectedDeckIds: z.array(z.number().int().positive()).min(1).optional(),
  isPublic: z.boolean().optional(),
  password: z.string().max(32).optional(),
});

export const castVoteSchema = z.object({
  targetPlayerId: z.string().min(1),
});

export const deckUpsertSchema = z.object({
  name: z.string().trim().min(2, 'Nome obrigatório').max(60),
  description: z.string().trim().max(240).default(''),
  language: z.string().trim().min(2).max(12).default('pt-BR'),
  tag: z.string().trim().max(24).default('Custom'),
  isActive: z.boolean().default(true),
});

export const questionCreateSchema = z.object({
  text: z.string().trim().min(4, 'Pergunta muito curta').max(260),
});

// --- Socket.IO Event Maps ---

export interface SocketAck<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface ServerToClientEvents {
  'room:state': (state: RoomStatePayload) => void;
  'room:reaction': (reaction: ReactionEventPayload) => void;
  'room:toast': (payload: { type: 'info' | 'warning' | 'error' | 'success'; message: string }) => void;
  'server:shutdown': (payload: { message: string }) => void;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: z.infer<typeof createRoomSchema>,
    ack: (res: SocketAck<{ code: string; sessionToken: string; playerId: string }>) => void
  ) => void;
  'room:join': (
    payload: z.infer<typeof joinRoomSchema>,
    ack: (res: SocketAck<{ code: string; sessionToken: string; playerId: string }>) => void
  ) => void;
  'room:reconnect': (
    payload: { code: string; sessionToken: string },
    ack: (res: SocketAck<{ code: string; playerId: string }>) => void
  ) => void;
  'room:leave': (ack?: (res: SocketAck) => void) => void;
  'room:updateSettings': (
    payload: z.infer<typeof updateSettingsSchema>,
    ack?: (res: SocketAck) => void
  ) => void;
  'room:startGame': (ack?: (res: SocketAck) => void) => void;
  'game:castVote': (
    payload: z.infer<typeof castVoteSchema>,
    ack?: (res: SocketAck) => void
  ) => void;
  'game:nextRound': (ack?: (res: SocketAck) => void) => void;
  'game:playAgain': (ack?: (res: SocketAck) => void) => void;
  'room:react': (payload: { emoji: string }) => void;
}
