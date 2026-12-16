import { motion } from "framer-motion";
import { ratingTone } from "@/lib/matchRating";

/** One scale: 8+ wears the club kit, then green → amber → red; dash when no rating. */
export const ratingColor = ratingTone;

/** Rating chip in jersey numerals — pops in the first time it scrolls into view. */
export default function RatingBadge({ value, size = "md" }: { value: number; size?: "sm" | "md" | "lg" }) {
  const cls = size === "lg" ? "h-9 min-w-12 text-[24px]" : size === "sm" ? "h-5 min-w-8 text-[14px]" : "h-7 min-w-10 text-[19px]";
  return (
    <motion.span
      initial={{ scale: 0.55, opacity: 0 }}
      whileInView={{ scale: 1, opacity: 1 }}
      viewport={{ once: true, margin: "0px 0px -20px 0px" }}
      transition={{ type: "spring", stiffness: 520, damping: 22 }}
      className={`inline-flex items-center justify-center rounded-lg px-1.5 font-jersey font-extrabold leading-none ${cls} ${ratingColor(value)}`}
    >
      {value ? value.toFixed(1) : "–"}
    </motion.span>
  );
}
