import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { TRAIT_TONE_CLASS, type Trait } from "@/lib/traits";

/** Trait / title chips; tap one to see the exact rule and the numbers behind it. */
export default function TraitChips({ traits, isEn, className }: { traits: Trait[]; isEn: boolean; className?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!traits.length) return null;
  const sel = traits.find(t => t.key === open);
  return (
    <div className={className}>
      <div className="flex flex-wrap gap-1.5">
        {traits.map(t => (
          <button
            key={t.key}
            onClick={() => setOpen(o => (o === t.key ? null : t.key))}
            aria-expanded={open === t.key}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-transform active:scale-95 ${TRAIT_TONE_CLASS[t.tone]} ${open === t.key ? "ring-2 ring-white/30" : ""}`}
          >
            <span>{t.emoji}</span>
            <span>{isEn ? t.label_en : t.label}</span>
          </button>
        ))}
      </div>
      <AnimatePresence>
        {sel && (
          <motion.p
            key={sel.key}
            initial={{ opacity: 0, height: 0, y: -4 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-2 overflow-hidden rounded-xl bg-secondary px-3 py-2 text-[11px] leading-relaxed text-foreground/85"
          >
            {sel.emoji} <b>{isEn ? sel.label_en : sel.label}</b> — {isEn ? sel.desc_en : sel.desc}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
