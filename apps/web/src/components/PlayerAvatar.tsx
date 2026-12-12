interface PlayerAvatarProps {
  avatarId?: string;
  size?: number;
  className?: string;
}

export function PlayerAvatar({
  avatarId = 'fox',
  size = 40,
  className = '',
}: PlayerAvatarProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      {renderCharacter(avatarId)}
    </svg>
  );
}

function renderCharacter(id: string) {
  switch (id) {
    case 'fox':
      return (
        <g>
          {/* Ears */}
          <path d="M18 46L14 14L42 28Z" fill="#f97316" stroke="#7c2d12" strokeWidth="3" strokeLinejoin="round" />
          <path d="M22 38L20 22L34 29Z" fill="#fed7aa" />
          <path d="M82 46L86 14L58 28Z" fill="#f97316" stroke="#7c2d12" strokeWidth="3" strokeLinejoin="round" />
          <path d="M78 38L80 22L66 29Z" fill="#fed7aa" />
          {/* Head */}
          <ellipse cx="50" cy="56" rx="36" ry="32" fill="#fb923c" stroke="#7c2d12" strokeWidth="3" />
          {/* Cheeks / Snout */}
          <path d="M16 58C26 54 36 62 50 78C64 62 74 54 84 58C80 78 67 88 50 88C33 88 20 78 16 58Z" fill="#fff7ed" />
          {/* Eyes */}
          <circle cx="36" cy="52" r="5.5" fill="#18181b" />
          <circle cx="34" cy="50" r="2" fill="#fff" />
          <circle cx="64" cy="52" r="5.5" fill="#18181b" />
          <circle cx="62" cy="50" r="2" fill="#fff" />
          {/* Nose & Smile */}
          <ellipse cx="50" cy="64" rx="5.5" ry="4" fill="#18181b" />
          <path d="M43 71Q50 77 57 71" stroke="#7c2d12" strokeWidth="3" strokeLinecap="round" fill="none" />
        </g>
      );

    case 'alien':
      return (
        <g>
          {/* Antennas */}
          <path d="M34 26L24 10" stroke="#a855f7" strokeWidth="4" strokeLinecap="round" />
          <circle cx="23" cy="10" r="5.5" fill="#4ade80" stroke="#581c87" strokeWidth="2.5" />
          <path d="M66 26L76 10" stroke="#a855f7" strokeWidth="4" strokeLinecap="round" />
          <circle cx="77" cy="10" r="5.5" fill="#4ade80" stroke="#581c87" strokeWidth="2.5" />
          {/* Head */}
          <path
            d="M18 52C18 30 32 20 50 20C68 20 82 30 82 52C82 72 68 88 50 88C32 88 18 72 18 52Z"
            fill="#a855f7"
            stroke="#4c1d95"
            strokeWidth="3"
          />
          <ellipse cx="50" cy="34" rx="22" ry="8" fill="#c084fc" opacity="0.45" />
          {/* 3 Eyes */}
          <circle cx="33" cy="53" r="8" fill="#fef08a" stroke="#4c1d95" strokeWidth="2.5" />
          <circle cx="33" cy="53" r="3.5" fill="#18181b" />
          <circle cx="50" cy="43" r="7" fill="#fef08a" stroke="#4c1d95" strokeWidth="2.5" />
          <circle cx="50" cy="43" r="3" fill="#18181b" />
          <circle cx="67" cy="53" r="8" fill="#fef08a" stroke="#4c1d95" strokeWidth="2.5" />
          <circle cx="67" cy="53" r="3.5" fill="#18181b" />
          {/* Smile */}
          <path d="M38 71Q50 80 62 71" stroke="#4c1d95" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </g>
      );

    case 'cat':
      return (
        <g>
          {/* Ears */}
          <path d="M22 44L18 16L42 28Z" fill="#ec4899" stroke="#831843" strokeWidth="3" strokeLinejoin="round" />
          <path d="M78 44L82 16L58 28Z" fill="#ec4899" stroke="#831843" strokeWidth="3" strokeLinejoin="round" />
          {/* Head */}
          <circle cx="50" cy="56" r="34" fill="#f472b6" stroke="#831843" strokeWidth="3" />
          {/* Cool Sunglasses */}
          <rect x="20" y="43" width="26" height="16" rx="5" fill="#09090b" stroke="#22d3ee" strokeWidth="2.5" />
          <rect x="54" y="43" width="26" height="16" rx="5" fill="#09090b" stroke="#22d3ee" strokeWidth="2.5" />
          <path d="M46 50H54" stroke="#22d3ee" strokeWidth="2.5" />
          <path d="M25 48L32 48" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
          <path d="M59 48L66 48" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
          {/* Whiskers */}
          <path d="M12 62L26 64M12 70L26 69M88 62L74 64M88 70L74 69" stroke="#831843" strokeWidth="2.5" strokeLinecap="round" />
          {/* Nose & Smirk */}
          <path d="M46 64L54 64L50 69Z" fill="#831843" />
          <path d="M42 74Q50 79 58 73" stroke="#831843" strokeWidth="3" strokeLinecap="round" fill="none" />
        </g>
      );

    case 'skull':
      return (
        <g>
          {/* Cranium */}
          <path
            d="M20 48C20 26 33 14 50 14C67 14 80 26 80 48C80 61 73 68 68 72V82C68 85 65 88 61 88H39C35 88 32 85 32 82V72C27 68 20 61 20 48Z"
            fill="#f4f4f5"
            stroke="#164e63"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Glowing Cyan Eye Sockets */}
          <ellipse cx="36" cy="49" rx="10" ry="11" fill="#0f172a" />
          <circle cx="36" cy="49" r="4" fill="#22d3ee" />
          <ellipse cx="64" cy="49" rx="10" ry="11" fill="#0f172a" />
          <circle cx="64" cy="49" r="4" fill="#22d3ee" />
          {/* Nose */}
          <path d="M50 58L45 67H55Z" fill="#0f172a" />
          {/* Teeth */}
          <path d="M40 76V87M50 76V87M60 76V87" stroke="#164e63" strokeWidth="3" strokeLinecap="round" />
        </g>
      );

    case 'devil':
      return (
        <g>
          {/* Horns */}
          <path d="M26 34C16 24 16 12 24 10C26 18 32 22 38 26Z" fill="#fde047" stroke="#7f1d1d" strokeWidth="3" strokeLinejoin="round" />
          <path d="M74 34C84 24 84 12 76 10C74 18 68 22 62 26Z" fill="#fde047" stroke="#7f1d1d" strokeWidth="3" strokeLinejoin="round" />
          {/* Head */}
          <circle cx="50" cy="56" r="33" fill="#ef4444" stroke="#7f1d1d" strokeWidth="3" />
          {/* Mischievous Eyebrows & Eyes */}
          <path d="M28 43L43 49" stroke="#450a0a" strokeWidth="4" strokeLinecap="round" />
          <path d="M72 43L57 49" stroke="#450a0a" strokeWidth="4" strokeLinecap="round" />
          <circle cx="36" cy="54" r="5" fill="#fef08a" />
          <circle cx="36" cy="54" r="2.2" fill="#18181b" />
          <circle cx="64" cy="54" r="5" fill="#fef08a" />
          <circle cx="64" cy="54" r="2.2" fill="#18181b" />
          {/* Grin with Fang */}
          <path d="M34 69Q50 81 66 69" stroke="#450a0a" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <path d="M56 72L60 80L63 70Z" fill="#fff" />
        </g>
      );

    case 'robot':
      return (
        <g>
          {/* Antenna */}
          <path d="M50 24V12" stroke="#93c5fd" strokeWidth="4" strokeLinecap="round" />
          <circle cx="50" cy="10" r="5" fill="#38bdf8" stroke="#1e3a8a" strokeWidth="2.5" />
          {/* Ears */}
          <rect x="10" y="46" width="10" height="22" rx="4" fill="#60a5fa" stroke="#1e3a8a" strokeWidth="3" />
          <rect x="80" y="46" width="10" height="22" rx="4" fill="#60a5fa" stroke="#1e3a8a" strokeWidth="3" />
          {/* Head Box */}
          <rect x="18" y="24" width="64" height="62" rx="16" fill="#3b82f6" stroke="#1e3a8a" strokeWidth="3.2" />
          {/* LED Visor */}
          <rect x="26" y="38" width="48" height="24" rx="10" fill="#0f172a" stroke="#93c5fd" strokeWidth="2.5" />
          <circle cx="39" cy="50" r="5.5" fill="#22d3ee" />
          <circle cx="61" cy="50" r="5.5" fill="#22d3ee" />
          {/* Mouth grill */}
          <rect x="34" y="70" width="32" height="8" rx="4" fill="#1e3a8a" />
          <path d="M42 70V78M50 70V78M58 70V78" stroke="#93c5fd" strokeWidth="2" />
        </g>
      );

    case 'crown':
      return (
        <g>
          {/* Head */}
          <circle cx="50" cy="60" r="30" fill="#fde68a" stroke="#92400e" strokeWidth="3" />
          {/* Royal Crown */}
          <path
            d="M22 38L26 14L40 26L50 10L60 26L74 14L78 38Z"
            fill="#facc15"
            stroke="#92400e"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="28" r="4" fill="#ef4444" />
          <circle cx="34" cy="30" r="3" fill="#3b82f6" />
          <circle cx="66" cy="30" r="3" fill="#3b82f6" />
          {/* Eyes */}
          <circle cx="39" cy="56" r="4.5" fill="#18181b" />
          <circle cx="61" cy="56" r="4.5" fill="#18181b" />
          {/* Mustache */}
          <path
            d="M32 70C36 63 45 65 50 69C55 65 64 63 68 70C63 75 55 75 50 72C45 75 37 75 32 70Z"
            fill="#78350f"
          />
        </g>
      );

    case 'ghost':
      return (
        <g>
          {/* Ghost body */}
          <path
            d="M22 52C22 28 34 14 50 14C66 14 78 28 78 52V84L68 76L59 84L50 76L41 84L32 76L22 84Z"
            fill="#ccfbf1"
            stroke="#0f766e"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Blush */}
          <circle cx="31" cy="56" r="5" fill="#fda4af" opacity="0.7" />
          <circle cx="69" cy="56" r="5" fill="#fda4af" opacity="0.7" />
          {/* Eyes */}
          <ellipse cx="39" cy="46" rx="5" ry="6.5" fill="#0f172a" />
          <circle cx="37.5" cy="44" r="2" fill="#fff" />
          <ellipse cx="61" cy="46" rx="5" ry="6.5" fill="#0f172a" />
          <circle cx="59.5" cy="44" r="2" fill="#fff" />
          {/* Playful Tongue */}
          <path d="M43 59Q50 66 57 59" stroke="#0f766e" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M47 62C47 70 55 70 55 61Z" fill="#fb7185" />
        </g>
      );

    case 'fire':
      return (
        <g>
          {/* Outer Flame */}
          <path
            d="M50 10C62 24 78 34 78 56C78 74 66 88 50 88C34 88 22 74 22 56C22 40 32 30 36 22C38 30 42 32 44 26C46 20 48 14 50 10Z"
            fill="#f43f5e"
            stroke="#881337"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Inner Flame */}
          <path
            d="M50 32C58 42 66 50 66 62C66 74 59 82 50 82C41 82 34 74 34 62C34 50 42 42 50 32Z"
            fill="#fb923c"
          />
          {/* Determined Eyes */}
          <path d="M36 53L46 57" stroke="#4c0519" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M64 53L54 57" stroke="#4c0519" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="41" cy="61" r="4" fill="#fef08a" />
          <circle cx="59" cy="61" r="4" fill="#fef08a" />
          <path d="M43 72Q50 77 57 72" stroke="#4c0519" strokeWidth="3" strokeLinecap="round" fill="none" />
        </g>
      );

    case 'unicorn':
      return (
        <g>
          {/* Golden Horn */}
          <path d="M50 6L41 32H59Z" fill="#fde047" stroke="#854d0e" strokeWidth="3" strokeLinejoin="round" />
          {/* Ears */}
          <path d="M24 44L20 22L38 32Z" fill="#e9d5ff" stroke="#581c87" strokeWidth="3" strokeLinejoin="round" />
          <path d="M76 44L80 22L62 32Z" fill="#e9d5ff" stroke="#581c87" strokeWidth="3" strokeLinejoin="round" />
          {/* Head */}
          <circle cx="50" cy="58" r="30" fill="#f5f3ff" stroke="#581c87" strokeWidth="3" />
          {/* Rainbow Mane Tuft */}
          <path d="M32 34C38 24 54 24 62 34C54 38 40 38 32 34Z" fill="#f472b6" />
          <path d="M40 32C46 26 56 26 64 34" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" />
          {/* Eyes & Blush */}
          <circle cx="38" cy="56" r="4.8" fill="#18181b" />
          <circle cx="36.5" cy="54" r="1.8" fill="#fff" />
          <circle cx="62" cy="56" r="4.8" fill="#18181b" />
          <circle cx="60.5" cy="54" r="1.8" fill="#fff" />
          <circle cx="29" cy="64" r="4.5" fill="#f9a8d4" />
          <circle cx="71" cy="64" r="4.5" fill="#f9a8d4" />
          <path d="M43 70Q50 76 57 70" stroke="#581c87" strokeWidth="3" strokeLinecap="round" fill="none" />
        </g>
      );

    case 'octopus':
      return (
        <g>
          {/* Tentacles */}
          <path d="M24 72C16 80 18 88 26 86" stroke="#d946ef" strokeWidth="8" strokeLinecap="round" />
          <path d="M40 76C38 86 42 90 46 86" stroke="#d946ef" strokeWidth="8" strokeLinecap="round" />
          <path d="M60 76C62 86 58 90 54 86" stroke="#d946ef" strokeWidth="8" strokeLinecap="round" />
          <path d="M76 72C84 80 82 88 74 86" stroke="#d946ef" strokeWidth="8" strokeLinecap="round" />
          {/* Dome Head */}
          <path
            d="M20 52C20 26 33 14 50 14C67 14 80 26 80 52C80 68 68 78 50 78C32 78 20 68 20 52Z"
            fill="#e879f9"
            stroke="#701a75"
            strokeWidth="3.2"
          />
          <circle cx="36" cy="30" r="5" fill="#f5d0fe" opacity="0.6" />
          {/* Big Eyes */}
          <circle cx="37" cy="52" r="8" fill="#fff" stroke="#701a75" strokeWidth="2.5" />
          <circle cx="38" cy="52" r="4" fill="#18181b" />
          <circle cx="63" cy="52" r="8" fill="#fff" stroke="#701a75" strokeWidth="2.5" />
          <circle cx="62" cy="52" r="4" fill="#18181b" />
          <circle cx="50" cy="64" r="3.5" fill="#701a75" />
        </g>
      );

    case 'frog':
    default:
      return (
        <g>
          {/* Eye bumps */}
          <circle cx="32" cy="32" r="14" fill="#22c55e" stroke="#14532d" strokeWidth="3" />
          <circle cx="68" cy="32" r="14" fill="#22c55e" stroke="#14532d" strokeWidth="3" />
          {/* Head */}
          <ellipse cx="50" cy="58" rx="36" ry="28" fill="#22c55e" stroke="#14532d" strokeWidth="3" />
          {/* Belly/chin */}
          <ellipse cx="50" cy="70" rx="22" ry="12" fill="#bbf7d0" />
          {/* Eyes */}
          <circle cx="32" cy="32" r="7.5" fill="#fff" />
          <circle cx="32" cy="32" r="4" fill="#18181b" />
          <circle cx="68" cy="32" r="7.5" fill="#fff" />
          <circle cx="68" cy="32" r="4" fill="#18181b" />
          {/* Blush & Big Happy Smile */}
          <circle cx="24" cy="58" r="5" fill="#fb7185" opacity="0.65" />
          <circle cx="76" cy="58" r="5" fill="#fb7185" opacity="0.65" />
          <path d="M30 60Q50 74 70 60" stroke="#14532d" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </g>
      );
  }
}
