import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

export interface GlassOption<K extends string> {
  key: K;
  label: ReactNode;
}

interface Props<K extends string> {
  options: readonly GlassOption<K>[];
  value: K;
  onChange: (k: K, el: HTMLButtonElement) => void;
  /** unique per control so the lens only slides inside its own bar */
  id: string;
  size?: "md" | "sm";
  /** stretch items to fill the width (tab bars) instead of hugging their labels (chip rows) */
  fill?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Liquid Glass navigation control (iOS 26): a floating glass capsule whose selected item is a
 * brighter glass "lens" that springs between positions. Used for every tab bar, segmented
 * control and filter row so they all look and move the same way.
 */
export default function GlassSegmented<K extends string>({ options, value, onChange, id, size = "md", fill = false, className, ariaLabel }: Props<K>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "liquid-glass lg-refract no-scrollbar flex max-w-full snap-x overflow-x-auto rounded-full p-1",
        fill ? "w-full" : "w-fit",
        className,
      )}
    >
      {options.map(o => {
        const on = o.key === value;
        return (
          <button
            key={o.key}
            role="tab"
            aria-selected={on}
            onClick={e => { if (!on) haptic(); onChange(o.key, e.currentTarget); }}
            className={cn(
              "relative shrink-0 snap-center whitespace-nowrap rounded-full font-bold transition-colors active:scale-95",
              size === "md" ? "px-3.5 py-2 text-[14px]" : "px-3 py-1.5 text-[12px]",
              fill && "flex-1",
              on ? "text-primary" : "text-foreground/65 hover:text-foreground",
            )}
          >
            {on && (
              <motion.span
                layoutId={`glass-lens-${id}`}
                className="glass-thumb absolute inset-0 rounded-full"
                transition={{ type: "spring", stiffness: 460, damping: 34 }}
              />
            )}
            <span className="relative z-10 flex items-center justify-center gap-1">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
