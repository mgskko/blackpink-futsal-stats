import { MatchListSkeleton } from "@/components/loading/Skeletons";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { LogIn, PenSquare } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAllFutsalData, getMatchResult, getMatchSides } from "@/hooks/useFutsalData";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import PageHeader from "@/components/PageHeader";
import SplashScreen from "@/components/SplashScreen";
import SportToggle from "@/components/SportToggle";
import SeasonHero, { type ResultKind, type SeasonRecord } from "@/components/match/SeasonHero";
import MatchCard, { type MatchStatus } from "@/components/match/MatchCard";
import { useTeamName } from "@/lib/displayName";
import { localISODate } from "@/lib/utils";
import { filterMatchesBySport, sportOfMatch, sportEmoji, type SportFilter } from "@/lib/sport";

/** Live attending-count per match (realtime). */
function useAttendanceCounts(enabled: boolean) {
  const [counts, setCounts] = useState<Record<number, number>>({});
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const fetchAttendance = async () => {
      const { data } = await supabase.from("match_attendance").select("match_id, status").eq("status", "attending");
      if (!alive || !data) return;
      const next: Record<number, number> = {};
      data.forEach((r: { match_id: number }) => {
        next[r.match_id] = (next[r.match_id] || 0) + 1;
      });
      setCounts(next);
    };
    fetchAttendance();
    const channel = supabase
      .channel("attendance-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "match_attendance" }, fetchAttendance)
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, [enabled]);
  return counts;
}

