import { useEffect, useRef } from "react";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { cn } from "@/lib/utils";

interface Props {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  /** show "+" for positive numbers (goal difference, margins) */
  signed?: boolean;
  duration?: number;
  /** custom formatter (e.g. currency) — receives the rounded value */
  format?: (n: number) => string;
  className?: string;
}

/**
 * Number that rolls up from 0 the first time it scrolls into view, then glides between
 * values when filters change (season / sport). Text updates bypass React re-renders.
 */
export default function CountUp({ value, decimals = 0, prefix = "", suffix = "", signed = false, duration = 0.9, format, className }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -30px 0px" });
  const reduce = useReducedMotion();
  const mv = useMotionValue(reduce ? value : 0);
  const text = useTransform(mv, v => {
    const n = Number(v.toFixed(decimals));
    if (format) return format(n);
    return `${prefix}${signed && n > 0 ? "+" : ""}${n.toFixed(decimals)}${suffix}`;
  });

  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    if (!inView) return;
    const c = animate(mv, value, { duration, ease: [0.16, 1, 0.3, 1] });
    return () => c.stop();
  }, [inView, value, duration, reduce, mv]);

  return (
    <motion.span ref={ref} className={cn("tabular-nums", className)}>
      {text}
    </motion.span>
  );
}
