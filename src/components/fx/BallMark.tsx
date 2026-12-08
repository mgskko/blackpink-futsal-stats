/**
 * Lightweight match ball (SVG + CSS only — no WebGL, no three.js).
 * Used on the first screens (splash, home) where a WebGL ball cost iPhones
 * hundreds of milliseconds of shader compiling right at launch.
 * The panel pattern spins; the shading stays put, which reads as a rolling ball.
 */
import { useId } from "react";

export default function BallMark({ size = 96, spin = true, className }: { size?: number; spin?: boolean; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = (k: string) => `bm-${k}-${uid}`;
  const outer = Array.from({ length: 5 }, (_, i) => (i * 72 - 90) * (Math.PI / 180));
  const pent = (cx: number, cy: number, r: number, rot: number) =>
    Array.from({ length: 5 }, (_, i) => {
      const a = rot + (i * 72 - 90) * (Math.PI / 180);
      return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
    }).join(" ");
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <radialGradient id={id("body")} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#f1f1f5" />
          <stop offset="100%" stopColor="#b9b9c6" />
        </radialGradient>
        <radialGradient id={id("shade")} cx="35%" cy="30%" r="80%">
          <stop offset="45%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#1f1f2a" stopOpacity="0.42" />
        </radialGradient>
        <radialGradient id={id("gloss")} cx="34%" cy="26%" r="22%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id("clip")}>
          <circle cx="50" cy="50" r="46" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="46" fill={`url(#${id("body")})`} />
      <g clipPath={`url(#${id("clip")})`}>
        <g className={spin ? "ball-spin" : undefined} style={{ transformOrigin: "50px 50px" }}>
          <polygon points={pent(50, 50, 13, 0)} fill="#2a2a33" />
          {outer.map((a, i) => {
            const cx = 50 + 35 * Math.cos(a);
            const cy = 50 + 35 * Math.sin(a);
            const ix = 50 + 13 * Math.cos(a);
            const iy = 50 + 13 * Math.sin(a);
            return (
              <g key={i}>
                <line x1={ix} y1={iy} x2={50 + 23 * Math.cos(a)} y2={50 + 23 * Math.sin(a)} stroke="#9a9aa8" strokeWidth="1.2" />
                <polygon points={pent(cx, cy, 12, a + Math.PI / 5)} fill="#2a2a33" />
                <line
                  x1={50 + 24 * Math.cos(a + Math.PI / 5)}
                  y1={50 + 24 * Math.sin(a + Math.PI / 5)}
                  x2={50 + 46 * Math.cos(a + Math.PI / 5)}
                  y2={50 + 46 * Math.sin(a + Math.PI / 5)}
                  stroke="#a5a5b2"
                  strokeWidth="1"
                />
              </g>
            );
          })}
          <circle cx="50" cy="50" r="13.5" fill="none" stroke="hsl(355 100% 66%)" strokeWidth="1.4" opacity="0.7" />
        </g>
      </g>
      <circle cx="50" cy="50" r="46" fill={`url(#${id("shade")})`} />
      <circle cx="50" cy="50" r="46" fill={`url(#${id("gloss")})`} />
      <circle cx="50" cy="50" r="45.6" fill="none" stroke="#00000018" strokeWidth="0.8" />
    </svg>
  );
}
