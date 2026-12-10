/**
 * Navigation motion rules (pure, unit-tested) + the little bits of global state the
 * page stage needs: one-shot overrides, iOS edge-gesture detection and shared-element morphs.
 */
export type NavKind = "push" | "pop" | "tab" | "swipe" | "none";
export type NavAction = "PUSH" | "POP" | "REPLACE";

/** Bottom-tab roots: switching between them cross-fades (like a UITabBarController). */
export const TAB_ROOTS = ["/", "/players", "/stats", "/club", "/my", "/admin"] as const;
export const isTabRoot = (path: string) => (TAB_ROOTS as readonly string[]).includes(path);

/**
 * push  – drill down: new page slides in from the right, the old one parallaxes left (UINavigationController).
 * pop   – back: the page slides off to the right, revealing the previous one.
 * tab   – tab switch: quick cross-fade.
 * none  – redirects, same page, or the browser already animated it (Safari's own swipe-back).
 */
export function decideNavKind(
  from: string,
  to: string,
  action: NavAction,
  opts: { forward?: boolean; nativeGesture?: boolean } = {},
): NavKind {
  if (from === to || action === "REPLACE") return "none";
  if (action === "POP" && opts.nativeGesture) return "none";
  if (isTabRoot(from) && isTabRoot(to)) return "tab";
  if (action === "POP") return opts.forward ? "push" : "pop";
  return isTabRoot(to) ? "tab" : "push";
}

// ── View Transitions only where they are solid ──
// Every browser on iPhone is WebKit, and WebKit's young View Transitions implementation froze /
// blanked the screen for members. There we animate the incoming page with plain transforms instead.
const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
export const isWebKit = /AppleWebKit/.test(ua) && !/(Chrome|Chromium|Edg|OPR)\//.test(ua);
export const viewTransitionsOK = () =>
  typeof document !== "undefined" && typeof document.startViewTransition === "function" && !isWebKit;
if (typeof document !== "undefined" && viewTransitionsOK()) document.documentElement.classList.add("vt");

// ── one-shot override (e.g. our own swipe-back already animated the page away) ──
let nextKind: NavKind | null = null;
export const setNextNav = (k: NavKind) => {
  nextKind = k;
};
export const takeNextNav = () => {
  const k = nextKind;
  nextKind = null;
  return k;
};

/** Home-screen (PWA) mode: no browser chrome and no native back gesture. */
export const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

/** react-router keeps the history index in history.state.idx */
export const historyIndex = () => {
  const s = typeof window !== "undefined" ? (window.history.state as { idx?: number } | null) : null;
  return typeof s?.idx === "number" ? s.idx : 0;
};

// ── Safari's own swipe-back: it animates a snapshot itself, so we must not animate again ──
let edgeAt = 0;
let edgeArmed = false;
let edgeX0 = 0;
let uaVisual = false;
if (typeof window !== "undefined") {
  const opts = { passive: true, capture: true } as const;
  window.addEventListener("touchstart", e => {
    const x = e.touches[0]?.clientX ?? 99;
    edgeArmed = x < 22 || x > window.innerWidth - 22;
    edgeX0 = x;
    if (edgeArmed) edgeAt = performance.now();
  }, opts);
  window.addEventListener("touchend", e => {
    // a tap (e.g. on the back button) is not a gesture
    const x = e.changedTouches[0]?.clientX ?? edgeX0;
    if (edgeArmed && Math.abs(x - edgeX0) < 12) edgeArmed = false;
  }, opts);
  window.addEventListener("popstate", e => {
    uaVisual = !!(e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition;
  }, true);
}
export function nativeBackGesture() {
  const hit = uaVisual || (!isStandalone() && edgeArmed && performance.now() - edgeAt < 1500);
  uaVisual = false;
  edgeArmed = false;
  return hit;
}

// ── shared-element morphs (view-transition-name on the tapped element and its destination) ──
let activeMorph: string | null = null;
export const canMorph = viewTransitionsOK;

/** Call in a tap handler right before navigate(): the tapped element flies into its destination. */
export function morphFrom(el: Element | null | undefined, name: string) {
  if (!(el instanceof HTMLElement) || !canMorph()) return;
  clearMorphs();
  el.style.setProperty("view-transition-name", name);
  el.dataset.morph = "";
  activeMorph = name;
}
/** Destination side: returns the name only while that morph is in flight. */
export const morphName = (name: string) => (activeMorph === name ? name : undefined);
export function clearMorphs() {
  activeMorph = null;
  if (typeof document === "undefined") return;
  document.querySelectorAll<HTMLElement>("[data-morph]").forEach(el => {
    el.style.removeProperty("view-transition-name");
    delete el.dataset.morph;
  });
}

/** Tap on a row that shows a player avatar → the avatar flies into the profile hero. */
export const morphPlayer = (row: EventTarget | null, id: number) =>
  morphFrom(row instanceof Element ? row.querySelector("[data-avatar]") : null, `player-${id}`);
