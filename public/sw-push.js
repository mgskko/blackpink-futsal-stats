/*
 * Imported into the generated service worker (vite.config.ts → workbox.importScripts).
 * Shows Bunnies FC push notifications and opens the right screen when one is tapped.
 */
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Bunnies FC";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/pwa-icon-192.png",
      badge: "/pwa-icon-192.png",
      tag: data.tag || undefined,
      renotify: !!data.tag,
      data: { url: data.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.url) || "/";
  const url = new URL(path, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      const win = wins.find((w) => w.url.startsWith(self.location.origin)) || wins[0];
      if (win) {
        // the open app routes in place (no reload); focus brings it to the front
        win.postMessage({ type: "BFC_OPEN", path });
        return "focus" in win ? win.focus() : undefined;
      }
      return self.clients.openWindow(url);
    })
  );
});
