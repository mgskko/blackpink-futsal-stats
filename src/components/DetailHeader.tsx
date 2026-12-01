import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { motion, useScroll, useSpring } from "framer-motion";

interface Props {
  title: string;
  subtitle?: ReactNode;
  right?: ReactNode;
}

/** Height of the bar below the safe area — sticky children offset by this. */
export const DETAIL_HEADER_OFFSET = "calc(env(safe-area-inset-top) + 3.5rem)";

/**
 * Sticky glass top bar for drill-down pages. Pads for the iPhone safe area so
 * it never slides under the Dynamic Island in standalone (PWA) mode.
 */
export default function DetailHeader({ title, subtitle, right }: Props) {
  const navigate = useNavigate();
  const back = () => (window.history.length > 1 ? navigate(-1) : navigate("/"));
  // reading progress along the bottom edge
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 260, damping: 40, mass: 0.3 });
  const latin = !/[^\x20-\x7E]/.test(title);
  return (
    <div
      className="sticky z-30 -mt-[env(safe-area-inset-top)] border-b border-white/[0.06] bg-background/70 backdrop-blur-2xl backdrop-saturate-150"
      style={{ top: 0, paddingTop: "env(safe-area-inset-top)" }}
    >
      <div className="flex h-14 items-center gap-3 px-3">
        <button
          onClick={back}
          aria-label="Back"
          className="liquid-glass pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-foreground"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className={`truncate leading-none text-foreground ${latin ? "font-display text-xl tracking-wider" : "text-[17px] font-black tracking-tight"}`}>{title}</h1>
          {subtitle && <div className="mt-0.5 truncate text-[11px] font-medium text-muted-foreground">{subtitle}</div>}
        </div>
        {right}
      </div>
      <motion.div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-[2px] origin-left gradient-pink"
        style={{ scaleX: progress }}
      />
    </div>
  );
}
