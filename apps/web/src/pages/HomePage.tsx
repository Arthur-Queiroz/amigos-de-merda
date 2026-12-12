import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Flame,
  Users,
  ArrowRight,
  KeyRound,
} from 'lucide-react';
import type { PublicRoomSummary } from '@amigos/shared';
import { Header } from '../components/Header';
import { ProfileCard } from '../components/ProfileCard';
import { api } from '../lib/api';
import { getSocket, loadProfile, saveProfile, saveRoomSession } from '../lib/socket';

export function HomePage() {
  const navigate = useNavigate();
  const initialProfile = loadProfile();

  const [nickname, setNickname] = useState(initialProfile.nickname);
  const [avatarId, setAvatarId] = useState(initialProfile.avatarId);

  const [roomName, setRoomName] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [password, setPassword] = useState('');
  const [creating, setCreating] = useState(false);

  const [search, setSearch] = useState('');
  const [rooms, setRooms] = useState<PublicRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);

  const [joinCode, setJoinCode] = useState('');
  const [joinPassword, setJoinPassword] = useState('');
  const [passwordModalRoom, setPasswordModalRoom] = useState<PublicRoomSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchRooms = async (q = search) => {
    setLoadingRooms(true);
    try {
      const res = await api.getPublicRooms(q);
      setRooms(res.rooms);
    } catch {
      // ignore transient errors
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    void fetchRooms('');
    const interval = setInterval(() => void fetchRooms(search), 6000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void fetchRooms(search), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const ensureNickname = (): string | null => {
    const trimmed = nickname.trim();
    if (trimmed.length < 2) {
      setError('Escolha um apelido com pelo menos 2 caracteres antes de continuar.');
      return null;
    }
    saveProfile({ nickname: trimmed, avatarId });
    setError(null);
    return trimmed;
  };

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const validNick = ensureNickname();
    if (!validNick) return;

    const finalRoomName = roomName.trim() || `Mesa de ${validNick}`;
    setCreating(true);
    const socket = getSocket();

    socket.emit(
      'room:create',
      {
        roomName: finalRoomName,
        isPublic,
        password: password.trim(),
        nickname: validNick,
        avatarId,
      },
      (res) => {
        setCreating(false);
        if (!res.ok || !res.data) {
          setError(res.error ?? 'Não foi possível criar a sala.');
          return;
        }
        saveRoomSession(res.data.code, res.data.sessionToken);
        navigate(`/sala/${res.data.code}`);
      }
    );
  };

  const handleJoinRoom = (code: string, pwd = '') => {
    const validNick = ensureNickname();
    if (!validNick) return;

    const socket = getSocket();
    socket.emit(
      'room:join',
      {
        code: code.trim().toUpperCase(),
        password: pwd,
        nickname: validNick,
        avatarId,
      },
      (res) => {
        if (!res.ok || !res.data) {
          setError(res.error ?? 'Não foi possível entrar na sala.');
          return;
        }
        saveRoomSession(res.data.code, res.data.sessionToken);
        setPasswordModalRoom(null);
        setJoinPassword('');
        navigate(`/sala/${res.data.code}`);
      }
    );
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:py-12">
        {/* Hero */}
        <div className="mb-10 grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 rounded-full border border-rose-400/35 bg-rose-500/15 px-3.5 py-1 text-xs font-semibold text-rose-200"
            >
              <Flame className="h-3.5 w-3.5 text-amber-300" />
              Votação secreta em tempo real • Descubra quem não presta
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.06 }}
              className="mt-4 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl"
            >
              Hora de apontar o dedo nos{' '}
              <span className="bg-gradient-to-r from-rose-400 via-orange-400 to-amber-300 bg-clip-text text-transparent">
                Amigos de Merda.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 }}
              className="mt-4 max-w-2xl text-base text-zinc-400 sm:text-lg"
            >
              Crie uma sala, mande o link para o grupo, vote secretamente em quem mais combina com cada pergunta absurda e assista à revelação ao vivo de quem votou em quem.
            </motion.p>
          </div>

          {/* Floating Preview Cards */}
          <div className="relative hidden h-[220px] lg:col-span-5 lg:block">
            <motion.div
              animate={{ y: [0, -8, 0], rotate: [-5, -3, -5] }}
              transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute left-2 top-3 w-64 rounded-2xl border border-rose-500/45 bg-gradient-to-br from-[#230e15] to-[#11070a] p-5 shadow-2xl shadow-rose-600/30"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Clássico
              </div>
              <p className="mt-2 font-display text-sm font-bold leading-snug text-white">
                Quem da mesa seria o primeiro a ser preso numa viagem internacional?
              </p>
            </motion.div>

            <motion.div
              animate={{ y: [0, 8, 0], rotate: [6, 4, 6] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute right-2 top-24 w-48 rounded-2xl border border-amber-400/50 bg-[#1a0d11]/95 p-3.5 shadow-2xl"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                Mais votado (4 votos)
              </div>
              <div className="mt-1.5 flex items-center justify-between text-sm font-bold text-white">
                <span>AmigoFalso</span>
                <span className="font-mono text-amber-300">+1 pt</span>
              </div>
            </motion.div>
          </div>
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-medium text-rose-200"
            role="alert"
          >
            {error}
          </motion.div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left column: Profile + Create Room */}
          <div className="space-y-6 lg:col-span-5">
            <section className="glass-panel rounded-3xl p-6">
              <div className="mb-4 text-center">
                <h2 className="font-display text-lg font-bold text-white">Seu Personagem</h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Sem cadastro — escolha seu boneco e apelido para entrar na mesa.
                </p>
              </div>
              <ProfileCard
                nickname={nickname}
                avatarId={avatarId}
                onNicknameChange={setNickname}
                onAvatarChange={setAvatarId}
                inputTestId="nickname-input"
              />
            </section>

            <section className="glass-panel rounded-3xl p-6">
              <div className="flex items-center gap-2">
                <Plus className="h-5 w-5 text-amber-300" />
                <h2 className="font-display text-lg font-bold text-white">Criar Nova Sala</h2>
              </div>

              <form onSubmit={handleCreateRoom} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Nome da Sala
                  </label>
                  <input
                    type="text"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    maxLength={40}
                    placeholder="Ex: Resenha dos Culpados"
                    data-testid="room-name-input"
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-500/30"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPublic(true)}
                    data-testid="room-public-btn"
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition cursor-pointer ${
                      isPublic
                        ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                        : 'border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10'
                    }`}
                  >
                    <Globe className="h-4 w-4" />
                    Pública
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPublic(false)}
                    data-testid="room-private-btn"
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition cursor-pointer ${
                      !isPublic
                        ? 'border-rose-400/60 bg-rose-500/15 text-rose-200'
                        : 'border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10'
                    }`}
                  >
                    <Lock className="h-4 w-4" />
                    Privada
                  </button>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Senha {isPublic ? '(opcional)' : '(recomendada)'}
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    maxLength={32}
                    placeholder="Deixe vazio para entrada livre"
                    data-testid="room-password-input"
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-500/30"
                  />
                </div>

                <button
                  type="submit"
                  disabled={creating}
                  data-testid="create-room-submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 via-orange-500 to-amber-500 px-5 py-3 font-display text-sm font-bold text-white shadow-lg shadow-rose-600/30 transition hover:brightness-110 disabled:opacity-60 cursor-pointer"
                >
                  <Flame className="h-4 w-4" />
                  {creating ? 'Criando sala...' : 'Criar Sala e Escolher Baralhos'}
                </button>
              </form>
            </section>
          </div>

          {/* Right column: Join by code + Public Rooms */}
          <div className="space-y-6 lg:col-span-7">
            <section className="glass-panel rounded-3xl p-6">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-rose-400" />
                <h2 className="font-display text-lg font-bold text-white">Entrar por Código</h2>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (joinCode.trim()) handleJoinRoom(joinCode, joinPassword);
                }}
                className="mt-4 flex flex-col gap-2 sm:flex-row"
              >
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Código da sala (ex: K7M2P9)"
                  data-testid="join-code-input"
                  className="flex-1 rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 font-mono text-sm uppercase tracking-wider text-white placeholder-zinc-500 outline-none focus:border-amber-400"
                />
                <input
                  type="password"
                  value={joinPassword}
                  onChange={(e) => setJoinPassword(e.target.value)}
                  placeholder="Senha (se houver)"
                  data-testid="join-code-password-input"
                  className="sm:w-44 rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  data-testid="join-code-submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 cursor-pointer"
                >
                  Entrar
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </section>

            <section className="glass-panel rounded-3xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">Salas Públicas</h2>
                  <p className="text-xs text-zinc-400">
                    Pesquise por nome, código ou anfitrião para entrar agora.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void fetchRooms(search)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
                  Atualizar
                </button>
              </div>

              <div className="relative mt-4">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar sala pelo nome ou código..."
                  data-testid="search-rooms-input"
                  className="w-full rounded-xl border border-white/10 bg-black/40 py-2.5 pl-10 pr-4 text-sm text-white placeholder-zinc-500 outline-none focus:border-rose-400"
                />
              </div>

              <div className="mt-4 space-y-3" data-testid="public-rooms-list">
                {rooms.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-10 text-center">
                    <p className="text-sm font-medium text-zinc-300">
                      {loadingRooms
                        ? 'Buscando salas abertas...'
                        : 'Nenhuma sala pública encontrada agora.'}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                      Crie uma nova sala ao lado e convide seus amigos!
                    </p>
                  </div>
                ) : (
                  rooms.map((room) => (
                    <motion.div
                      key={room.code}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-rose-400/40 hover:bg-white/[0.06]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-base font-bold text-white truncate">
                            {room.name}
                          </span>
                          <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                            {room.code}
                          </span>
                          {room.hasPassword && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                              <Lock className="h-3 w-3" />
                              Senha
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                          <span>Host: {room.hostNickname}</span>
                          <span>•</span>
                          <span
                            className={
                              room.phase === 'LOBBY' ? 'text-emerald-400' : 'text-amber-300'
                            }
                          >
                            {room.phase === 'LOBBY' ? 'No Lobby' : 'Em Partida'}
                          </span>
                          {room.deckNames.length > 0 && (
                            <>
                              <span>•</span>
                              <span className="truncate max-w-[220px]">
                                {room.deckNames.join(', ')}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1.5 rounded-xl bg-black/40 px-3 py-1.5 text-xs font-semibold text-zinc-200">
                          <Users className="h-3.5 w-3.5 text-amber-400" />
                          {room.playerCount}/{room.maxPlayers}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (room.hasPassword) {
                              setPasswordModalRoom(room);
                            } else {
                              handleJoinRoom(room.code);
                            }
                          }}
                          data-testid={`join-room-${room.code}`}
                          className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-500 cursor-pointer"
                        >
                          Entrar
                        </button>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </main>

      {passwordModalRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-md rounded-3xl p-6">
            <h3 className="font-display text-lg font-bold text-white">
              Sala Protegida: {passwordModalRoom.name}
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Digite a senha informada pelo criador da sala.
            </p>
            <input
              type="password"
              autoFocus
              value={joinPassword}
              onChange={(e) => setJoinPassword(e.target.value)}
              placeholder="Senha da sala"
              className="mt-4 w-full rounded-xl border border-white/10 bg-black/50 px-4 py-2.5 text-sm text-white outline-none focus:border-rose-400"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPasswordModalRoom(null);
                  setJoinPassword('');
                }}
                className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => handleJoinRoom(passwordModalRoom.code, joinPassword)}
                className="rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
              >
                Entrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
