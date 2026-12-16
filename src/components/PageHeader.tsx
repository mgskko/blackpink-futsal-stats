import { ReactNode, useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { RotateCw } from "lucide-react";
import burneesLogo from "@/assets/burnees-logo.png";
import LanguageToggle from "@/components/LanguageToggle";
import { haptic } from "@/lib/haptics";
import ThemeToggle from "@/components/ThemeToggle";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Optional page-specific action(s) rendered on the right side. */
  rightSlot?: ReactNode;
}

/** pull distance → visible stretch, with iOS-like rubber-band resistance */
const rubber = (d: number) => 130 * (1 - Math.exp(-d / 260));
const REFRESH_AT = 78;

/**
 * iOS-style large title with motion:
 * - scrolling down tilts the title back in 3D, shrinks, blurs and fades it while the compact
 *   Liquid Glass bar springs in;
 * - pulling down at the top stretches the header (rubber band), spins the crest, and releasing
 *   past the threshold refreshes the data (pull-to-refresh).
 */
const PageHeader = ({ title, subtitle, rightSlot }: PageHeaderProps) => {
  const qc = useQueryClient();
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  // ── scroll-linked collapse ──
  const { scrollY } = useScroll();
  const p = useTransform(scrollY, [0, 120], [0, 1], { clamp: true });
  const smooth = useSpring(p, { stiffness: 260, damping: 32, mass: 0.4 });
  const titleScale = useTransform(smooth, [0, 1], [1, 0.86]);
  const titleRotate = useTransform(smooth, [0, 1], [0, 22]);
  const titleY = useTransform(smooth, [0, 1], [0, -14]);
  const titleOpacity = useTransform(smooth, [0, 0.85], [1, 0]);
  const titleBlur = useTransform(smooth, v => `blur(${(v * 5).toFixed(1)}px)`);
  const [compact, setCompact] = useState(false);
  useMotionValueEvent(scrollY, "change", v => setCompact(v > 72));
  useEffect(() => setCompact(window.scrollY > 72), []);

  // ── pull-to-stretch / refresh ──
  const pull = useMotionValue(0);
  // the header grows (not translates) so the tabs and content below move down with it
  const headerPad = useTransform(pull, v => 16 + v * 0.6);
  const stretch = useTransform(pull, [0, 130], [1, 1.12]);
  const crestRotate = useTransform(pull, [0, 130], [0, 300]);
  const hintOpacity = useTransform(pull, [8, REFRESH_AT], [0, 1]);
  const [armed, setArmed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const start = useRef<number | null>(null);

  useEffect(() => {
    if (reduce) return;
    const onStart = (e: TouchEvent) => {
      start.current = window.scrollY <= 0 ? e.touches[0].clientY : null;
    };
    const onMove = (e: TouchEvent) => {
      if (start.current == null) return;
      const dy = e.touches[0].clientY - start.current;
      if (window.scrollY > 0 || dy <= 0) { pull.set(0); return; }
      const v = rubber(dy);
      pull.set(v);
      setArmed(v >= REFRESH_AT);
    };
    const onEnd = async () => {
      if (start.current == null) return;
      start.current = null;
      const go = pull.get() >= REFRESH_AT;
      setArmed(false);
      if (go) {
        setRefreshing(true);
        animate(pull, 56, { type: "spring", stiffness: 400, damping: 30 });
        haptic("medium");
        await qc.refetchQueries({ type: "active" }).catch(() => {});
        setRefreshing(false);
      }
      animate(pull, 0, { type: "spring", stiffness: 380, damping: 26 });
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [pull, qc, reduce]);

  return (
    <>
      {/* compact Liquid Glass bar: springs in with a little 3D drop */}
      <motion.div
        className="fixed inset-x-0 top-0 z-40 mx-auto w-full max-w-lg px-3"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.5rem)", pointerEvents: compact ? "auto" : "none", transformPerspective: 700 }}
        initial={false}
        animate={compact ? { opacity: 1, y: 0, rotateX: 0, scale: 1 } : { opacity: 0, y: -18, rotateX: -40, scale: 0.94 }}
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
        aria-hidden={!compact}
      >
        <div className="liquid-glass lg-refract flex h-12 items-center gap-2.5 rounded-full pl-2 pr-3">
          <img src={burneesLogo} alt="" className="h-8 w-8 rounded-full" />
          <span className="min-w-0 flex-1 truncate text-[17px] font-bold tracking-[-0.3px] text-foreground">{title}</span>
          {rightSlot}
        </div>
      </motion.div>

      {/* pull-to-refresh hint */}
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 z-30 mx-auto flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold text-muted-foreground"
        style={{ top: "calc(env(safe-area-inset-top) + 0.6rem)", opacity: refreshing ? 1 : hintOpacity }}
      >
        <RotateCw size={13} className={refreshing ? "animate-spin text-primary" : armed ? "text-primary" : ""} />
        {refreshing ? "새로고침 중…" : armed ? "놓으면 새로고침" : "당겨서 새로고침"}
      </motion.div>

      {/* large title: stretches on pull, tilts back in 3D as it scrolls away */}
      <motion.header
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 px-4 pb-4"
        style={{ paddingTop: headerPad }}
      >
        <div className="mb-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <motion.img
              src={burneesLogo}
              alt="Bunnies FC"
              className="h-9 w-9 rounded-full ring-1 ring-border"
              style={{ rotate: crestRotate, scale: stretch }}
            />
            <span className="eyebrow">Bunnies FC</span>
          </div>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
        <motion.div
          className="flex items-end justify-between gap-3"
          style={reduce ? undefined : {
            scale: titleScale, rotateX: titleRotate, y: titleY, opacity: titleOpacity, filter: titleBlur,
            transformOrigin: "0% 100%", transformPerspective: 700,
          }}
        >
          <motion.div className="min-w-0" style={{ scale: stretch, transformOrigin: "0% 100%" }}>
            <h1 className="font-jersey text-[44px] font-black uppercase leading-[0.95] text-foreground">{title}</h1>
            {subtitle && <p className="mt-1.5 text-[13px] font-medium text-muted-foreground">{subtitle}</p>}
          </motion.div>
          {rightSlot && <div className="flex shrink-0 items-center gap-2 pb-1">{rightSlot}</div>}
        </motion.div>
      </motion.header>
    </>
  );
};

export default PageHeader;
