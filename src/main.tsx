import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import RootErrorBoundary from "./components/RootErrorBoundary";
import "@fontsource-variable/big-shoulders-display/index.css";
import "./index.css";
import "./i18n";
import { installAppUpdateHandling } from "./lib/appUpdate";

try {
  installAppUpdateHandling();
} catch (e) {
  console.error(e);
}

createRoot(document.getElementById("root")!).render(
  <RootErrorBoundary>
    <App />
  </RootErrorBoundary>,
);

// Installed PWAs stay alive in the background for days: re-check for a new version whenever the app
// comes back to the foreground (the new worker then announces itself, see public/sw-update.js and lib/appUpdate.ts).
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.ready
    .then((reg) => {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") void reg.update().catch(() => {});
      });
    })
    .catch(() => {});
}
