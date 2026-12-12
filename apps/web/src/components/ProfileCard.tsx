import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Dices, Sparkles } from 'lucide-react';
import { AVATARS } from '@amigos/shared';
import { sound } from '../lib/sound';
import { PlayerAvatar } from './PlayerAvatar';

const FUN_NICKNAMES = [
  'AmigoFalso',
  'CaloteiroVIP',
  'ReiDoBolo',
  'FofocaQuente',
  'SumidoDoRole',
  'JudasDaMesa',
  'InimigoDoPix',
  'MestreDoCaos',
  'CulpadoSempre',
  'SemNocao',
];

interface ProfileCardProps {
  nickname: string;
  avatarId: string;
  onNicknameChange: (value: string) => void;
  onAvatarChange: (avatarId: string) => void;
  inputTestId?: string;
  autoFocus?: boolean;
  compact?: boolean;
}

export function ProfileCard({
  nickname,
  avatarId,
  onNicknameChange,
  onAvatarChange,
  inputTestId = 'nickname-input',
  autoFocus = false,
  compact = false,
}: ProfileCardProps) {
  const currentIndex = Math.max(
    0,
    AVATARS.findIndex((a) => a.id === avatarId)
  );
  const currentAvatar = AVATARS[currentIndex] ?? AVATARS[0];

  const stepAvatar = (delta: number) => {
    const nextIdx = (currentIndex + delta + AVATARS.length) % AVATARS.length;
    sound.playCardSelect();
    onAvatarChange(AVATARS[nextIdx].id);
  };

  const randomizeAvatar = () => {
    const pool = AVATARS.filter((a) => a.id !== currentAvatar.id);
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? AVATARS[0];
    sound.playCardFlip();
    onAvatarChange(pick.id);
  };

  const randomizeNickname = () => {
    const pick = FUN_NICKNAMES[Math.floor(Math.random() * FUN_NICKNAMES.length)];
    sound.playCardSelect();
    onNicknameChange(pick);
  };

  return (
    <div className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute left-1/2 top-4 h-36 w-36 -translate-x-1/2 rounded-full opacity-25 blur-3xl transition-colors duration-500"
        style={{ backgroundColor: currentAvatar.color }}
      />

      <div className="relative flex flex-col items-center">
        <div className="flex items-center justify-center gap-4">
          <motion.button
            type="button"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => stepAvatar(-1)}
            aria-label="Avatar anterior"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-200 transition hover:border-white/30 hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </motion.button>

          <div className="relative">
            <motion.div
              animate={{
                boxShadow: `0 0 38px -6px ${currentAvatar.color}99, inset 0 0 24px -8px ${currentAvatar.color}66`,
                borderColor: `${currentAvatar.color}cc`,
              }}
              transition={{ duration: 0.35 }}
              className={`relative flex items-center justify-center rounded-full border-3 bg-gradient-to-b from-white/12 via-black/40 to-black/75 ${
                compact ? 'h-24 w-24' : 'h-28 w-28'
              }`}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentAvatar.id}
                  initial={{ scale: 0.45, rotate: -18, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  exit={{ scale: 0.45, rotate: 18, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                  className="flex items-center justify-center"
                >
                  <PlayerAvatar avatarId={currentAvatar.id} size={compact ? 72 : 84} />
                </motion.div>
              </AnimatePresence>
            </motion.div>

            <motion.button
              type="button"
              whileHover={{ scale: 1.12, rotate: 18 }}
              whileTap={{ scale: 0.9, rotate: -18 }}
              onClick={randomizeAvatar}
              title="Sortear personagem"
              aria-label="Sortear personagem"
              className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#12080b] bg-gradient-to-br from-rose-500 to-amber-400 text-zinc-950 shadow-lg cursor-pointer"
            >
              <Dices className="h-4 w-4 stroke-[2.4]" />
            </motion.button>
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => stepAvatar(1)}
            aria-label="Próximo avatar"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-200 transition hover:border-white/30 hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </motion.button>
        </div>

        <motion.span
          key={currentAvatar.id}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 rounded-full border border-white/10 bg-white/5 px-3 py-0.5 text-[11px] font-semibold tracking-wide text-zinc-300"
        >
          {currentAvatar.label}
        </motion.span>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
          {AVATARS.map((av) => {
            const active = av.id === currentAvatar.id;
            return (
              <button
                key={av.id}
                type="button"
                onClick={() => {
                  sound.playCardSelect();
                  onAvatarChange(av.id);
                }}
                title={av.label}
                className={`flex h-9 w-9 items-center justify-center rounded-full p-1 transition cursor-pointer ${
                  active
                    ? 'scale-115 bg-white/15 shadow-md'
                    : 'bg-white/[0.04] opacity-70 hover:opacity-100 hover:bg-white/10'
                }`}
                style={active ? { boxShadow: `0 0 0 2px ${av.color}` } : undefined}
              >
                <PlayerAvatar avatarId={av.id} size={26} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5">
        <label className="mb-1.5 block text-center text-[11px] font-bold uppercase tracking-widest text-zinc-400">
          Escolha seu Apelido
        </label>
        <div className="relative">
          <input
            type="text"
            value={nickname}
            onChange={(e) => onNicknameChange(e.target.value)}
            maxLength={20}
            autoFocus={autoFocus}
            placeholder="Digite seu apelido..."
            data-testid={inputTestId}
            className="w-full rounded-2xl border-2 border-white/15 bg-black/50 px-12 py-3 text-center font-display text-base font-bold text-white placeholder-zinc-500 outline-none transition focus:border-amber-400 focus:ring-4 focus:ring-amber-400/15"
          />
          <button
            type="button"
            onClick={randomizeNickname}
            title="Gerar apelido aleatório"
            aria-label="Gerar apelido aleatório"
            className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl bg-white/8 text-amber-300 transition hover:bg-rose-500/25 hover:text-white cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
