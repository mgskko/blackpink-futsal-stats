/**
 * Ambient stadium-night backdrop: drifting colour blooms, a faint pitch-line
 * motif and film grain. Fixed behind all content; transform-only animation.
 */
const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

const BloomBackground = () => (
  <div aria-hidden className="pointer-events-none fixed inset-0 z-0 mx-auto max-w-lg overflow-hidden">
    {/* one quiet accent glow — a single brand colour keeps the app calm */}
    <div className="absolute -left-40 -top-48 h-[28rem] w-[28rem] animate-[bloom-a_26s_ease-in-out_infinite] rounded-full bg-primary/15 blur-[130px]" />
    {/* centre circle motif */}
    <svg className="absolute left-1/2 top-[18%] h-[34rem] w-[34rem] -translate-x-1/2 text-foreground opacity-[0.035]" viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth="0.6">
      <circle cx="100" cy="100" r="60" />
      <circle cx="100" cy="100" r="1.6" fill="currentColor" />
      <line x1="0" y1="100" x2="200" y2="100" />
    </svg>
    <div className="absolute inset-0 opacity-[0.05] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
    <style>{`
      @keyframes bloom-a { 0%,100% { transform: translate3d(0,0,0) scale(1); } 50% { transform: translate3d(40px,60px,0) scale(1.12); } }
      @keyframes bloom-b { 0%,100% { transform: translate3d(0,0,0) scale(1); } 50% { transform: translate3d(-50px,-40px,0) scale(0.9); } }
    `}</style>
  </div>
);

export default BloomBackground;
