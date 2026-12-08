/**
 * Applying a new app version without interrupting anyone:
 * - the service worker announces a new version (public/sw-update.js);
 * - if the member hasn't touched the app yet (just opened it), reload now — it is barely visible;
 * - otherwise reload quietly the next time the app goes to the background.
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
  const reloadWhenHidden = () => {
    if (document.visibilityState === "hidden") window.location.reload();
  };

  navigator.serviceWorker?.addEventListener("message", (e: MessageEvent<{ type?: string }>) => {
    if (e.data?.type !== "BFC_SW_UPDATED") return;
    e.ports[0]?.postMessage("ok");
    if (!touched) {
      window.location.reload();
      return;
    }
    if (pending) return;
    pending = true;
    document.addEventListener("visibilitychange", reloadWhenHidden);
  });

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
