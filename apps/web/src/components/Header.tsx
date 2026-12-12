import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Check, Volume2, VolumeX, Shield, LogOut, Flame, Download, Share } from 'lucide-react';
import { sound } from '../lib/sound';
import { usePwaInstall } from '../lib/pwa';

interface HeaderProps {
  roomCode?: string;
  roomName?: string;
  onLeaveRoom?: () => void;
}

export function Header({ roomCode, roomName, onLeaveRoom }: HeaderProps) {
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [copied, setCopied] = useState(false);
  const { canInstall, showIosHelp, setShowIosHelp, triggerInstall } = usePwaInstall();

  const handleCopyInvite = async () => {
    if (!roomCode) return;
    const url = `${window.location.origin}/sala/${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0b0608]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="group flex items-center gap-2.5">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-600 via-orange-500 to-amber-400 p-[1px] shadow-lg shadow-rose-600/30">
            <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-[#12080b]">
              <Flame className="h-4 w-4 text-amber-300 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6" />
            </div>
          </div>
          <div>
            <div className="font-display text-base font-bold tracking-tight text-white leading-none">
              Amigos de{' '}
              <span className="bg-gradient-to-r from-rose-400 via-orange-400 to-amber-300 bg-clip-text text-transparent">
                Merda
              </span>
            </div>
            {roomName && (
              <div className="mt-0.5 text-[11px] text-zinc-400 truncate max-w-[180px] sm:max-w-[260px]">
                {roomName}
              </div>
            )}
          </div>
        </Link>

        <div className="flex items-center gap-2">
          {roomCode && (
            <button
              type="button"
              onClick={handleCopyInvite}
              data-testid="copy-invite-btn"
              className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-100 transition hover:bg-rose-500/25 cursor-pointer"
              title="Copiar link de convite"
            >
              <span className="font-mono font-bold tracking-wider text-white">{roomCode}</span>
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-amber-300" />
              )}
              <span className="hidden sm:inline">{copied ? 'Copiado!' : 'Convidar'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMuted(sound.toggleMute())}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
            title={muted ? 'Ativar sons' : 'Silenciar sons'}
            aria-label={muted ? 'Ativar sons' : 'Silenciar sons'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {!roomCode && canInstall && (
            <button
              type="button"
              onClick={() => void triggerInstall()}
              data-testid="pwa-install-btn"
              className="flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Instalar</span>
            </button>
          )}

          {!roomCode && (
            <Link
              to="/admin"
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-rose-400/40 hover:bg-white/10 hover:text-white"
            >
              <Shield className="h-3.5 w-3.5 text-rose-400" />
              <span className="hidden sm:inline">Admin</span>
            </Link>
          )}

          {roomCode && onLeaveRoom && (
            <button
              type="button"
              onClick={onLeaveRoom}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          )}
        </div>
      </div>

      {showIosHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-sm rounded-3xl p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">
              <Share className="h-6 w-6" />
            </div>
            <h3 className="mt-3 font-display text-lg font-bold text-white">
              Instalar no iPhone / iPad
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-zinc-300">
              No Safari, toque em <strong>Compartilhar</strong> na barra inferior e escolha{' '}
              <strong>Adicionar à Tela de Início</strong> para abrir o Amigos de Merda em tela
              cheia.
            </p>
            <button
              type="button"
              onClick={() => setShowIosHelp(false)}
              className="mt-5 w-full rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
