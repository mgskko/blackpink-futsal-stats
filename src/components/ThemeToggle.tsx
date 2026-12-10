import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { haptic } from "@/lib/haptics";
import { viewTransitionsOK } from "@/lib/navMotion";

/**
 * Light / dark switch. Where View Transitions exist (iOS 18+), the new theme spreads
 * from the button as a circle; the icon spins between sun and moon.
 */
const ThemeToggle = () => {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const current = (theme === "system" ? resolvedTheme : theme) ?? "dark";
  const isDark = current === "dark";

  const toggle = (e: MouseEvent<HTMLButtonElement>) => {
    const next = isDark ? "light" : "dark";
    haptic();
    const root = document.documentElement;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !viewTransitionsOK()) {
      setTheme(next);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    root.style.setProperty("--vt-x", `${x}px`);
    root.style.setProperty("--vt-y", `${y}px`);
    root.style.setProperty("--vt-r", `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
    root.dataset.nav = "theme";
    const vt = document.startViewTransition(() => {
      flushSync(() => setTheme(next));
      // apply the class right away so the "new" snapshot is already in the new theme
      root.classList.toggle("dark", next === "dark");
      root.classList.toggle("light", next === "light");
      root.style.colorScheme = next;
    });
    vt.finished.finally(() => {
      if (root.dataset.nav === "theme") delete root.dataset.nav;
    });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? t("theme.switchToLight") : t("theme.switchToDark")}
      className="glass-btn flex h-8 w-8 items-center justify-center overflow-hidden rounded-full text-foreground active:scale-90"
    >
      {mounted ? (
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={isDark ? "moon" : "sun"}
            initial={{ rotate: -90, scale: 0.4, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={{ rotate: 90, scale: 0.4, opacity: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 26 }}
            className="flex"
          >
            {isDark ? <Moon size={14} /> : <Sun size={14} />}
          </motion.span>
        </AnimatePresence>
      ) : (
        <span className="block h-3.5 w-3.5" />
      )}
    </button>
  );
};

export default ThemeToggle;
