import { useRef, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";

/**
 * Directional content swap for segmented tabs: the next tab slides in from the side
 * you moved toward (like paging through iOS segmented content).
 */
export default function SlideSwitch({ id, index, children, className }: { id: string; index: number; children: ReactNode; className?: string }) {
  const prev = useRef(index);
  const dir = useRef(1);
  if (index !== prev.current) {
    dir.current = index > prev.current ? 1 : -1;
    prev.current = index;
  }
  const d = dir.current;
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={id}
        className={className}
        initial={{ opacity: 0, x: 28 * d }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -18 * d, transition: { duration: 0.12, ease: "easeIn" } }}
        transition={{ type: "spring", stiffness: 520, damping: 42, opacity: { duration: 0.18 } }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
