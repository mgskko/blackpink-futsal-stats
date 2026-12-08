/**
 * Tiny haptics helper.
 * - Android / Chromium: Vibration API.
 * - iPhone (Safari 18+, incl. home-screen apps): Safari has no Vibration API, but toggling a
 *   native `<input type="checkbox" switch>` plays the system "tick". We click a hidden switch.
 * Must be called from a user gesture (tap / touchend); anywhere else it is a silent no-op.
 */
const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
export const isIOS =
  /iPhone|iPad|iPod/.test(ua) || (typeof navigator !== "undefined" && navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export type HapticKind = "light" | "medium" | "success";

function iosTick() {
  const label = document.createElement("label");
  label.setAttribute("aria-hidden", "true");
  label.style.display = "none";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.setAttribute("switch", "");
  label.appendChild(input);
  document.head.appendChild(label);
  label.click();
  label.remove();
}

export function haptic(kind: HapticKind = "light") {
  try {
    if (typeof window === "undefined") return;
    if (isIOS) {
      iosTick();
      if (kind === "success") window.setTimeout(iosTick, 110);
      return;
    }
    if ("vibrate" in navigator) navigator.vibrate(kind === "success" ? [10, 60, 14] : kind === "medium" ? 14 : 8);
  } catch {
    /* haptics are best-effort */
  }
}
