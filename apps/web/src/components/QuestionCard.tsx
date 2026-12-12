import { motion } from 'framer-motion';
import { Flame } from 'lucide-react';
import type { QuestionInstance } from '@amigos/shared';

interface QuestionCardProps {
  question: QuestionInstance;
  roundNumber: number;
}

export function QuestionCard({ question, roundNumber }: QuestionCardProps) {
  return (
    <motion.div
      key={question.id}
      initial={{ opacity: 0, y: 24, rotate: -2, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      data-testid="question-card"
      className="relative mx-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-rose-500/40 bg-gradient-to-br from-[#210d14] via-[#13080c] to-[#1e100a] p-6 sm:p-8 shadow-[0_25px_70px_-15px_rgba(225,29,72,0.4)]"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-rose-500 via-orange-400 to-amber-300" />
      <div className="pointer-events-none absolute -right-14 -top-14 h-40 w-40 rounded-full bg-rose-500/20 blur-3xl" />

      <div className="relative z-10">
        <div className="mb-4 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-200">
            <Flame className="h-3.5 w-3.5 text-amber-300" />
            {question.deckName}
          </span>
          <span className="font-mono text-xs font-bold text-amber-300">
            CARTA #{roundNumber}
          </span>
        </div>

        <p className="font-display text-xl sm:text-2xl md:text-3xl font-bold leading-snug text-white">
          {question.text}
        </p>

        <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
          <span>Amigos de Merda</span>
          <span className="text-amber-300/90">Aponte o culpado 👇</span>
        </div>
      </div>
    </motion.div>
  );
}
