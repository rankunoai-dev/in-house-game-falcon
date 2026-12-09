interface Props {
  variant: 'mastermind' | 'chaos';
  pose?: 'idle' | 'celebrate' | 'point' | 'peek' | 'pull' | 'shock';
  size?: number;
  flip?: boolean;
  className?: string;
}

/** Original falcon mascots (SVG) for the React screens; mirrors the in-game art. */
export function FalconArt({ variant, pose = 'idle', size = 120, flip = false, className = '' }: Props) {
  const m = variant === 'mastermind';
  const body = m ? '#0F766E' : '#F05D5E';
  const wing = m ? '#115E59' : '#C7414A';
  const head = m ? '#14B8A6' : '#F4A261';
  const belly = m ? '#FFF8E7' : '#FFE08A';
  const crest = m ? '#E3B964' : '#FFD166';
  const shades = pose === 'celebrate';
  const wingUp = pose === 'celebrate' || pose === 'point' || pose === 'pull';
  const eyeR = m ? 7 : pose === 'shock' ? 12 : 10;

  return (
    <svg
      viewBox="0 0 140 160"
      width={size}
      height={(size * 160) / 140}
      className={className}
      style={{ transform: flip ? 'scaleX(-1)' : undefined, overflow: 'visible' }}
      aria-hidden="true"
    >
      <g stroke="#181B20" strokeWidth="4" strokeLinejoin="round">
        {/* tail */}
        <path d="M58 140 L82 140 L70 158 Z" fill={wing} />
        {/* back wing */}
        <ellipse cx={m ? 44 : 38} cy="98" rx="11" ry="24" fill={wing} transform={`rotate(${wingUp ? 30 : 8} ${m ? 44 : 38} 80)`} />
        {/* body */}
        <ellipse cx="70" cy="104" rx={m ? 30 : 36} ry={m ? 36 : 34} fill={body} />
        <ellipse cx="70" cy="110" rx={m ? 17 : 22} ry={m ? 23 : 21} fill={belly} stroke="none" />
        <path d="M63 100 l7 5 l7 -5 M63 110 l7 5 l7 -5" fill="none" strokeWidth="2.5" stroke={m ? '#99D5C9' : '#F4A261'} />
        {/* talons */}
        <rect x="56" y="134" width="12" height="9" rx="3" fill="#F59E0B" strokeWidth="3" />
        <rect x="72" y="134" width="12" height="9" rx="3" fill="#F59E0B" strokeWidth="3" />
        {/* front wing */}
        {pose === 'point' ? (
          <path d="M96 92 Q130 70 138 58 Q134 78 104 104 Z" fill={wing} />
        ) : pose === 'pull' ? (
          <ellipse cx="104" cy="70" rx="11" ry="26" fill={wing} transform="rotate(-20 104 70)" />
        ) : (
          <ellipse cx={m ? 96 : 102} cy="98" rx="11" ry="24" fill={wing} transform={`rotate(${wingUp ? -40 : -8} ${m ? 96 : 102} 80)`} />
        )}
        {/* head */}
        <g transform={pose === 'peek' ? 'rotate(-12 70 52)' : undefined}>
          {m ? (
            <>
              <path d="M62 28 L70 6 L77 28 Z" fill={crest} />
              <path d="M72 28 L84 12 L86 32 Z" fill={crest} />
            </>
          ) : (
            <>
              <path d="M56 26 L62 4 L70 26 Z" fill={crest} />
              <path d="M68 26 L78 4 L84 28 Z" fill={crest} />
            </>
          )}
          <circle cx="70" cy="50" r={m ? 26 : 30} fill={head} />
          {/* eyes */}
          {shades ? (
            <g>
              <rect x="46" y="38" width="20" height="14" rx="4" fill="#181B20" />
              <rect x="74" y="38" width="20" height="14" rx="4" fill="#181B20" />
              <path d="M66 44 h8" />
              <rect x="50" y="41" width="6" height="2" fill="#fff" stroke="none" />
              <rect x="78" y="41" width="6" height="2" fill="#fff" stroke="none" />
            </g>
          ) : (
            <g className="blink">
              <circle cx="59" cy="46" r={eyeR} fill="#fff" strokeWidth="3" />
              <circle cx="81" cy="46" r={eyeR} fill="#fff" strokeWidth="3" />
              <circle cx="60" cy="47" r={m ? 3.5 : 4.5} fill="#181B20" stroke="none" />
              <circle cx="82" cy="47" r={m ? 3.5 : 4.5} fill="#181B20" stroke="none" />
              <circle cx="58.5" cy="44.5" r="1.5" fill="#fff" stroke="none" />
              <circle cx="80.5" cy="44.5" r="1.5" fill="#fff" stroke="none" />
            </g>
          )}
          {m && <path d="M49 34 L64 37 M76 36 L92 30" fill="none" strokeWidth="4" strokeLinecap="round" />}
          {/* beak */}
          {m ? (
            <path d="M62 56 L80 56 L72 70 Z" fill="#F59E0B" />
          ) : pose === 'shock' || pose === 'celebrate' ? (
            <>
              <path d="M61 56 L79 56 L70 64 Z" fill="#FBBF24" />
              <path d="M63 66 L77 66 L70 74 Z" fill="#D97706" />
            </>
          ) : (
            <path d="M61 56 L79 56 L70 68 Z" fill="#FBBF24" />
          )}
        </g>
      </g>
    </svg>
  );
}
