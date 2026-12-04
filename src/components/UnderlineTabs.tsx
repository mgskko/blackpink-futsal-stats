import { useRef } from "react";
import GlassSegmented from "@/components/GlassSegmented";

interface Props<K extends string> {
  tabs: readonly (readonly [K, string])[];
  value: K;
  onChange: (k: K) => void;
  /** unique per page so the indicator animates only within its own bar */
  id: string;
  sticky?: boolean;
  top?: string;
}

/** Section tabs as a Liquid Glass capsule with a sliding glass lens (sticky by default). */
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
      className={`${sticky ? "glass-bar sticky z-20" : ""} px-3 py-2`}
      style={sticky ? { top } : undefined}
    >
      <GlassSegmented
        id={`tabs-${id}`}
        fill
        options={tabs.map(([k, label]) => ({ key: k, label }))}
        value={value}
        onChange={(k, el) => pick(k, el)}
      />
    </div>
    </>
  );
}
