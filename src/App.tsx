import { lazy, Suspense, useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { pokeReminders } from "@/lib/push";
import { PushOnboardingSheet } from "@/components/PushCard";
import { RecapGate } from "@/components/recap/RecapGate";
import { touchVisit } from "@/lib/activity";
import { useAuth } from "@/hooks/useAuth";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/hooks/useAuth";
import BottomNav from "@/components/BottomNav";
import PWAInstallPrompt from "@/components/PWAInstallPrompt";
import AppErrorBoundary from "@/components/AppErrorBoundary";
import RouteLoader from "@/components/RouteLoader";
import FetchBar from "@/components/loading/FetchBar";
import LiquidGlassDefs from "@/components/fx/LiquidGlassDefs";
import PageStage from "@/components/fx/PageStage";
import MatchesPage from "@/pages/MatchesPage";

// Home is eager (first paint); every other page is its own chunk, loaded when you go there.
// The page stage waits for that chunk before animating, so a transition never lands on a loader.
const pages = {
  matchDetail: () => import("@/pages/MatchDetailPage"),
  players: () => import("@/pages/PlayersPage"),
  playerDetail: () => import("@/pages/PlayerDetailPage"),
  stats: () => import("@/pages/StatisticsPage"),
  compare: () => import("@/pages/ComparisonPage"),
  tactics: () => import("@/pages/TacticsPage"),
  clubhouse: () => import("@/pages/ClubhousePage"),
  club: () => import("@/pages/ClubPage"),
  treasury: () => import("@/pages/TreasuryPage"),
  my: () => import("@/pages/MyPage"),
  admin: () => import("@/pages/AdminPage"),
  adminMatch: () => import("@/pages/AdminMatchPage"),
  notFound: () => import("@/pages/NotFound"),
};
const MatchDetailPage = lazy(pages.matchDetail);
const PlayersPage = lazy(pages.players);
const PlayerDetailPage = lazy(pages.playerDetail);
const StatisticsPage = lazy(pages.stats);
const ComparisonPage = lazy(pages.compare);
const TacticsPage = lazy(pages.tactics);
const ClubhousePage = lazy(pages.clubhouse);
const ClubPage = lazy(pages.club);
const TreasuryPage = lazy(pages.treasury);
const MyPage = lazy(pages.my);
const AdminPage = lazy(pages.admin);
const AdminMatchScreen = lazy(() => pages.adminMatch().then(m => ({ default: m.AdminMatchScreen })));
const AdminNewMatchScreen = lazy(() => pages.adminMatch().then(m => ({ default: m.AdminNewMatchScreen })));
const NotFound = lazy(pages.notFound);

/** Chunk for a path, so the page stage can load it before it starts the transition. */
function chunkFor(path: string): (() => Promise<unknown>) | undefined {
  if (path.startsWith("/match/")) return pages.matchDetail;
  if (path.startsWith("/player/")) return pages.playerDetail;
  if (path.startsWith("/admin/")) return pages.adminMatch;
  const map: Record<string, () => Promise<unknown>> = {
    "/players": pages.players,
    "/stats": pages.stats,
    "/compare": pages.compare,
    "/tactics": pages.tactics,
    "/guide": pages.clubhouse,
    "/club": pages.club,
    "/treasury": pages.treasury,
    "/my": pages.my,
    "/admin": pages.admin,
  };
  return map[path];
}
const preloadPage = (path: string) => chunkFor(path)?.();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Club data changes a few times a week — don't refetch 7 tables on every tab switch.
      staleTime: 60_000,
      gcTime: 30 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

/** Tapping a notification while the app is open routes in place; app opens also nudge due reminders. */
function PushBridge() {
  const navigate = useNavigate();
  useEffect(() => {
    pokeReminders();
    const sw = navigator.serviceWorker;
    if (!sw) return;
    const onMessage = (e: MessageEvent<{ type?: string; path?: string }>) => {
      if (e.data?.type === "BFC_OPEN" && typeof e.data.path === "string" && e.data.path.startsWith("/")) navigate(e.data.path);
    };
    sw.addEventListener("message", onMessage);
    return () => sw.removeEventListener("message", onMessage);
  }, [navigate]);
  return null;
}

/** Signed-in members leave a "seen today" mark when they open (or come back to) the app. */
function VisitTracker() {
  const { user } = useAuth();
  useEffect(() => {
    if (!user) return;
    touchVisit(user.id);
    const onVisible = () => document.visibilityState === "visible" && touchVisit(user.id);
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [user]);
  return null;
}

function AppRoutes() {
  return (
    <PageStage
      preload={preloadPage}
      render={location => (
        <AppErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<RouteLoader />}>
            <Routes location={location}>
              <Route path="/" element={<MatchesPage />} />
              <Route path="/match/:id" element={<MatchDetailPage />} />
              <Route path="/players" element={<PlayersPage />} />
              <Route path="/player/:id" element={<PlayerDetailPage />} />
              <Route path="/stats" element={<StatisticsPage />} />
              <Route path="/compare" element={<ComparisonPage />} />
              <Route path="/tactics" element={<TacticsPage />} />
              <Route path="/club" element={<ClubPage />} />
              <Route path="/guide" element={<ClubhousePage />} />
              <Route path="/clubhouse" element={<Navigate to="/guide" replace />} />
              <Route path="/treasury" element={<TreasuryPage />} />
              <Route path="/my" element={<MyPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/admin/new" element={<AdminNewMatchScreen />} />
              <Route path="/admin/match/:id" element={<AdminMatchScreen />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AppErrorBoundary>
      )}
    />
  );
}

/** The year story takes the screen first; the notification sheet waits its turn. */
function Prompts() {
  const [recapOpen, setRecapOpen] = useState(false);
  return (
    <>
      <RecapGate onOpenChange={setRecapOpen} />
      {!recapOpen && <PushOnboardingSheet />}
    </>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <MotionConfig reducedMotion="user">
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} storageKey="bunnies-theme-v2">
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <LiquidGlassDefs />
            <Sonner position="top-center" offset="calc(env(safe-area-inset-top) + 12px)" />
            <BrowserRouter>
              <FetchBar />
              <PushBridge />
              <Prompts />
              <VisitTracker />
              <div className="relative mx-auto min-h-screen max-w-lg overflow-x-clip bg-background safe-bottom">
                <AppRoutes />
                <BottomNav />
                <PWAInstallPrompt />
              </div>
            </BrowserRouter>
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  </QueryClientProvider>
);

export default App;
