import { useEffect, useState } from "react";

const KEYS = ["1", "2", "3", "win", "draw", "loss", "grid", "axis", "surface", "seq-0", "seq-1", "seq-2", "seq-3", "seq-4"] as const;
export type VizColors = Record<(typeof KEYS)[number], string>;

const read = (): VizColors => {
  const cs = getComputedStyle(document.documentElement);
  return Object.fromEntries(KEYS.map(k => [k, cs.getPropertyValue(`--viz-${k}`).trim() || "#888"])) as VizColors;
};

/**
 * Recharts writes colours into SVG attributes, where CSS variables don't resolve,
 * so read the --viz-* tokens and re-read when the theme class flips.
 */
export function useVizColors(): VizColors {
  const [c, setC] = useState<VizColors>(read);
  useEffect(() => {
    const mo = new MutationObserver(() => setC(read()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
    return () => mo.disconnect();
  }, []);
  return c;
}
