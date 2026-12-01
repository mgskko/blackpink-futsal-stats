import { motion } from "framer-motion";

/** Route-change loader: pitch lines draw themselves while a ball bounces across. */
export default function PitchLoader({ label }: { label?: string }) {
  const draw = (delay: number) => ({
    initial: { pathLength: 0, opacity: 0.2 },
    animate: { pathLength: [0, 1, 1], opacity: [0.2, 0.9, 0.2] },
    transition: { duration: 1.8, delay, repeat: Infinity, ease: "easeInOut" as const },
  });
  return (
    <div className="flex flex-col items-center gap-4" role="status" aria-label={label ?? "Loading"}>
      <div className="relative" style={{ width: 132, height: 88 }}>
        <svg viewBox="0 0 132 88" className="absolute inset-0 h-full w-full" fill="none" stroke="hsl(var(--primary))" strokeWidth="1.6" strokeLinecap="round">
          <motion.rect x="2" y="2" width="128" height="84" rx="6" {...draw(0)} />
          <motion.path d="M66 2 V86" {...draw(0.15)} />
          <motion.circle cx="66" cy="44" r="13" {...draw(0.3)} />
          <motion.path d="M2 24 H20 V64 H2 M130 24 H112 V64 H130" {...draw(0.45)} />
        </svg>
        <motion.div
          className="absolute h-4 w-4 rounded-full bg-white shadow-[0_0_14px_rgba(255,255,255,0.7)]"
          style={{ top: 36 }}
          animate={{ left: [10, 112, 10], y: [0, -16, 0, -16, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
      {label && <p className="text-[12px] font-semibold text-muted-foreground">{label}</p>}
    </div>
  );
}