const MatchesPage = () => {
  const navigate = useNavigate();
  const { user, isAdmin, loading: authLoading } = useAuth();
  const { matches: allSportMatches, venues, teams, results, isLoading } = useAllFutsalData();
  const [sport, setSport] = useState<SportFilter>("all");
  const [view, setView] = useState<"results" | "fixtures">("results");
  const attendanceCounts = useAttendanceCounts(!!user);
  const { t, i18n } = useTranslation();
  const isEn = (i18n.language ?? "ko").startsWith("en");
  const teamName = useTeamName();

  const matches = useMemo(() => filterMatchesBySport(allSportMatches, sport), [allSportMatches, sport]);

  const rows = useMemo(() => {
    const today = localISODate();
    const venueName = new Map(venues.map(v => [v.id, v.name]));
    return [...matches]
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
      .map(match => {
        const mr = getMatchResult(teams, results, match.id);
        // Future → scheduled; past without a result record → scheduled; otherwise the result.
        const status: MatchStatus =
          match.date > today || !mr
            ? "scheduled"
            : mr.ourResult.result === "승"
              ? "win"
              : mr.ourResult.result === "패"
                ? "loss"
                : "draw";
        const venue = venueName.get(match.venue_id);
        const sides = getMatchSides(teams, match.id);
        return { match, mr, sides, status, venue: venue ? `${venue}${match.sub_venue ? ` ${match.sub_venue}` : ""}` : undefined };
      });
  }, [matches, venues, teams, results]);

  const { record, next } = useMemo(() => {
    const rec: SeasonRecord = { played: 0, win: 0, draw: 0, loss: 0, goalsFor: 0, goalsAgainst: 0, form: [] };
    rows.forEach(r => {
      if (r.status === "scheduled" || r.match.is_custom) return; // intrasquad games don't count for the club record
      rec.played++;
      rec[r.status]++;
      rec.goalsFor += r.mr?.ourResult.score_for ?? 0;
      rec.goalsAgainst += r.mr?.ourResult.score_against ?? 0;
      if (rec.form.length < 5) rec.form.push(r.status as ResultKind);
    });
    const today = localISODate();
    const upcoming = rows.filter(r => r.match.date >= today && r.status === "scheduled").at(-1);
    return {
      record: rec,
      next: upcoming
        ? {
            id: upcoming.match.id,
            date: upcoming.match.date,
            opponent: teamName(upcoming.sides.opponentTeam?.name) || t("matches.opponentFallback"),
            venue: upcoming.venue,
            attending: attendanceCounts[upcoming.match.id],
          }
        : null,
    };
  }, [rows, attendanceCounts, teamName, t]);

  const fixtures = useMemo(() => rows.filter(r => r.status === "scheduled").reverse(), [rows]);
  const played = useMemo(() => rows.filter(r => r.status !== "scheduled"), [rows]);
  const visible = view === "results" ? played : fixtures;

  // Month sections
  const sections = useMemo(() => {
    const out: { key: string; label: string; items: typeof rows }[] = [];
    visible.forEach(r => {
      const key = r.match.date.slice(0, 7);
      let sec = out[out.length - 1];
      if (!sec || sec.key !== key) {
        const [y, m] = key.split("-").map(Number);
        const label = isEn ? new Date(y, m - 1, 1).toLocaleString("en", { month: "long", year: "numeric" }) : `${y}년 ${m}월`;
        sec = { key, label, items: [] };
        out.push(sec);
      }
      sec.items.push(r);
    });
    return out;
  }, [visible, isEn]);

  if (authLoading) return <SplashScreen />;
  if (isLoading) return <MatchListSkeleton />;

  const statusLabel = (s: MatchStatus) =>
    s === "win" ? t("matches.win") : s === "loss" ? t("matches.loss") : s === "draw" ? t("matches.draw") : t("matches.scheduled");

  let idx = 0;
  return (
    <div className="relative z-10">
      <PageHeader
        title={t("matches.title")}
        subtitle={t("matches.totalCount", { count: matches.length })}
        rightSlot={
          isAdmin ? (
            <button
              onClick={() => navigate("/admin")}
              className="glass-btn lg-refract flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-primary"
            >
              <PenSquare size={12} />
              {t("matches.manage")}
            </button>
          ) : !user ? (
            <button
              onClick={() => navigate("/my")}
              className="glass-btn lg-refract flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-primary"
            >
              <LogIn size={12} />
              {t("nav.login", "로그인")}
            </button>
          ) : null
        }
      />

      {!user && (
        <p className="px-5 pb-1 text-center text-[11px] font-medium text-muted-foreground">
          {isEn ? "Guest mode · Browse freely, sign in to vote and join in" : "게스트 모드 · 자유롭게 둘러보고, 투표와 참여는 로그인 후 이용하세요"}
        </p>
      )}

      <SeasonHero record={record} next={next} isEn={isEn} onOpenMatch={id => navigate(`/match/${id}`)} />

      <div className="glass-bar sticky z-30 space-y-2 px-4 pb-3 pt-4" style={{ top: "calc(env(safe-area-inset-top) + 3.75rem)" }}>
        <div className="segmented flex w-full" role="tablist">
          {([
            ["results", isEn ? `Results ${played.length}` : `결과 ${played.length}`],
            ["fixtures", isEn ? `Fixtures ${fixtures.length}` : `일정 ${fixtures.length}`],
          ] as const).map(([k, l]) => (
            <button
              key={k}
              role="tab"
              aria-selected={view === k}
              onClick={() => setView(k)}
              className={`relative flex-1 rounded-full py-2 text-[13px] font-bold transition-colors ${view === k ? "text-primary-foreground" : "text-muted-foreground"}`}
            >
              {view === k && <motion.span layoutId="matches-view-pill" className="absolute inset-0 rounded-full gradient-pink" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative">{l}</span>
            </button>
          ))}
        </div>
        <SportToggle value={sport} onChange={setSport} isEn={isEn} className="w-full" compact />
      </div>

      <div className="px-4">
        {sections.map(sec => (
          <section key={sec.key} className="mt-3">
            <h2 className="mb-1.5 flex items-center justify-between px-1 text-[12px] font-bold text-muted-foreground" style={{ fontFamily: "inherit" }}>
              {sec.label}
              <span className="font-num text-[10px] font-semibold">{sec.items.length}{isEn ? "" : "경기"}</span>
            </h2>
            <div className="surface divide-y divide-border overflow-hidden rounded-2xl">
              {sec.items.map(({ match, mr, sides, status, venue }) => (
                <MatchCard
                  key={match.id}
                  index={idx++}
                  isEn={isEn}
                  date={match.date}
                  venue={venue}
                  sportBadge={`${sportEmoji(sportOfMatch(match))} ${match.match_type}`}
                  matchType={match.match_type}
                  isCustom={match.is_custom}
                  customLabel={t("matches.selfMatch")}
                  ourName={teamName(sides.ourTeam?.name) || t("matches.ourTeamFallback")}
                  oppName={teamName(sides.opponentTeam?.name) || t("matches.opponentFallback")}
                  scoreFor={mr?.ourResult.score_for}
                  scoreAgainst={mr?.ourResult.score_against}
                  status={status}
                  statusLabel={statusLabel(status)}
                  attending={attendanceCounts[match.id]}
                  onClick={() => navigate(`/match/${match.id}`)}
                />
              ))}
            </div>
          </section>
        ))}
        {visible.length === 0 && (
          <div className="surface mt-4 rounded-3xl px-6 py-12 text-center text-sm text-muted-foreground">
            {view === "fixtures" ? (isEn ? "No upcoming fixtures." : "예정된 경기가 없어요.") : isEn ? "No results yet." : "아직 결과가 없어요."}
          </div>
        )}
      </div>
    </div>
  );
};

export default MatchesPage;
