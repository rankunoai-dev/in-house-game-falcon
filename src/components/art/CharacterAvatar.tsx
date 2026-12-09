import { CharacterProfile } from '../../types/game';

export type AvatarMood = 'idle' | 'nervous' | 'happy' | 'shocked' | 'smug';

interface Props {
  profile: CharacterProfile;
  mood?: AvatarMood;
  size?: number;
  className?: string;
  showName?: boolean;
}

/** SVG version of the in-game cartoon targets, used on the setup and result screens. */
export function CharacterAvatar({ profile: p, mood = 'idle', size = 120, className = '', showName = true }: Props) {
  const hair = p.hairColor;
  const eyes = () => {
    if (mood === 'happy') {
      return (
        <g fill="none" strokeWidth="3.5">
          <path d="M44 72 q8 -9 16 0" />
          <path d="M80 72 q8 -9 16 0" />
        </g>
      );
    }
    const r = mood === 'shocked' ? 11 : mood === 'nervous' ? 9 : 8;
    return (
      <g>
        <circle cx="52" cy="72" r={r} fill="#fff" strokeWidth="3" />
        <circle cx="88" cy="72" r={r} fill="#fff" strokeWidth="3" />
        <circle cx={mood === 'smug' ? 55 : 53} cy="73" r={mood === 'shocked' ? 3 : 4} fill="#181B20" stroke="none" />
        <circle cx={mood === 'smug' ? 91 : 89} cy="73" r={mood === 'shocked' ? 3 : 4} fill="#181B20" stroke="none" />
        {mood === 'smug' && (
          <g fill={p.skinTone} stroke="none">
            <rect x="42" y="61" width="20" height="9" />
            <rect x="78" y="61" width="20" height="9" />
          </g>
        )}
      </g>
    );
  };
  const mouth = () => {
    switch (mood) {
      case 'nervous':
        return (
          <g>
            <rect x="56" y="94" width="28" height="12" rx="4" fill="#fff" strokeWidth="3" />
            <path d="M63 94 v12 M70 94 v12 M77 94 v12" strokeWidth="1.5" />
          </g>
        );
      case 'happy':
        return <path d="M54 92 Q70 112 86 92 Z" fill="#7F1D1D" strokeWidth="3.5" />;
      case 'shocked':
        return <ellipse cx="70" cy="100" rx="9" ry="12" fill="#7F1D1D" strokeWidth="3.5" />;
      case 'smug':
        return <path d="M60 98 Q76 106 86 92" fill="none" strokeWidth="4" strokeLinecap="round" />;
      default:
        return <path d="M58 94 Q70 104 82 94" fill="none" strokeWidth="4" strokeLinecap="round" />;
    }
  };
  const hairShape = () => {
    switch (p.hairStyle) {
      case 'spiky':
        return <path d="M28 58 L34 22 L46 44 L54 14 L64 40 L74 12 L84 40 L94 16 L100 44 L112 26 L112 58 Q70 38 28 58 Z" fill={hair} />;
      case 'swoop':
        return <path d="M28 60 Q30 24 70 22 Q108 18 116 40 Q96 30 84 44 Q60 34 28 60 Z" fill={hair} />;
      case 'curly':
        return (
          <g fill={hair}>
            {[34, 48, 62, 76, 90, 104].map((x, i) => (
              <circle key={x} cx={x} cy={i === 0 || i === 5 ? 46 : 34} r="14" />
            ))}
          </g>
        );
      case 'glasses':
        return <path d="M30 56 Q32 24 70 24 Q108 24 110 56 Q90 40 70 42 Q50 40 30 56 Z" fill={hair} />;
      case 'beanie':
        return (
          <g>
            <path d="M26 56 Q28 14 70 14 Q112 14 114 56 Z" fill="#0F766E" />
            <rect x="24" y="48" width="92" height="14" rx="7" fill="#FFF8E7" />
            <circle cx="70" cy="12" r="9" fill="#FFD166" />
          </g>
        );
    }
  };

  return (
    <svg viewBox="0 0 140 200" width={size} height={(size * 200) / 140} className={className} aria-hidden="true">
      <g stroke="#181B20" strokeWidth="4" strokeLinejoin="round">
        {/* body */}
        {p.outfit === 'hoodie' && <ellipse cx="70" cy="128" rx="34" ry="12" fill={p.jacketColor} />}
        <rect x="30" y="122" width="80" height="78" rx="24" fill={p.jacketColor} />
        {p.outfit === 'jacket' ? (
          <path d="M54 124 L86 124 L70 162 Z" fill={p.accentColor} strokeWidth="3" />
        ) : (
          <path d="M60 130 L58 150 M80 130 L82 150" stroke="#FFF8E7" strokeWidth="3" />
        )}
        <circle cx="70" cy="168" r="12" fill="#FFF8E7" strokeWidth="3" />
        <circle cx="70" cy="168" r="7" fill="#F05D5E" stroke="none" />
        <circle cx="70" cy="168" r="3" fill="#FFF8E7" stroke="none" />
        {/* head: face photo when the character has one, else the cartoon face */}
        {p.facePhoto ? (
          <image href={p.facePhoto} x="18" y="16" width="104" height="104" preserveAspectRatio="xMidYMid slice" />
        ) : (
          <>
            <circle cx="26" cy="78" r="9" fill={p.skinTone} />
            <circle cx="114" cy="78" r="9" fill={p.skinTone} />
            <circle cx="70" cy="72" r="44" fill={p.skinTone} />
            {hairShape()}
            {eyes()}
            {p.hairStyle === 'glasses' && (
              <g fill="none" strokeWidth="3">
                <rect x="39" y="61" width="26" height="22" rx="6" />
                <rect x="75" y="61" width="26" height="22" rx="6" />
                <path d="M65 70 h10" />
              </g>
            )}
            {mouth()}
          </>
        )}
        {mood === 'nervous' && <path d="M112 44 q6 10 0 14 q-6 -4 0 -14 Z" fill="#7DD3FC" strokeWidth="2.5" />}
      </g>
      {showName && (
        <text
          x="70"
          y="196"
          textAnchor="middle"
          fontFamily="Bangers, Impact, sans-serif"
          fontSize="18"
          fill="#FFF8E7"
          stroke="#181B20"
          strokeWidth="4"
          paintOrder="stroke"
          letterSpacing="1"
        >
          {p.name.toUpperCase()}
        </text>
      )}
    </svg>
  );
}
