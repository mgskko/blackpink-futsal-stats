import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { recapYear, useRecap } from "@/hooks/useRecap";
import YearRecap from "@/components/recap/YearRecap";

/**
 * The year recap opens by itself the first time a member signs in (or next opens the app) once
 * their year is over, and can be replayed from MY. It is remembered per member per year, so it
 * never interrupts twice.
 */

const seenKey = (userId: string, year: string) => `bfc:recap-seen:${year}:${userId}`;

export function hasSeenRecap(userId: string, year = recapYear()) {
  try {
    return localStorage.getItem(seenKey(userId, year)) === "1";
  } catch {
    return true; // no storage: never nag
  }
}
function markSeen(userId: string, year = recapYear()) {
  try {
    localStorage.setItem(seenKey(userId, year), "1");
  } catch {
    /* fine */
  }
}

/** Mounted once by the app: opens the story when it should and gets out of the way after. */
export function RecapGate({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  const { user, profile } = useAuth();
  const year = recapYear();
  const { recap } = useRecap(profile?.player_id, year);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user || !recap?.hasData || hasSeenRecap(user.id, year)) return;
    // let the home screen paint first, then take over
    const t = window.setTimeout(() => setOpen(true), 1200);
    return () => window.clearTimeout(t);
  }, [user, recap, year]);

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  if (!open || !recap) return null;
  return (
    <YearRecap
      recap={recap}
      onClose={() => {
        if (user) markSeen(user.id, year);
        setOpen(false);
      }}
    />
  );
}

/** MY tab: replay this year's story whenever they want. */
export function RecapCard() {
  const { user, profile } = useAuth();
  const year = recapYear();
  const { recap } = useRecap(profile?.player_id, year);
  const [open, setOpen] = useState(false);
  if (!recap?.hasData) return null;

  return (
    <>
      <motion.button
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 overflow-hidden rounded-2xl bg-kit px-4 py-4 text-left text-white"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-kit-ink">
          <Sparkles size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-jersey text-[26px] font-black leading-none text-kit-ink">{year} RECAP</span>
          <span className="mt-1 block text-[13px] text-white/65">{recap.headline}</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-white/40" />
      </motion.button>
      <AnimatePresence>
        {open && (
          <YearRecap
            recap={recap}
            onClose={() => {
              if (user) markSeen(user.id, year);
              setOpen(false);
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}
