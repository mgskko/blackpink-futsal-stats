import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";

/** club colours only: rose, bunny pink, crest ink, chalk, pitch green */
const COLORS = ["#b8375f", "#ee9db3", "#1c191f", "#f3f1f4", "#12804f", "#ee9db3"];

/**
 * One-shot confetti burst (celebrations: MOM, award winners, a submitted vote).
 * Render it with a changing `fire` key to replay. Pure transforms → cheap on iPhone.
 */
export default function Burst({ fire, count = 22, spread = 120 }: { fire: number | string; count?: number; spread?: number }) {
  const reduce = useReducedMotion();
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        const dist = spread * (0.55 + Math.random() * 0.6);
        return {
          x: Math.cos(a) * dist,
          y: Math.sin(a) * dist * 0.75 - 30,
          r: Math.random() * 540 - 270,
          c: COLORS[i % COLORS.length],
          w: 5 + Math.random() * 4,
          round: Math.random() > 0.6,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fire, count, spread],
  );
  if (reduce) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-visible">
      {bits.map((b, i) => (
        <motion.span
          key={`${fire}-${i}`}
          className="absolute"
          style={{ width: b.w, height: b.round ? b.w : b.w * 1.8, background: b.c, borderRadius: b.round ? 999 : 2 }}
          initial={{ x: 0, y: 0, scale: 0.4, opacity: 1, rotate: 0 }}
          animate={{ x: b.x, y: [0, b.y, b.y + 70], scale: 1, opacity: [1, 1, 0], rotate: b.r }}
          transition={{ duration: 1.3, ease: [0.16, 1, 0.3, 1], times: [0, 0.55, 1] }}
        />
      ))}
    </span>
  );
}
