import { toast } from "sonner";

/**
 * Applying a new app version without interrupting anyone:
 * - a new service worker announces itself (public/sw-update.js) or takes control of the page;
 * - if the member hasn't touched the app yet (just opened it), reload now — it is barely visible;
 * - otherwise show an "update" toast with a button, and reload by itself the next time the app is
 *   left or reopened (iOS often freezes a home-screen app instead of closing it, so both count).
 * A lazy page chunk that vanished with a deploy also triggers one reload instead of an error page.
 */
export function installAppUpdateHandling() {
  if (typeof window === "undefined") return;
  let touched = false;
  const markTouched = () => {
    touched = true;
  };
  window.addEventListener("pointerdown", markTouched, { once: true, capture: true });
  window.addEventListener("keydown", markTouched, { once: true, capture: true });

  let pending = false;
  const apply = () => window.location.reload();
  const onVisibility = () => {
    // leaving the app, or coming back to it: either way nobody is mid-tap
    apply();
  };

  // The app shell loads network-first, so the open page is often already the newest build even while
  // the service worker is still updating. Only act when the server really has a newer entry script.
  const ownEntry = () =>
    [...document.scripts].map(s => s.src).find(src => /\/assets\/index-[^/]+\.js$/.test(src))?.split("/").pop();
  const isStale = async () => {
    try {
      const html = await (await fetch("/", { cache: "no-store" })).text();
      const latest = html.match(/\/assets\/(index-[^"'/]+\.js)/)?.[1];
      const mine = ownEntry();
      return !!latest && !!mine && latest !== mine;
    } catch {
      return false;
    }
  };

  const newVersion = async () => {
    if (pending) return;
    pending = true;
    if (!(await isStale())) {
      pending = false;
      return;
    }
    if (!touched) {
      apply();
      return;
    }
    document.addEventListener("visibilitychange", onVisibility);
    toast("새 버전이 준비됐어요", {
      description: "지금 적용하거나, 앱을 다시 열면 자동으로 바뀌어요.",
      duration: Infinity,
      action: { label: "지금 적용", onClick: apply },
    });
  };

  const sw = navigator.serviceWorker;
  if (sw) {
    sw.addEventListener("message", (e: MessageEvent<{ type?: string }>) => {
      if (e.data?.type !== "BFC_SW_UPDATED") return;
      e.ports[0]?.postMessage("ok");
      void newVersion();
    });
    // A page that was already controlled and gets a new controller is running an old build.
    // (The very first install also claims the page; that one is not an update.)
    const hadController = !!sw.controller;
    sw.addEventListener("controllerchange", () => {
      if (hadController) void newVersion();
    });
  }

  // A dynamic import of an old chunk failed (deleted by a deploy): reload once to pick up the new build.
  window.addEventListener("vite:preloadError", event => {
    const key = "bfc:chunk-reload";
    try {
      if (sessionStorage.getItem(key) === "1") return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* no storage: still try once */
    }
    event.preventDefault();
    window.location.reload();
  });
  window.addEventListener("load", () => {
    try {
      window.setTimeout(() => sessionStorage.removeItem("bfc:chunk-reload"), 10_000);
    } catch {
      /* ignore */
    }
  });
}
