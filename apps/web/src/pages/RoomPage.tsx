import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Check,
  Clock,
  Crown,
  Dices,
  Flame,
  Layers,
  Lock,
  Play,
  RotateCcw,
  Target,
  Trophy,
  Users,
} from 'lucide-react';
import type {
  PublicRoomSummary,
  ReactionEventPayload,
  RoomStatePayload,
  TieBreakerMode,
} from '@amigos/shared';
import { Header } from '../components/Header';
import { ProfileCard } from '../components/ProfileCard';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { QuestionCard } from '../components/QuestionCard';
import { ReactionsLayer } from '../components/ReactionsLayer';
import { api } from '../lib/api';
import {
  clearRoomSession,
  getSocket,
  loadProfile,
  loadRoomSession,
  saveProfile,
  saveRoomSession,
} from '../lib/socket';
import { sound } from '../lib/sound';

export function RoomPage() {
  const { code = '' } = useParams();
  const roomCode = code.toUpperCase();
  const navigate = useNavigate();

  const [roomState, setRoomState] = useState<RoomStatePayload | null>(null);
  const [roomMeta, setRoomMeta] = useState<PublicRoomSummary | null>(null);
  const [needsJoin, setNeedsJoin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const initialProfile = loadProfile();
  const [nickname, setNickname] = useState(initialProfile.nickname);
  const [avatarId, setAvatarId] = useState(initialProfile.avatarId);
  const [joinPassword, setJoinPassword] = useState('');
  const [joining, setJoining] = useState(false);

  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [reactions, setReactions] = useState<ReactionEventPayload[]>([]);

  const prevPhaseRef = useRef<string | null>(null);

  useEffect(() => {
    const socket = getSocket();

    const handleState = (state: RoomStatePayload) => {
      if (state.code !== roomCode) return;
      setRoomState(state);
      setNeedsJoin(false);
      setLoading(false);
      setError(null);
    };

    const handleReaction = (rx: ReactionEventPayload) => {
      sound.playReaction();
      setReactions((prev) => [...prev.slice(-18), rx]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((item) => item.id !== rx.id));
      }, 2400);
    };

    const handleToast = (payload: { message: string }) => {
      setToast(payload.message);
      setTimeout(() => {
        setToast((cur) => (cur === payload.message ? null : cur));
      }, 3500);
    };

    const handleShutdown = (payload: { message: string }) => setError(payload.message);

    socket.on('room:state', handleState);
    socket.on('room:reaction', handleReaction);
    socket.on('room:toast', handleToast);
    socket.on('server:shutdown', handleShutdown);

    const loadMetaForJoin = async () => {
      try {
        const res = await api.getRoomMeta(roomCode);
        setRoomMeta(res.room);
        setNeedsJoin(true);
      } catch {
        setError('Esta sala não existe ou já foi encerrada.');
      } finally {
        setLoading(false);
      }
    };

    const tryReconnect = () => {
      const savedToken = loadRoomSession(roomCode);
      if (savedToken) {
        socket.emit('room:reconnect', { code: roomCode, sessionToken: savedToken }, (res) => {
          if (!res.ok) {
            clearRoomSession(roomCode);
            void loadMetaForJoin();
          }
        });
      } else {
        void loadMetaForJoin();
      }
    };

    tryReconnect();
    socket.on('connect', tryReconnect);

    return () => {
      socket.off('room:state', handleState);
      socket.off('room:reaction', handleReaction);
      socket.off('room:toast', handleToast);
      socket.off('server:shutdown', handleShutdown);
      socket.off('connect', tryReconnect);
    };
  }, [roomCode]);

  useEffect(() => {
    if (!roomState) return;
    if (
      (roomState.phase === 'ROUND_END' || roomState.phase === 'GAME_OVER') &&
      prevPhaseRef.current !== roomState.phase
    ) {
      sound.playWin();
      confetti({
        particleCount: roomState.phase === 'GAME_OVER' ? 140 : 65,
        spread: roomState.phase === 'GAME_OVER' ? 95 : 70,
        origin: { y: 0.65 },
        colors: ['#f43f5e', '#f97316', '#fbbf24', '#fef08a'],
      });
    }
    prevPhaseRef.current = roomState.phase;
  }, [roomState]);

  useEffect(() => {
    if (!roomState?.phaseEndsAt) {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      setSecondsLeft(Math.max(0, Math.ceil((roomState.phaseEndsAt! - Date.now()) / 1000)));
    };
    update();
    const id = setInterval(update, 300);
    return () => clearInterval(id);
  }, [roomState?.phaseEndsAt]);

  const me = useMemo(
    () => roomState?.players.find((p) => p.id === roomState.myPlayerId) ?? null,
    [roomState]
  );

  const handleDirectJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const nick = nickname.trim();
    if (nick.length < 2) {
      setError('Digite um apelido com pelo menos 2 caracteres.');
      return;
    }
    saveProfile({ nickname: nick, avatarId });
    setJoining(true);
    setError(null);

    getSocket().emit(
      'room:join',
      {
        code: roomCode,
        password: joinPassword.trim(),
        nickname: nick,
        avatarId,
      },
      (res) => {
        setJoining(false);
        if (!res.ok || !res.data) {
          setError(res.error ?? 'Não foi possível entrar na sala.');
          return;
        }
        saveRoomSession(res.data.code, res.data.sessionToken);
      }
    );
  };

  const handleLeave = () => {
    getSocket().emit('room:leave');
    clearRoomSession(roomCode);
    navigate('/');
  };

  const handleVote = (targetPlayerId: string) => {
    if (!roomState || roomState.phase !== 'VOTING' || me?.hasVoted || me?.isWaitingNextRound) return;
    if (!roomState.settings.allowSelfVote && targetPlayerId === me?.id) return;
    sound.playCardSubmit();
    getSocket().emit('game:castVote', { targetPlayerId }, (res) => {
      if (res && !res.ok && res.error) setError(res.error);
    });
  };

  const updateSetting = (patch: Parameters<ReturnType<typeof getSocket>['emit']>[1]) => {
    getSocket().emit('room:updateSettings', patch as never, (res) => {
      if (res && !res.ok && res.error) setError(res.error);
    });
  };

  const toggleDeck = (deckId: number) => {
    if (!roomState || !me?.isHost) return;
    const current = roomState.settings.selectedDeckIds;
    const exists = current.includes(deckId);
    if (exists && current.length === 1) return;
    const next = exists ? current.filter((id) => id !== deckId) : [...current, deckId];
    updateSetting({ selectedDeckIds: next });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <div className="flex flex-1 items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-rose-500 border-t-transparent" />
            <p className="mt-4 text-sm text-zinc-400">Conectando à sala {roomCode}...</p>
          </div>
        </div>
      </div>
    );
  }

  if (needsJoin || !roomState) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-10">
          <div className="glass-panel w-full rounded-3xl p-6">
            {roomMeta ? (
              <>
                <div className="inline-flex items-center gap-2 rounded-full bg-rose-500/15 px-3 py-1 font-mono text-xs font-bold text-rose-200">
                  SALA {roomMeta.code}
                </div>
                <h1 className="mt-3 font-display text-2xl font-bold text-white">{roomMeta.name}</h1>
                <p className="mt-1 text-xs text-zinc-400">
                  {roomMeta.playerCount}/{roomMeta.maxPlayers} jogadores • Host: {roomMeta.hostNickname}
                </p>

                {error && (
                  <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <form onSubmit={handleDirectJoin} className="mt-5 space-y-4">
                  <ProfileCard
                    nickname={nickname}
                    avatarId={avatarId}
                    onNicknameChange={setNickname}
                    onAvatarChange={setAvatarId}
                    inputTestId="direct-join-nickname"
                    autoFocus
                    compact
                  />

                  {roomMeta.hasPassword && (
                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                        <Lock className="h-3.5 w-3.5" />
                        Senha da Sala
                      </label>
                      <input
                        type="password"
                        value={joinPassword}
                        onChange={(e) => setJoinPassword(e.target.value)}
                        placeholder="Digite a senha"
                        data-testid="direct-join-password"
                        className="w-full rounded-xl border border-amber-400/30 bg-black/40 px-4 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={joining}
                    data-testid="direct-join-submit"
                    className="w-full rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 py-3 font-display text-sm font-bold text-white shadow-lg transition hover:brightness-110 cursor-pointer"
                  >
                    {joining ? 'Entrando...' : 'Entrar na Mesa'}
                  </button>
                </form>
              </>
            ) : (
              <div className="text-center py-6">
                <p className="font-display text-lg font-bold text-white">
                  {error ?? 'Sala não encontrada'}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="mt-5 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-500 cursor-pointer"
                >
                  Voltar ao Menu Principal
                </button>
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  const connectedPlayers = roomState.players.filter((p) => p.isConnected);
  const eligibleVoters = roomState.players.filter((p) => p.isConnected && !p.isWaitingNextRound);
  const votedCount = eligibleVoters.filter((p) => p.hasVoted).length;
  const sortedLeaderboard = [...roomState.players].sort((a, b) => b.score - a.score);
  const gameWinners = roomState.players.filter((p) => roomState.gameWinnerIds.includes(p.id));

  return (
    <div className="min-h-screen flex flex-col pb-24">
      <Header roomCode={roomState.code} roomName={roomState.name} onLeaveRoom={handleLeave} />

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full border border-rose-400/40 bg-[#1a0b10]/95 px-4 py-2 text-xs font-semibold text-rose-100 shadow-2xl backdrop-blur"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        {error && (
          <div className="mb-4 flex items-center justify-between rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs font-bold uppercase opacity-80 hover:opacity-100 cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {/* ==================== LOBBY ==================== */}
        {roomState.phase === 'LOBBY' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="glass-panel rounded-3xl p-6 lg:col-span-4">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-amber-400" />
                <h2 className="font-display text-lg font-bold text-white">
                  Jogadores ({connectedPlayers.length}/{roomState.settings.maxPlayers})
                </h2>
              </div>

              <div className="mt-4 space-y-2.5" data-testid="lobby-players">
                {roomState.players.map((p) => (
                  <motion.div
                    key={p.id}
                    layout
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/8 p-1">
                        <PlayerAvatar avatarId={p.avatarId} size={32} />
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                          {p.nickname}
                          {p.id === roomState.myPlayerId && (
                            <span className="text-[10px] font-bold uppercase text-amber-300">
                              (você)
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          {!p.isConnected
                            ? 'Desconectado...'
                            : p.isHost
                              ? 'Criador da sala'
                              : 'Pronto para apontar'}
                        </div>
                      </div>
                    </div>
                    {p.isHost && <Crown className="h-4 w-4 text-amber-400" />}
                  </motion.div>
                ))}
              </div>

              {me?.isHost ? (
                <div className="mt-6">
                  <button
                    type="button"
                    disabled={connectedPlayers.length < 2}
                    onClick={() =>
                      getSocket().emit('room:startGame', (res) => {
                        if (res && !res.ok && res.error) setError(res.error);
                      })
                    }
                    data-testid="start-game-btn"
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 via-orange-500 to-amber-500 py-3.5 font-display text-sm font-bold text-white shadow-lg shadow-rose-600/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {connectedPlayers.length < 2
                      ? `Aguardando jogadores (${connectedPlayers.length}/2 mín.)`
                      : 'Iniciar Partida'}
                  </button>
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.02] p-3.5 text-center text-xs text-zinc-400">
                  Aguardando o anfitrião escolher os baralhos e iniciar...
                </div>
              )}
            </section>

            <section className="glass-panel rounded-3xl p-6 lg:col-span-8 space-y-6">
              <div>
                <div className="flex items-center gap-2">
                  <Layers className="h-5 w-5 text-rose-400" />
                  <h2 className="font-display text-lg font-bold text-white">
                    Escolha os Baralhos de Perguntas
                  </h2>
                </div>
                <p className="mt-1 text-xs text-zinc-400">
                  Todas as perguntas dos baralhos selecionados serão embaralhadas juntas.
                </p>

                <div className="mt-4 grid gap-3 sm:grid-cols-2" data-testid="deck-selector">
                  {roomState.availableDecks.map((deck) => {
                    const selected = roomState.settings.selectedDeckIds.includes(deck.id);
                    return (
                      <button
                        key={deck.id}
                        type="button"
                        disabled={!me?.isHost}
                        onClick={() => toggleDeck(deck.id)}
                        data-testid={`deck-option-${deck.slug}`}
                        className={`relative flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                          me?.isHost ? 'cursor-pointer' : 'cursor-default'
                        } ${
                          selected
                            ? 'border-amber-400/70 bg-rose-500/15 shadow-lg shadow-rose-500/15'
                            : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-base font-bold text-white">
                              {deck.name}
                            </span>
                            <span
                              className={`flex h-5 w-5 items-center justify-center rounded-full ${
                                selected ? 'bg-amber-400 text-zinc-950' : 'border border-white/20'
                              }`}
                            >
                              {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-zinc-400 line-clamp-2">
                            {deck.description || 'Baralho customizado'}
                          </p>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                          <span className="rounded-md bg-black/50 px-2 py-0.5 text-zinc-200">
                            {deck.questionCount} Perguntas
                          </span>
                          <span className="rounded-md bg-rose-500/20 px-2 py-0.5 text-rose-200">
                            {deck.tag}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-white/10 pt-5">
                <h3 className="font-display text-sm font-bold uppercase tracking-wider text-zinc-300">
                  Regras da Mesa
                </h3>
                <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1.5 block text-xs text-zinc-400">Cartas p/ título</label>
                    <select
                      disabled={!me?.isHost}
                      value={roomState.settings.pointsToWin}
                      onChange={(e) =>
                        updateSetting({ pointsToWin: Number(e.target.value) as 5 | 7 | 10 | 15 })
                      }
                      className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white outline-none disabled:opacity-60"
                    >
                      {[5, 7, 10, 15].map((pts) => (
                        <option key={pts} value={pts}>
                          {pts} cartas
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs text-zinc-400">Timer de votação</label>
                    <select
                      disabled={!me?.isHost}
                      value={roomState.settings.roundTimerSeconds}
                      onChange={(e) =>
                        updateSetting({
                          roundTimerSeconds: Number(e.target.value) as 0 | 20 | 30 | 45 | 60,
                        })
                      }
                      className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white outline-none disabled:opacity-60"
                    >
                      <option value={0}>Sem limite</option>
                      <option value={20}>20 segundos</option>
                      <option value={30}>30 segundos</option>
                      <option value={45}>45 segundos</option>
                      <option value={60}>60 segundos</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs text-zinc-400">Autovoto</label>
                    <select
                      disabled={!me?.isHost}
                      value={roomState.settings.allowSelfVote ? 'yes' : 'no'}
                      onChange={(e) =>
                        updateSetting({ allowSelfVote: e.target.value === 'yes' })
                      }
                      className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white outline-none disabled:opacity-60"
                    >
                      <option value="yes">Permitido</option>
                      <option value="no">Bloqueado</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs text-zinc-400">Em caso de empate</label>
                    <select
                      disabled={!me?.isHost}
                      value={roomState.settings.tieBreakerMode}
                      onChange={(e) =>
                        updateSetting({ tieBreakerMode: e.target.value as TieBreakerMode })
                      }
                      className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white outline-none disabled:opacity-60"
                    >
                      <option value="all_tied">Ponto p/ empatados</option>
                      <option value="roulette">Roleta de desempate</option>
                    </select>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ==================== GAME OVER PODIUM ==================== */}
        {roomState.phase === 'GAME_OVER' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-panel mx-auto max-w-2xl rounded-3xl p-8 text-center"
            data-testid="game-over-screen"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300 ring-2 ring-amber-400/40">
              <Trophy className="h-8 w-8" />
            </div>
            <h1 className="mt-4 font-display text-3xl font-bold text-white">
              {gameWinners.map((w) => w.nickname).join(' & ') || 'Campeão'} levou o título de Maior
              Amigo de Merda!
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Placar final após {roomState.roundNumber} rodadas de pura sinceridade.
            </p>

            <div className="mt-6 space-y-2 text-left">
              {sortedLeaderboard.map((p, i) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${
                    i === 0
                      ? 'border-amber-400/50 bg-amber-400/10'
                      : 'border-white/10 bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-bold text-zinc-400">#{i + 1}</span>
                    <PlayerAvatar avatarId={p.avatarId} size={30} />
                    <span className="font-semibold text-white">{p.nickname}</span>
                  </div>
                  <span className="rounded-xl bg-white/10 px-3 py-1 font-mono text-sm font-bold text-amber-300">
                    {p.score} {p.score === 1 ? 'carta' : 'cartas'}
                  </span>
                </div>
              ))}
            </div>

            {me?.isHost && (
              <button
                type="button"
                onClick={() => getSocket().emit('game:playAgain')}
                data-testid="play-again-btn"
                className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 to-amber-500 px-6 py-3 font-display text-sm font-bold text-white shadow-lg hover:brightness-110 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Voltar ao Lobby e Jogar Novamente
              </button>
            )}
          </motion.div>
        )}

        {/* ==================== ACTIVE GAME (VOTING / ROUND_END) ==================== */}
        {(roomState.phase === 'VOTING' || roomState.phase === 'ROUND_END') && (
          <div className="space-y-6">
            {/* Top Status & Scoreboard Bar */}
            <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl px-4 py-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-xl bg-rose-500/20 px-3 py-1 font-mono text-xs font-bold text-rose-200">
                  RODADA {roomState.roundNumber}
                </span>
                <span className="text-xs text-zinc-400">
                  Meta: <strong className="text-amber-300">{roomState.settings.pointsToWin}</strong>{' '}
                  cartas
                </span>
                {roomState.phase === 'VOTING' && (
                  <span className="rounded-xl bg-white/8 px-2.5 py-1 text-xs font-semibold text-zinc-200">
                    Votos: {votedCount}/{eligibleVoters.length}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {secondsLeft !== null && (
                  <div
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1 font-mono text-xs font-bold ${
                      secondsLeft <= 8
                        ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/50'
                        : 'bg-amber-500/15 text-amber-200'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {secondsLeft}s
                  </div>
                )}

                {sortedLeaderboard.map((p) => (
                  <div
                    key={p.id}
                    className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs ${
                      p.hasVoted && roomState.phase === 'VOTING'
                        ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-100'
                        : 'border-white/10 bg-white/5 text-zinc-200'
                    }`}
                  >
                    <PlayerAvatar avatarId={p.avatarId} size={20} />
                    <span className="max-w-[80px] truncate font-medium">{p.nickname}</span>
                    <span className="font-mono font-bold text-amber-300">{p.score}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Central Question Card */}
            {roomState.currentQuestion && (
              <QuestionCard
                question={roomState.currentQuestion}
                roundNumber={roomState.roundNumber}
              />
            )}

            {/* VOTING GRID */}
            {roomState.phase === 'VOTING' && (
              <section className="glass-panel rounded-3xl p-6">
                <div className="mb-5 text-center">
                  <h2 className="font-display text-lg font-bold text-white">
                    {me?.isWaitingNextRound
                      ? 'Você entrou no meio da votação — entra na próxima rodada!'
                      : me?.hasVoted
                        ? 'Voto secreto registrado! Aguardando o resto da mesa...'
                        : 'Clique no amigo que mais merece esta carta'}
                  </h2>
                  {!roomState.settings.allowSelfVote && !me?.hasVoted && (
                    <p className="mt-1 text-xs text-zinc-400">
                      Autovoto está bloqueado nesta sala.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {eligibleVoters.map((p, idx) => {
                    const isMe = p.id === roomState.myPlayerId;
                    const disabled =
                      Boolean(me?.hasVoted) ||
                      Boolean(me?.isWaitingNextRound) ||
                      (!roomState.settings.allowSelfVote && isMe);
                    const isMyPick = roomState.myVotedTargetId === p.id;

                    return (
                      <motion.button
                        key={p.id}
                        type="button"
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.04 }}
                        whileHover={disabled ? undefined : { y: -6, scale: 1.02 }}
                        whileTap={disabled ? undefined : { scale: 0.96 }}
                        disabled={disabled}
                        onClick={() => handleVote(p.id)}
                        data-testid={`vote-target-${p.nickname}`}
                        className={`relative flex flex-col items-center justify-center rounded-2xl border p-5 text-center transition ${
                          disabled ? 'cursor-not-allowed' : 'cursor-pointer'
                        } ${
                          isMyPick
                            ? 'border-amber-400 bg-rose-500/20 shadow-[0_0_30px_-6px_rgba(245,158,11,0.55)]'
                            : disabled
                              ? 'border-white/8 bg-white/[0.02] opacity-55'
                              : 'border-white/10 bg-white/[0.03] hover:border-rose-400/60 hover:bg-rose-500/10'
                        }`}
                      >
                        {isMyPick && (
                          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-zinc-950">
                            <Target className="h-3 w-3" />
                            Seu voto
                          </span>
                        )}

                        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/8 p-1.5">
                          <PlayerAvatar avatarId={p.avatarId} size={52} />
                        </div>

                        <div className="mt-3 font-display text-sm font-bold text-white truncate max-w-full">
                          {p.nickname} {isMe ? '(você)' : ''}
                        </div>

                        <div
                          className={`mt-1 text-[11px] font-medium ${
                            p.hasVoted ? 'text-emerald-400' : 'text-zinc-500'
                          }`}
                        >
                          {p.hasVoted ? 'Já votou ✓' : 'Pensando...'}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* ROUND END REVEAL */}
            {roomState.phase === 'ROUND_END' && roomState.roundResult && (
              <section
                className="glass-panel mx-auto max-w-3xl rounded-3xl p-6 space-y-5"
                data-testid="round-result"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-bold text-amber-300">
                        <Flame className="h-3.5 w-3.5" />
                        Resultado da Votação
                      </span>
                      {roomState.roundResult.tieResolvedByRoulette && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/25 px-2.5 py-1 text-[11px] font-bold text-rose-200">
                          <Dices className="h-3.5 w-3.5" />
                          Desempate na Roleta!
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 font-display text-xl font-bold text-white">
                      {roomState.roundResult.tallies
                        .filter((t) => t.isWinner)
                        .map((t) => t.targetNickname)
                        .join(' & ')}{' '}
                      levou a carta da rodada! (+1 pt)
                    </h2>
                  </div>

                  {me?.isHost && (
                    <button
                      type="button"
                      onClick={() => getSocket().emit('game:nextRound')}
                      data-testid="next-round-btn"
                      className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
                    >
                      Próxima Rodada Agora
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {roomState.roundResult.tallies.map((item, idx) => {
                    const pct =
                      roomState.roundResult!.totalVotes > 0
                        ? Math.round((item.voteCount / roomState.roundResult!.totalVotes) * 100)
                        : 0;
                    return (
                      <motion.div
                        key={item.targetId}
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.08 }}
                        className={`rounded-2xl border p-4 ${
                          item.isWinner
                            ? 'border-amber-400/70 bg-gradient-to-r from-rose-500/20 to-amber-500/15 shadow-lg shadow-rose-500/15'
                            : 'border-white/10 bg-white/[0.02]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <PlayerAvatar avatarId={item.targetAvatarId} size={36} />
                            <div>
                              <div className="flex items-center gap-2 font-display text-base font-bold text-white">
                                {item.targetNickname}
                                {item.isWinner && (
                                  <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-950">
                                    Amigo de Merda
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-300">
                                {item.voters.length > 0 ? (
                                  <>
                                    <span className="text-zinc-500">Votaram:</span>
                                    {item.voters.map((v) => (
                                      <span
                                        key={v.playerId}
                                        className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[11px]"
                                      >
                                        <PlayerAvatar avatarId={v.avatarId} size={14} />
                                        {v.nickname}
                                      </span>
                                    ))}
                                  </>
                                ) : (
                                  <span className="text-zinc-500">Nenhum voto (escapou!)</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="text-right font-mono">
                            <div className="text-lg font-bold text-amber-300">
                              {item.voteCount}
                            </div>
                            <div className="text-[10px] text-zinc-400">{pct}%</div>
                          </div>
                        </div>

                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-black/50">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ duration: 0.65, ease: 'easeOut', delay: idx * 0.08 }}
                            className={`h-full rounded-full ${
                              item.isWinner
                                ? 'bg-gradient-to-r from-rose-500 via-orange-400 to-amber-300'
                                : 'bg-zinc-600'
                            }`}
                          />
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <ReactionsLayer
        reactions={reactions}
        onSendReaction={(emoji) => getSocket().emit('room:react', { emoji })}
      />
    </div>
  );
}
