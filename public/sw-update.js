/*
 * Imported into the generated service worker (see vite.config.ts → workbox.importScripts).
 *
 * When a NEW service worker takes over from an old one, tell every open window. The page decides
 * when to reload (right away if nobody has touched it yet, otherwise the next time it is hidden),
 * so members are never yanked out of what they are doing. Pages from older builds don't answer
 * the message; those are reloaded directly, as before. First-time installs are skipped.
 */
let hadPreviousWorker = false;

self.addEventListener("install", () => {
  // During an update, `active` is still the old worker; on a first install it is null.
  hadPreviousWorker = !!self.registration.active;
});

self.addEventListener("activate", (event) => {
  if (!hadPreviousWorker) return;
  event.waitUntil(
    self.clients
      .claim()
      .then(() => self.clients.matchAll({ type: "window" }))
      .then((windows) => {
        // Fire-and-forget on purpose: awaiting navigate() inside waitUntil would deadlock.
        windows.forEach((w) => {
          const channel = new MessageChannel();
          let answered = false;
          channel.port1.onmessage = () => {
            answered = true;
          };
          w.postMessage({ type: "BFC_SW_UPDATED" }, [channel.port2]);
          setTimeout(() => {
            if (!answered && "navigate" in w) w.navigate(w.url).catch(() => {});
          }, 1500);
        });
      })
  );
});
