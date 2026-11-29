import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

/** Cards flip up into place (rotateX) as they scroll into view. */
export default function Reveal3D({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <div style={{ perspective: 1100 }} className={className}>
      <motion.div
        initial={reduce ? false : { opacity: 0, rotateX: -28, y: 30, scale: 0.97 }}
        whileInView={{ opacity: 1, rotateX: 0, y: 0, scale: 1 }}
        viewport={{ once: true, margin: "0px 0px -60px 0px" }}
        transition={{ type: "spring", stiffness: 120, damping: 18, delay }}
        style={{ transformOrigin: "50% 0%", transformStyle: "preserve-3d" }}
      >
        {children}
      </motion.div>
    </div>
  );
}
