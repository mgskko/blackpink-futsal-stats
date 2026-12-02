import { useLocation, useNavigate } from "react-router-dom";
import { Trophy, Users, BarChart3, UserCircle, Shield, Landmark, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";

interface Tab {
  path: string;
  label: string;
  icon: LucideIcon;
}

/**
 * Floating liquid-glass tab bar. Inactive tabs are icon-only so 7–8
 * destinations fit a 375 px phone; the active tab grows a glass capsule that
 * springs between positions and reveals its label.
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

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-lg border-t border-border bg-background/[0.97] backdrop-blur-md"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="flex items-stretch">
        {tabs.map(tab => {
          const active = isActive(tab.path);
          const Icon = tab.icon;
          return (
            <motion.button
              key={tab.path}
              onClick={() => navigate(tab.path)}
              aria-label={tab.label}
              aria-current={active ? "page" : undefined}
              whileTap={{ scale: 0.92 }}
              className={`flex h-[56px] flex-1 flex-col items-center justify-center gap-1 transition-colors ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <Icon size={22} strokeWidth={active ? 2.3 : 1.8} />
              <span className={`text-[11px] tracking-tight ${active ? "font-bold" : "font-medium"}`}>{tab.label}</span>
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
