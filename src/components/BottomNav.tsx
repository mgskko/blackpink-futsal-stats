import { useLocation, useNavigate } from "react-router-dom";
import { Trophy, Users, BarChart3, UserCircle, Shield, Landmark, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { haptic } from "@/lib/haptics";

interface Tab {
  path: string;
  label: string;
  icon: LucideIcon;
}

/**
 * iOS 26 style floating Liquid Glass tab bar.
 * Minimises on scroll down (labels fold away, the capsule shrinks — like
 * `.tabBarMinimizeBehavior(.onScrollDown)`) and expands again on scroll up or near the top.
 * Engines without backdrop blur get the solid fallback from `.liquid-glass`.
 */
const BottomNav = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { t } = useTranslation();

  const tabs: Tab[] = [
    { path: "/", label: t("nav.matches"), icon: Trophy },
    { path: "/players", label: t("nav.players"), icon: Users },
    { path: "/stats", label: t("nav.stats"), icon: BarChart3 },
    { path: "/club", label: t("nav.club"), icon: Landmark },
    { path: "/my", label: t("nav.my"), icon: UserCircle },
    ...(isAdmin ? [{ path: "/admin", label: t("nav.admin"), icon: Shield }] : []),
  ];

  // Detail routes belong to their parent tab.
  const owner = (p: string) =>
    p.startsWith("/match/")
      ? "/"
      : p.startsWith("/player/") || p === "/compare"
        ? "/players"
        : ["/tactics", "/treasury", "/guide"].some(x => p.startsWith(x))
          ? "/club"
          : p;
  const current = owner(location.pathname);
  const isActive = (path: string) => (path === "/" ? current === "/" : current.startsWith(path));

  // minimise on scroll down, expand on scroll up / near the top
  const [mini, setMini] = useState(false);
  const lastY = useRef(0);
  useEffect(() => {
    setMini(false);
    lastY.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastY.current;
      if (y < 80) setMini(false);
      else if (dy > 8) setMini(true);
      else if (dy < -8) setMini(false);
      if (Math.abs(dy) > 8) lastY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [location.pathname]);

  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 z-50 mx-auto flex max-w-lg justify-center px-3"
      style={{ bottom: "max(0.75rem, calc(env(safe-area-inset-bottom) + 0.25rem))" }}
    >
      <motion.div
        layout
        transition={{ type: "spring", stiffness: 420, damping: 36 }}
        className="vt-tabbar liquid-glass lg-refract pointer-events-auto flex items-center rounded-full p-1"
        style={{ width: mini ? "auto" : "100%" }}
        onClick={() => mini && setMini(false)}
      >
        {tabs.map(tab => {
          const active = isActive(tab.path);
          const Icon = tab.icon;
          return (
            <motion.button
              layout
              key={tab.path}
              onClick={e => {
                if (mini) { e.stopPropagation(); setMini(false); }
                haptic();
                // iOS: tapping the tab you're on scrolls it back to the top
                if (location.pathname === tab.path) window.scrollTo({ top: 0, behavior: "smooth" });
                else navigate(tab.path);
              }}
              aria-label={tab.label}
              aria-current={active ? "page" : undefined}
              whileTap={{ scale: 0.92 }}
              className={`relative flex flex-col items-center justify-center rounded-full transition-colors ${
                mini ? "h-11 w-11" : "h-[54px] flex-1 gap-0.5"
              } ${active ? "text-primary" : "text-foreground/70"}`}
            >
              {active && (
                <motion.span
                  layoutId="nav-capsule"
                  className="absolute inset-0.5 rounded-full bg-primary/10"
                  style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6), inset 0 0 0 1px hsl(var(--primary) / 0.18)" }}
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              {/* SF Symbols-style bounce when a tab becomes selected */}
              <motion.span
                className="relative z-10 flex"
                initial={false}
                animate={active ? { scale: [1, 0.78, 1.18, 0.96, 1], y: [0, 1, -3, 0, 0] } : { scale: 1, y: 0 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
              >
                <Icon size={mini ? 20 : 21} strokeWidth={active ? 2.3 : 1.8} />
              </motion.span>
              {!mini && <span className={`relative z-10 text-[10px] tracking-tight ${active ? "font-bold" : "font-medium"}`}>{tab.label}</span>}
            </motion.button>
          );
        })}
      </motion.div>
    </nav>
  );
};

export default BottomNav;
