import { useMemo } from 'react';

const COLORS = ['#FFD166', '#F05D5E', '#1F7A86', '#FFF8E7', '#F4A261', '#E3B964'];

/** Lightweight CSS confetti. Hidden entirely when reduced motion is on. */
export function Confetti({ count = 60, active = true }: { count?: number; active?: boolean }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.2,
        duration: 2.4 + Math.random() * 1.8,
        color: COLORS[i % COLORS.length],
        w: 6 + Math.random() * 6,
        h: 10 + Math.random() * 8,
        round: Math.random() < 0.3,
      })),
    [count]
  );
  if (!active) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden motion-reduce:hidden" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 block"
          style={{
            left: `${p.left}%`,
            width: p.w,
            height: p.round ? p.w : p.h,
            background: p.color,
            borderRadius: p.round ? '50%' : 2,
            border: '1.5px solid #181B20',
            animation: `confetti-fall ${p.duration}s ${p.delay}s cubic-bezier(.3,.6,.6,1) forwards`,
            transform: 'translateY(-10vh)',
          }}
        />
      ))}
    </div>
  );
}
