import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useLocation, useNavigate, useNavigationType, type Location } from "react-router-dom";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { haptic } from "@/lib/haptics";
import {
  clearMorphs, decideNavKind, historyIndex, isStandalone, isTabRoot, nativeBackGesture, setNextNav, takeNextNav,
} from "@/lib/navMotion";

/** Scroll offsets per history entry, so back/forward returns exactly where you were. */
const scrollMemory = new Map<string, number>();

/**
 * iPhone-style page stage.
 * - Keeps showing the old page until the View Transitions snapshot is taken, then swaps,
 *   so drill-downs slide in from the right and "back" slides away (UINavigationController feel).
 * - Tab switches cross-fade. Safari's own swipe-back is detected and not animated twice.
 * - Home-screen app (no browser back gesture): drag from the left edge to go back,
 *   with an interactive page drag, edge shadow and a haptic tick when it commits.
 * Engines without View Transitions just swap instantly (same as before).
 */
export default function PageStage({
  render,
  preload,
}: {
  render: (location: Location) => ReactNode;
  /** loads the destination's code chunk; the slide starts once it's ready (or after a short cap) */
  preload?: (path: string) => Promise<unknown> | undefined;
}) {
  const location = useLocation();
  const navType = useNavigationType();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(location);
  const shownRef = useRef(location);
  const idxRef = useRef(historyIndex());
  const restore = useRef<number | null>(null);
  const x = useMotionValue(0);
  const [dragging, setDragging] = useState(false);
  const navToken = useRef(0);

  useEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
  }, []);

  // location changed → snapshot, swap, animate
  useEffect(() => {
    if (location.key === shownRef.current.key) return;
    scrollMemory.set(shownRef.current.key, window.scrollY);
    const idx = historyIndex();
    const forward = idx > idxRef.current;
    idxRef.current = idx;
    const from = shownRef.current.pathname;
    const next = location;
    const pop = navType === "POP";
    const kind =
      takeNextNav() ??
      decideNavKind(from, next.pathname, navType, { forward, nativeGesture: pop && nativeBackGesture() });

    const commit = (sync: boolean) => {
      shownRef.current = next;
      restore.current = pop ? scrollMemory.get(next.key) ?? 0 : 0;
      const apply = () => {
        setShown(next);
        setDragging(false);
      };
      if (sync) flushSync(apply);
      else apply();
      x.set(0);
    };

    const token = ++navToken.current;
    // Tab switches are instant, like a UITabBarController; only drill-downs and back animate.
    if (kind === "none" || kind === "tab" || reduce || typeof document.startViewTransition !== "function") {
      commit(false);
      clearMorphs();
      return;
    }
    const start = () => {
      if (token !== navToken.current) return; // a newer navigation took over
      const root = document.documentElement;
      root.dataset.nav = kind;
      try {
        const vt = document.startViewTransition(() => commit(true));
        vt.finished.finally(() => {
          if (root.dataset.nav === kind) delete root.dataset.nav;
          clearMorphs();
        });
      } catch {
        delete root.dataset.nav;
        commit(false);
      }
    };
    const pending = preload?.(next.pathname);
    if (!pending) start();
    else void Promise.race([pending.catch(() => {}), new Promise(r => setTimeout(r, 600))]).then(start);
  }, [location, navType, reduce, x, preload]);

  // new page: top for drill-downs, remembered offset for back/forward
  useLayoutEffect(() => {
    if (restore.current == null) return;
    window.scrollTo({ top: restore.current, behavior: "instant" as ScrollBehavior });
    restore.current = null;
  }, [shown]);

  // home-screen app: interactive edge swipe back
  useEffect(() => {
    if (reduce || !isStandalone()) return;
    type Track = { x0: number; y0: number; lastX: number; lastT: number; v: number; engaged: boolean };
    let s: Track | null = null;
    let busy = false;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      s = null;
      if (busy || e.touches.length !== 1 || t.clientX > 24) return;
      if (isTabRoot(shownRef.current.pathname) || historyIndex() <= 0) return;
      s = { x0: t.clientX, y0: t.clientY, lastX: t.clientX, lastT: e.timeStamp, v: 0, engaged: false };
    };
    const onMove = (e: TouchEvent) => {
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x0;
      const dy = t.clientY - s.y0;
      if (!s.engaged) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
          s = null;
          return;
        }
        if (dx > 10 && dx > Math.abs(dy) * 1.2) {
          s.engaged = true;
          setDragging(true);
        } else return;
      }
      if (e.cancelable) e.preventDefault();
      const dt = e.timeStamp - s.lastT;
      if (dt > 0) s.v = (t.clientX - s.lastX) / dt;
      s.lastX = t.clientX;
      s.lastT = e.timeStamp;
      x.set(Math.max(0, dx));
    };
    const onEnd = () => {
      const st = s;
      s = null;
      if (!st?.engaged) return;
      const w = window.innerWidth;
      const go = x.get() > w * 0.33 || (st.v > 0.45 && x.get() > 30);
      if (go) {
        busy = true;
        haptic();
        animate(x, w, { type: "spring", stiffness: 380, damping: 40, velocity: st.v * 1000, restDelta: 1 }).then(() => {
          setNextNav("swipe");
          navigate(-1);
          busy = false;
        });
      } else {
        animate(x, 0, { type: "spring", stiffness: 420, damping: 38 }).then(() => setDragging(false));
      }
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [navigate, reduce, x]);

  const shade = useTransform(x, v => Math.max(0, 0.18 * (1 - v / (typeof window === "undefined" ? 400 : window.innerWidth))));
  const edgeShadow = useTransform(x, v => (v > 0 ? "-14px 0 36px rgba(0,0,0,0.16)" : "none"));

  return (
    <>
      {dragging && (
        <motion.div aria-hidden className="pointer-events-none fixed inset-0 z-0 bg-muted">
          <motion.div className="absolute inset-0 bg-black" style={{ opacity: shade }} />
        </motion.div>
      )}
      {/* transform stays `none` at rest so position:fixed children keep working */}
      <motion.div className={dragging ? "relative z-[1] min-h-screen bg-background" : undefined} style={{ x, boxShadow: edgeShadow }}>
        {render(shown)}
      </motion.div>
    </>
  );
}
