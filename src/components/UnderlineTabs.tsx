import { useRef } from "react";
import { motion } from "framer-motion";

interface Props<K extends string> {
  tabs: readonly (readonly [K, string])[];
  value: K;
  onChange: (k: K) => void;
  /** unique per page so the indicator animates only within its own bar */
  id: string;
  sticky?: boolean;
  top?: string;
}

/** FotMob-style text tabs with a sliding underline, on a blurred sticky bar. */
export default function UnderlineTabs<K extends string>({ tabs, value, onChange, id, sticky = true, top }: Props<K>) {
  const sentinel = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const pick = (k: K, btn: HTMLButtonElement) => {
    onChange(k);
    btn.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
    // scrolled past the tabs → bring the new tab's content to the top, like FotMob
    const s = sentinel.current, b = bar.current;
    if (!sticky || !s || !b) return;
    const stuckTop = b.getBoundingClientRect().top;
    const naturalTop = s.getBoundingClientRect().top;
    if (naturalTop < stuckTop - 1) window.scrollTo({ top: window.scrollY + naturalTop - stuckTop, behavior: "smooth" });
  };
  return (
    <>
    <div ref={sentinel} aria-hidden />
    <div
      ref={bar}
      className={`${sticky ? "sticky z-20" : ""} border-b border-white/[0.07] bg-background/85 backdrop-blur-xl`}
      style={sticky ? { top } : undefined}
      role="tablist"
    >
      <div className="no-scrollbar flex snap-x overflow-x-auto px-2">
        {tabs.map(([k, label]) => {
          const on = k === value;
          return (
            <button
              key={k}
              role="tab"
              aria-selected={on}
              onClick={e => pick(k, e.currentTarget)}
              className={`relative min-w-[4rem] flex-1 shrink-0 snap-center whitespace-nowrap px-2.5 pb-3 pt-3 text-[14px] font-bold transition-colors ${on ? "text-foreground" : "text-muted-foreground hover:text-foreground/80"}`}
            >
              {label}
              {on && (
                <motion.span
                  layoutId={`ul-${id}`}
                  className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-full bg-primary"
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
    </>
  );
}
