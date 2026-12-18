import { officialMom } from "@/lib/potm";
import { useMomVotes } from "@/hooks/useSquadTable";
import { isGuestPlayer } from "@/lib/guests";
import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAllFutsalData, getPlayerName, useMatchQuarters } from "@/hooks/useFutsalData";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { notifyMatch } from "@/lib/push";
import { Trash2, Edit, Plus, Save, AlertTriangle, UserPlus, Star, X, Search, Link2, Sigma } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { MATCH_FORMATS, DEFAULT_FORMAT } from "@/lib/positions";
import AdminLineupEditor from "@/components/admin/AdminLineupEditor";
import GoalForm, { emptyDraft, type GoalDraft } from "@/components/admin/GoalForm";
import AdminStep, { Chip } from "@/components/admin/AdminStep";
import YouTubePlayer, { type YouTubeHandle } from "@/components/media/YouTubePlayer";
import { extractYoutubeId, formatSeconds, parseTimestamp } from "@/lib/youtube";

const AGE_CATEGORIES = [
  "20대 초반", "20대 중반", "20대 후반",
  "2030 혼합", "30대 초반", "30대 중반", "30대 후반",
  "3040 혼합", "30대초중반", "30대중~40대",
  "정보없음",
];


/** Card inside a step: small muted heading, soft inset surface. */
function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-secondary p-3.5 ring-1 ring-border">
      <h3 className="mb-2.5 text-[12px] font-bold text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function ScoreStepper({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
      <span className="max-w-full truncate text-[12px] font-bold text-muted-foreground">{label}</span>
      <div className="flex items-center gap-1 min-[380px]:gap-2">
        <button onClick={() => onChange(Math.max(0, value - 1))} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary min-[380px]:h-10 min-[380px]:w-10 text-lg font-black active:scale-90" aria-label={`${label} -1`}>−</button>
        <span className="w-8 text-center font-num text-3xl font-black tabular-nums min-[380px]:w-10 min-[380px]:text-4xl">{value}</span>
        <button onClick={() => onChange(value + 1)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary min-[380px]:h-10 min-[380px]:w-10 text-lg font-black active:scale-90" aria-label={`${label} +1`}>+</button>
      </div>
    </div>
  );
}

interface AdminMatchEditProps {
  /** Open one match directly (per-match admin screen) instead of showing the picker. */
  fixedMatchId?: number;
  onDeleted?: () => void;
}

const AdminMatchEdit = ({ fixedMatchId, onDeleted }: AdminMatchEditProps = {}) => {
  const { matches, venues, teams, results, players, rosters, goalEvents } = useAllFutsalData();
  const queryClient = useQueryClient();
  const [selectedMatchId, setSelectedMatchId] = useState("");
  const [scoreFor, setScoreFor] = useState(0);
  const [scoreAgainst, setScoreAgainst] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<{ type: "match" | "goal" | "roster"; id: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [editFormat, setEditFormat] = useState<string>(DEFAULT_FORMAT);

  // Goal editing (one chip form for add + edit)
  const [editingGoalId, setEditingGoalId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<GoalDraft>(emptyDraft());

  // YouTube link editing
  const [editYoutubeLink, setEditYoutubeLink] = useState("");

  // Venue editing
  const [editVenueId, setEditVenueId] = useState("");
  const [editSubVenue, setEditSubVenue] = useState("");
  const [venueQuery, setVenueQuery] = useState("");

  // Add goal record
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [draft, setDraft] = useState<GoalDraft>(emptyDraft());

  // Roster add
  const [showAddRoster, setShowAddRoster] = useState(false);
  const [addToTeamId, setAddToTeamId] = useState<number | null>(null);

  // Basic info
  const [editDate, setEditDate] = useState("");
  const [editOpponent, setEditOpponent] = useState("");
  const [addTeamId, setAddTeamId] = useState<number | null>(null);

  // Manual MOM
  const [manualMOM, setManualMOM] = useState("");
  // Locally removed roster rows: hides chips instantly, independent of cache/refetch timing.
  const [removedRosterIds, setRemovedRosterIds] = useState<Set<number>>(new Set());

  // Safety net: Radix dialogs can leave `pointer-events: none` on <body> when the
  // element that opened them disappears. Always restore interactivity once closed.
  const unlockBody = () => {
    if (typeof document === "undefined") return;
    document.body.style.pointerEvents = "";
    document.body.style.removeProperty("pointer-events");
  };
  useEffect(() => {
    if (deleteTarget) return;
    const t = setTimeout(unlockBody, 300);
    return () => clearTimeout(t);
  }, [deleteTarget]);

  const sortedMatches = [...matches].sort((a, b) => b.date.localeCompare(a.date));
  const matchId = selectedMatchId ? Number(selectedMatchId) : null;
  const matchTeams = matchId ? teams.filter(t => t.match_id === matchId) : [];
  const matchResults = matchId ? results.filter(r => r.match_id === matchId) : [];
  // Only keep roster rows whose player still exists — prevents dangling "#선수47" chips.
  const knownPlayerIds = new Set(players.map(p => p.id));
  const matchRoster = matchId
    ? rosters.filter(r => r.match_id === matchId && !removedRosterIds.has(r.id) && knownPlayerIds.has(r.player_id))
    : [];
  const matchGoals = matchId ? goalEvents.filter(g => g.match_id === matchId).sort((a, b) => a.quarter - b.quarter) : [];
  const selectedMatch = matchId ? matches.find(m => m.id === matchId) : null;
  const isCustomMatch = selectedMatch?.is_custom ?? false;
  const ourTeam = matchTeams.find(t => t.is_ours);
  const ourResult = ourTeam ? matchResults.find(r => r.team_id === ourTeam.id) : null;
  const rosterPlayerIds = new Set(matchRoster.map(r => r.player_id));
  const rosterPlayers = players.filter(p => rosterPlayerIds.has(p.id));
  // active members plus guest accounts (용병 can score/assist even when marked inactive)
  const nonRosterPlayers = players.filter(p => (p.is_active || isGuestPlayer(p)) && !rosterPlayerIds.has(p.id));

  // For custom matches: group roster by team
  const teamA = isCustomMatch ? matchTeams[0] : null;
  const teamB = isCustomMatch ? matchTeams[1] : null;

  const invalidateAll = () => {
    ["matches", "teams", "results", "rosters", "goal_events", "match_attendance", "mom_votes", "mom_votes_all"].forEach(k =>
      queryClient.invalidateQueries({ queryKey: [k] })
    );
  };

  const handleSelectMatch = (v: string) => {
    setSelectedMatchId(v);
    setRemovedRosterIds(new Set());
    setEditingGoalId(null);
    setShowAddGoal(false);
    setShowAddRoster(false);
    const mid = Number(v);
    const mTeams = teams.filter(t => t.match_id === mid);
    const m = matches.find(m => m.id === mid);
    if (m?.is_custom) {
      // For intrasquad matches: scoreFor = Team A's goals, scoreAgainst = Team B's goals
      const tA = mTeams[0];
      const tB = mTeams[1];
      const rA = tA ? results.find(r => r.team_id === tA.id && r.match_id === mid) : null;
      const rB = tB ? results.find(r => r.team_id === tB.id && r.match_id === mid) : null;
      setScoreFor(rA?.score_for || 0);
      setScoreAgainst(rB?.score_for || 0);
    } else {
      const ot = mTeams.find(t => t.is_ours);
      const or2 = ot ? results.find(r => r.team_id === ot.id && r.match_id === mid) : null;
      setScoreFor(or2?.score_for || 0);
      setScoreAgainst(or2?.score_against || 0);
    }
    setEditYoutubeLink(m?.youtube_link || "");
    setEditDate(m?.date || "");
    setEditOpponent(mTeams.find(t => !t.is_ours)?.name || "");
    setAddTeamId(mTeams.find(t => t.is_ours)?.id ?? null);
    setDraft(emptyDraft(1, m?.is_custom ? null : mTeams.find(t => t.is_ours)?.id ?? null));
    setManualMOM("");
    setVenueQuery("");
    setEditVenueId(m?.venue_id ? String(m.venue_id) : "");
    setEditSubVenue((m as any)?.sub_venue || "");
    setEditFormat((m as any)?.match_format || DEFAULT_FORMAT);
  };

  // Per-match screen: select the given match once data has loaded.
  useEffect(() => {
    // re-run when teams/results arrive after matches, otherwise the opponent and score start empty
    if (fixedMatchId && matches.length) handleSelectMatch(String(fixedMatchId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixedMatchId, matches.length, teams.length, results.length]);

  const matchQuartersQ = useMatchQuarters(matchId ?? 0);
  const loggedQuarters = [...(matchQuartersQ.data ?? [])].sort((a, b) => a.quarter - b.quarter);

  // quarters to offer: what the match actually had (lineup log / goals), at least 4; more via "+ 쿼터"
  const quarterOptions = (() => {
    const n = Math.max(4, ...loggedQuarters.map(q => q.quarter), ...matchGoals.map(g => g.quarter));
    return Array.from({ length: Math.min(12, n) }, (_, i) => i + 1);
  })();

  /** players on the pitch per quarter, from the lineup log */
  const onPitchByQuarter = (() => {
    const out = new Map<number, Set<number>>();
    const ids = (u: any) => (["GK", "DF", "MF", "FW"] as const).flatMap(r => (Array.isArray(u?.[r]) ? u[r] : u?.[r] != null ? [u[r]] : []).map(Number));
    loggedQuarters.forEach(q => {
      const l: any = q.lineup;
      if (!l || typeof l !== "object") return;
      out.set(q.quarter, new Set(l.teamA || l.teamB ? [...ids(l.teamA), ...ids(l.teamB)] : ids(l)));
    });
    return out;
  })();

  /** goals logged per quarter vs the quarter score (normal matches): spot missing or extra goal records */
  const quarterCheck = (() => {
    if (isCustomMatch || loggedQuarters.length === 0) return [];
    return loggedQuarters.map(q => {
      const ours = matchGoals.filter(g => g.quarter === q.quarter && !(g.is_own_goal && g.goal_player_id)).length;
      return { quarter: q.quarter, logged: ours, score: q.score_for || 0 };
    });
  })();

  // official MOM for this match (votes / admin pick, else Data MOM) — the one the awards count
  const { data: allMomVotes = [] } = useMomVotes();
  const matchVotes = allMomVotes.filter(v => v.match_id === matchId);
  const currentMom = selectedMatch ? officialMom(selectedMatch, players, teams, results, goalEvents, loggedQuarters, allMomVotes) : null;
  const dataMomId = selectedMatch && currentMom?.source === "vote"
    ? officialMom(selectedMatch, players, teams, results, goalEvents, loggedQuarters, []).playerIds[0] ?? null
    : null;

  /** a scorer/assister picked from outside the squad joins the squad on save */
  const ensureInRoster = async (ids: (string | number | null | undefined)[], teamId?: number | null) => {
    if (!matchId) return;
    const target = teamId || ourTeam?.id || matchTeams[0]?.id;
    const missing = [...new Set(ids.filter(Boolean).map(Number))].filter(id => !rosterPlayerIds.has(id));
    if (!target || missing.length === 0) return;
    const { error } = await supabase.from("rosters").insert(missing.map(player_id => ({ match_id: matchId, team_id: target, player_id })));
    if (error) throw error;
  };

  // ── video-synced logging ──
  const ytRef = useRef<YouTubeHandle>(null);
  const ytId = extractYoutubeId(selectedMatch?.youtube_link ?? null);
  /** Pause the video, stamp the current time and guess the quarter from earlier stamped goals. */
  const captureMoment = () => {
    const t = ytRef.current?.time() ?? 0;
    ytRef.current?.pause();
    const before = matchGoals
      .map(g => ({ q: g.quarter, s: parseTimestamp(g.video_timestamp) }))
      .filter((x): x is { q: number; s: number } => x.s != null && x.s <= t)
      .sort((a, b) => b.s - a.s)[0];
    setDraft(d => ({ ...emptyDraft(before?.q ?? d.quarter, d.teamId), ts: formatSeconds(t) }));
    setShowAddGoal(true);
  };

  const saveVenue = async (venueId: number | null, sub: string | null) => {
    if (!matchId) return;
    try {
      const { error } = await supabase.from("matches").update({ venue_id: venueId, sub_venue: sub } as any).eq("id", matchId);
      if (error) throw error;
      invalidateAll();
      toast({ title: "구장 저장 ✅" });
    } catch (err: any) { toast({ title: "오류", description: err.message, variant: "destructive" }); }
  };

  const saveYoutube = async () => {
    if (!matchId) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("matches").update({ youtube_link: editYoutubeLink.trim() || null }).eq("id", matchId);
      if (error) throw error;
      invalidateAll();
      toast({ title: "영상 링크 저장 ✅" });
    } catch (err: any) { toast({ title: "오류", description: err.message, variant: "destructive" }); }
    finally { setSaving(false); }
  };

  const handleSaveBasic = async () => {
    if (!matchId) return;
    if (!editDate) {
      toast({ title: "날짜를 입력하세요", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.from("matches").update({ date: editDate }).eq("id", matchId);
      if (error) throw error;
      const name = editOpponent.trim();
      if (!isCustomMatch && name) {
        const opp = matchTeams.find(t => !t.is_ours);
        if (opp) {
          if (opp.name !== name) {
            const { error: e2 } = await supabase.from("teams").update({ name }).eq("id", opp.id);
            if (e2) throw e2;
          }
        } else {
          // Match was created without an opponent: add the team and a mirrored result row,
          // otherwise the match can never show a scoreline.
          const { data: t, error: e3 } = await supabase.from("teams").insert({ match_id: matchId, name, is_ours: false }).select().single();
          if (e3) throw e3;
          const r = ourResult;
          const sf = r?.score_against ?? 0;
          const sa = r?.score_for ?? 0;
          const { error: e4 } = await supabase.from("results").insert({
            match_id: matchId, team_id: t.id, score_for: sf, score_against: sa, result: sf > sa ? "승" : sf < sa ? "패" : "무",
          });
          if (e4) throw e4;
        }
      }
      invalidateAll();
      toast({ title: "경기 정보가 저장되었습니다 ✅" });
    } catch (err: any) {
      toast({ title: "오류", description: err.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  /** Fill the score editor with the sum of the quarter scores. */
  const fillScoreFromQuarters = async () => {
    if (!matchId) return;
    const { data } = await (supabase as any).from("match_quarters").select("score_for, score_against").eq("match_id", matchId);
    if (!data || data.length === 0) {
      toast({ title: "저장된 쿼터 스코어가 없습니다", variant: "destructive" });
      return;
    }
    setScoreFor(data.reduce((s: number, q: any) => s + (q.score_for || 0), 0));
    setScoreAgainst(data.reduce((s: number, q: any) => s + (q.score_against || 0), 0));
  };

  const handleSaveScore = async () => {
    if (!matchId) return;
    setSaving(true);
    try {
      if (isCustomMatch && teamA && teamB) {
        // Intrasquad: scoreFor = Team A goals, scoreAgainst = Team B goals
        const aResult = scoreFor > scoreAgainst ? "승" : scoreFor < scoreAgainst ? "패" : "무";
        const bResult = scoreFor > scoreAgainst ? "패" : scoreFor < scoreAgainst ? "승" : "무";
        await supabase.from("results").update({ score_for: scoreFor, score_against: scoreAgainst, result: aResult }).eq("match_id", matchId).eq("team_id", teamA.id);
        await supabase.from("results").update({ score_for: scoreAgainst, score_against: scoreFor, result: bResult }).eq("match_id", matchId).eq("team_id", teamB.id);
      } else {
        for (const team of matchTeams) {
          const isOurs = team.is_ours;
          const sf = isOurs ? scoreFor : scoreAgainst;
          const sa = isOurs ? scoreAgainst : scoreFor;
          const result = sf > sa ? "승" : sf < sa ? "패" : "무";
          await supabase.from("results").update({ score_for: sf, score_against: sa, result }).eq("match_id", matchId).eq("team_id", team.id);
        }
      }
      invalidateAll();
      toast({ title: "스코어가 수정되었습니다! ✅" });
      // the first time a score is saved, members get the result (later corrections stay quiet)
      notifyMatch("match_result", matchId)
        .then(r => r.sent && toast({ title: `회원 ${r.sent}명에게 결과 알림을 보냈어요` }))
        .catch(() => {});
      } catch (err: any) {
      toast({ title: "오류", description: err.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleDeleteGoal = async (goalId: number) => {
    setSaving(true);
    try {
      const { error } = await supabase.from("goal_events").delete().eq("id", goalId);
      if (error) throw error;
      invalidateAll();
      toast({ title: "골 이벤트가 삭제되었습니다" });
    } catch (err: any) {
      toast({ title: "오류", description: err.message, variant: "destructive" });
    } finally { setSaving(false); setDeleteTarget(null); }
  };

  const handleEditGoal = (g: typeof matchGoals[0]) => {
    setEditingGoalId(g.id);
    setEditDraft({
      quarter: g.quarter,
      kind: g.is_own_goal && !g.goal_player_id ? "oppOg" : g.is_own_goal ? "ourOg" : "goal",
      scorer: g.goal_player_id ? String(g.goal_player_id) : "",
      assist: g.assist_player_id ? String(g.assist_player_id) : "",
      ts: g.video_timestamp || "",
      goalType: g.goal_type || "",
      assistType: g.assist_type || "",
      buildUp: g.build_up_process || "",
      teamId: g.team_id ?? null,
    });
  };

  /** goal_events row from the chip form */
  const goalRow = (d: GoalDraft) => ({
    team_id: (isCustomMatch && d.teamId) || ourTeam?.id || matchTeams[0]?.id,
    quarter: d.quarter,
    goal_player_id: d.kind === "oppOg" ? null : d.scorer ? Number(d.scorer) : null,
    assist_player_id: d.kind === "goal" && d.assist ? Number(d.assist) : null,
    is_own_goal: d.kind !== "goal",
    video_timestamp: d.ts || null,
    goal_type: d.kind === "oppOg" ? d.goalType || "상대 자책골" : d.kind === "goal" ? d.goalType || null : null,
    assist_type: d.kind === "goal" && d.assist ? d.assistType || null : null,
    build_up_process: d.buildUp || null,
  });

  const handleSaveGoalEdit = async () => {
    if (!editingGoalId) return;
    setSaving(true);
    try {
      await ensureInRoster([editDraft.kind === "oppOg" ? null : editDraft.scorer, editDraft.kind === "goal" ? editDraft.assist : null], isCustomMatch ? editDraft.teamId : null);
      const { error } = await supabase.from("goal_events").update(goalRow(editDraft)).eq("id", editingGoalId);
      if (error) throw error;
      invalidateAll();
      toast({ title: "골 이벤트가 수정되었습니다 ✅" });
      setEditingGoalId(null);
    } catch (err: any) {
      toast({ title: "오류", description: err.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleAddGoalRecord = async () => {
    if (!matchId) return;
    setSaving(true);
    try {
      await ensureInRoster([draft.kind === "oppOg" ? null : draft.scorer, draft.kind === "goal" ? draft.assist : null], isCustomMatch ? draft.teamId : null);
      const { error } = await supabase.from("goal_events").insert({ match_id: matchId, ...goalRow(draft) });
      if (error) throw error;
      // Stats read goal_events only for matches flagged as detail-logged.
      if (!selectedMatch?.has_detail_log) {
        await supabase.from("matches").update({ has_detail_log: true }).eq("id", matchId);
      }
      invalidateAll();
      toast({ title: `${draft.quarter}Q 골 기록 추가 ✅` });
      // keep quarter + team for fast consecutive entry
      setDraft(d => emptyDraft(d.quarter, d.teamId));
      if (ytId) { setShowAddGoal(false); ytRef.current?.play(); }
    } catch (err: any) {
      toast({ title: "오류", description: err.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleAddPlayerToRoster = async (pid: number, teamId?: number) => {
    if (!matchId) return;
    const targetTeamId = teamId || ourTeam?.id;
    if (!targetTeamId) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("rosters").insert({ match_id: matchId, team_id: targetTeamId, player_id: pid });
      if (error) throw error;
      invalidateAll();
      toast({ title: `${getPlayerName(players, pid)} 추가됨` });
    } catch (err: any) {
      toast({ title: "오류", description: err.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleRemoveFromRoster = async (rosterId: number) => {
    setSaving(true);
    const target = rosters.find(r => r.id === rosterId);
    // Instant UI removal (local state) + cache optimistic update
    setRemovedRosterIds(prev => new Set(prev).add(rosterId));
    const prevRosters = queryClient.getQueryData<any[]>(["rosters"]);
    if (prevRosters) {
      queryClient.setQueryData(["rosters"], prevRosters.filter(r => r.id !== rosterId));
    }
    try {
      const { data, error } = await supabase.from("rosters").delete().eq("id", rosterId).select("id");
      if (error) throw error;
      if (!data || data.length === 0) throw new Error("삭제 권한이 없거나 이미 삭제된 선수입니다.");

      // Also strip the player from every quarter lineup so it doesn't reappear
      if (target && matchId) {
        const { data: qs } = await (supabase as any).from("match_quarters").select("id, lineup").eq("match_id", matchId);
        const strip = (unit: any) => {
          if (!unit || typeof unit !== "object") return unit;
          const next: any = { ...unit };
          Object.keys(next).forEach(k => {
            if (Array.isArray(next[k])) next[k] = next[k].filter((id: any) => Number(id) !== target.player_id);
            else if (k === "_slot" && next[k] && typeof next[k] === "object") {
              const slot = { ...next[k] };
              delete slot[String(target.player_id)];
              next[k] = slot;
            }
          });
          return next;
        };
        for (const q of qs ?? []) {
          const lineup: any = q.lineup;
          if (!lineup || typeof lineup !== "object") continue;
          const updated = lineup.teamA || lineup.teamB
            ? { ...lineup, ...(lineup.teamA ? { teamA: strip(lineup.teamA) } : {}), ...(lineup.teamB ? { teamB: strip(lineup.teamB) } : {}) }
            : strip(lineup);
          await (supabase as any).from("match_quarters").update({ lineup: updated }).eq("id", q.id);
        }
      }

      invalidateAll();
      queryClient.invalidateQueries({ queryKey: ["all_match_quarters"] });
      queryClient.invalidateQueries({ queryKey: ["match_quarters"] });
      toast({ title: "선수가 명단에서 제거되었습니다" });
    } catch (err: any) {
      // Rollback optimistic removal on failure
      if (prevRosters) queryClient.setQueryData(["rosters"], prevRosters);
      setRemovedRosterIds(prev => {
        const next = new Set(prev);
        next.delete(rosterId);
        return next;
      });
      toast({ title: "제거 실패", description: err.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  /** drop all MOM votes for this match → the Data MOM becomes the official MOM again */
  const handleResetMOM = async () => {
    if (!matchId) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("mom_votes").delete().eq("match_id", matchId);
      if (error) throw error;
      invalidateAll();
      setManualMOM("");
      toast({ title: "MOM 투표를 비웠어요 — Data MOM이 공식 MOM이 됩니다" });
    } catch (err: any) {
      toast({ title: "오류", description: err.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleSetManualMOM = async () => {
    if (!matchId || !manualMOM) return;
    setSaving(true);
    try {
      await supabase.from("mom_votes").delete().eq("match_id", matchId);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("로그인이 필요합니다");
      const { error } = await supabase.from("mom_votes").insert({
        match_id: matchId, voted_player_id: Number(manualMOM), voter_id: user.id,
      });
      if (error) throw error;
      invalidateAll();
      toast({ title: `MOM이 ${getPlayerName(players, Number(manualMOM))}(으)로 지정되었습니다 ⭐` });
      } catch (err: any) {
      toast({ title: "오류", description: err.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleDeleteMatch = async (mid: number) => {
    setSaving(true);
    try {
      await supabase.from("mom_votes").delete().eq("match_id", mid);
      // worst_votes.match_id has no ON DELETE CASCADE — the match delete fails without this.
      await supabase.from("worst_votes").delete().eq("match_id", mid);
      await supabase.from("goal_events").delete().eq("match_id", mid);
      await supabase.from("rosters").delete().eq("match_id", mid);
      await supabase.from("results").delete().eq("match_id", mid);
      await supabase.from("teams").delete().eq("match_id", mid);
      await supabase.from("match_attendance").delete().eq("match_id", mid);
      const { error } = await supabase.from("matches").delete().eq("id", mid);
      if (error) throw error;
      invalidateAll();
      toast({ title: "경기가 삭제되었습니다" });
      setSelectedMatchId("");
      onDeleted?.();
    } catch (err: any) {
      toast({ title: "오류", description: err.message, variant: "destructive" });
    } finally { setSaving(false); setDeleteTarget(null); }
  };


  return (
    <div className="space-y-4 mt-4">
      {!fixedMatchId && (
      <Select value={selectedMatchId} onValueChange={handleSelectMatch}>
        <SelectTrigger className="bg-card border-border">
          <SelectValue placeholder="수정할 경기 선택" />
        </SelectTrigger>
        <SelectContent>
          {sortedMatches.map(m => {
            const venue = venues.find(v => v.id === m.venue_id);
            const mt = teams.filter(t => t.match_id === m.id);
            const opp = mt.find(t => !t.is_ours);
            return (
              <SelectItem key={m.id} value={String(m.id)}>
                {m.date} - {opp?.name || "자체전"} ({venue?.name ?? "미정"})
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
      )}

      {matchId && (
        <>
          <AdminStep step={1} title="경기 정보" done={!!selectedMatch?.venue_id && (isCustomMatch || !!matchTeams.find(t => !t.is_ours))}
            summary={`${selectedMatch?.date ?? ""} · ${isCustomMatch ? "자체전" : (matchTeams.find(t => !t.is_ours)?.name ?? "상대 미정")} · ${venues.find(v => v.id === selectedMatch?.venue_id)?.name ?? "구장 미정"}`}>
          {/* date + opponent */}
          <Panel title="날짜 · 상대팀">
            <div className="grid grid-cols-2 gap-2">
              <Input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} className="h-11 bg-background/60 text-[14px]" aria-label="날짜" />
              {!isCustomMatch && (
                <Input value={editOpponent} onChange={e => setEditOpponent(e.target.value)} placeholder="상대팀 이름" className="h-11 bg-background/60 text-[14px]" aria-label="상대팀" />
              )}
            </div>
            {(editDate !== (selectedMatch?.date ?? "") || (!isCustomMatch && editOpponent.trim() !== (matchTeams.find(t => !t.is_ours)?.name ?? ""))) && (
              <button onClick={handleSaveBasic} disabled={saving} className="mt-2 flex h-10 w-full items-center justify-center gap-1 rounded-xl gradient-pink text-[13px] font-black text-primary-foreground disabled:opacity-50">
                <Save size={13} /> 변경사항 저장
              </button>
            )}
          </Panel>

          {/* venue: tap to save */}
          <Panel title="구장">
            {(() => {
              const cur = venues.find(v => String(v.id) === editVenueId);
              const q = venueQuery.trim();
              const list = (q ? venues.filter(v => v.name.includes(q)) : venues).filter(v => String(v.id) !== editVenueId).sort((a, b) => b.id - a.id).slice(0, q ? 12 : 6);
              return (
                <>
                  {cur && (
                    <div className="mb-2 flex items-center justify-between rounded-xl bg-primary/10 px-3 py-2.5">
                      <span className="text-[14px] font-bold text-primary">{cur.name}{editSubVenue ? ` · ${editSubVenue}` : ""}</span>
                      <span className="text-[11px] text-muted-foreground">아래에서 바꾸기</span>
                    </div>
                  )}
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input value={venueQuery} onChange={e => setVenueQuery(e.target.value)} placeholder="구장 검색" className="h-10 bg-background/60 pl-9" />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {list.map(v => (
                      <Chip key={v.id} onClick={() => { setEditVenueId(String(v.id)); setEditSubVenue(""); setVenueQuery(""); saveVenue(v.id, null); }}>{v.name}</Chip>
                    ))}
                    {list.length === 0 && <span className="text-[11px] text-muted-foreground">검색 결과가 없어요 (새 구장은 경기 등록 화면에서 추가)</span>}
                  </div>
                  {cur?.name.includes("용산 더베이스") && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {["1구장", "2구장", "3구장", "4구장", "5구장", "6구장", "7구장"].map(sv => (
                        <Chip key={sv} active={editSubVenue === sv} onClick={() => { const v = editSubVenue === sv ? "" : sv; setEditSubVenue(v); saveVenue(cur.id, v || null); }}>{sv}</Chip>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}
          </Panel>
          {/* Opponent Age Category */}
          {(() => {
            const oppTeam = matchTeams.find(t => !t.is_ours);
            if (!oppTeam) return null;
            return (
              <Panel title="상대팀 연령대">
                <div className="flex flex-wrap gap-1.5">
                  {AGE_CATEGORIES.map(a => (
                    <Chip key={a} active={oppTeam.age_category === a} onClick={async () => {
                      const v = a;
                    await supabase.from("teams").update({ age_category: v, original_age_desc: v }).eq("id", oppTeam.id);
                    invalidateAll();
                    toast({ title: "연령대가 수정되었습니다 ✅" });
                    }}>{a}</Chip>
                  ))}
                </div>
              </Panel>
            );
          })()}

          {/* Match Format */}
          <Panel title="경기 포맷">
            <div className="space-y-1.5">
              {(["futsal", "soccer"] as const).map(sp => (
                <div key={sp} className="flex flex-wrap items-center gap-1.5">
                  <span className="w-8 text-[11px] font-bold text-muted-foreground">{sp === "futsal" ? "풋살" : "축구"}</span>
                  {MATCH_FORMATS.filter(f => f.sport === sp).map(f => (
                    <Chip key={f.code} active={editFormat === f.code} onClick={async () => {
                      const v = f.code;
                setEditFormat(v);
                try {
                  await supabase.from("matches").update({ match_format: v, match_type: `${v.replace(/\D/g, "")}:${v.replace(/\D/g, "")} ${MATCH_FORMATS.find(x => x.code === v)?.sport === "soccer" ? "축구" : "풋살"}` } as any).eq("id", matchId!);
                  invalidateAll();
                  toast({ title: "경기 포맷이 변경되었습니다 ✅" });
                } catch (err: any) { toast({ title: "오류", description: err.message, variant: "destructive" }); }
                    }}>{f.code.replace(/\D/g, "")}:{f.code.replace(/\D/g, "")}</Chip>
                  ))}
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">포맷에 따라 3단계 피치의 자리(세부 포지션)가 달라집니다.</p>
          </Panel>

          {/* YouTube link */}
          <Panel title="경기 영상">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Link2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input value={editYoutubeLink} onChange={e => setEditYoutubeLink(e.target.value)} placeholder="유튜브 링크 붙여넣기" className="h-10 bg-background/60 pl-9 text-[13px]" />
              </div>
              {editYoutubeLink !== (selectedMatch?.youtube_link ?? "") && (
                <button onClick={saveYoutube} disabled={saving || (!!editYoutubeLink && !extractYoutubeId(editYoutubeLink))} className="h-10 shrink-0 rounded-xl gradient-pink px-4 text-[13px] font-black text-primary-foreground disabled:opacity-40">저장</button>
              )}
            </div>
            {editYoutubeLink && !extractYoutubeId(editYoutubeLink) && <p className="mt-1.5 text-[11px] text-destructive">유튜브 링크 형식이 아니에요</p>}
            {extractYoutubeId(editYoutubeLink) && (
              <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-background/40 p-2">
                <img src={`https://i.ytimg.com/vi/${extractYoutubeId(editYoutubeLink)}/mqdefault.jpg`} alt="" className="h-12 w-20 rounded-lg bg-black/40 object-cover" loading="lazy" onError={e => { e.currentTarget.style.visibility = "hidden"; }} />
                <span className="text-[11px] text-muted-foreground">4단계에서 영상을 보면서 골 장면을 바로 기록할 수 있어요</span>
              </div>
            )}
          </Panel>

          </AdminStep>

          <AdminStep step={2} title="출전 명단" done={matchRoster.length > 0} defaultOpen={matchRoster.length === 0}
            summary={matchRoster.length ? `${matchRoster.length}명 · ${rosterPlayers.slice(0, 4).map(p => p.name).join(", ")}${rosterPlayers.length > 4 ? " 외" : ""}` : "출전 선수를 등록하세요"}>
          {/* Roster with add/remove */}
          <div className="rounded-2xl bg-secondary p-3.5 ring-1 ring-border">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[12px] font-bold text-muted-foreground">출전 선수 {matchRoster.length}명</h3>
              <Button size="sm" variant="outline" onClick={() => setShowAddRoster(!showAddRoster)} className="h-7 text-xs border-primary/30 text-primary">
                <UserPlus size={12} /> {showAddRoster ? "닫기" : "추가/제거"}
              </Button>
            </div>
            {isCustomMatch && teamA && teamB ? (
              /* 자체전: show roster grouped by team */
              <div className="space-y-3">
                {[teamA, teamB].map((team, tIdx) => {
                  const teamRoster = matchRoster.filter(r => r.team_id === team.id);
                  const label = tIdx === 0 ? "🅰️" : "🅱️";
                  const borderColor = tIdx === 0 ? "border-blue-500/40" : "border-orange-500/40";
                  const bgColor = tIdx === 0 ? "bg-blue-500/10" : "bg-orange-500/10";
                  return (
                    <div key={team.id} className={`rounded-md border ${borderColor} ${bgColor} p-2`}>
                      <span className="text-[10px] font-bold text-muted-foreground mb-1 block">{label} {team.name} ({teamRoster.length}명)</span>
                      <div className="flex flex-wrap gap-1.5">
                        {teamRoster.map(r => (
                          <span key={r.id} className="inline-flex items-center rounded-xl bg-background/60 py-1 pl-3 pr-1 text-[13px] font-semibold text-foreground">
                            {getPlayerName(players, r.player_id)}
                            <button type="button" onClick={() => setDeleteTarget({ type: "roster", id: r.id })} disabled={saving} className="-my-1 ml-0.5 inline-flex items-center justify-center rounded-full p-1.5 text-destructive hover:bg-destructive/15 active:scale-90 disabled:opacity-40" aria-label="명단에서 제거"><X size={12} /></button>
                          </span>
                        ))}
                        {teamRoster.length === 0 && <span className="text-[10px] text-muted-foreground">없음</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* 일반 경기 */
              <div className="flex flex-wrap gap-1.5">
                {matchRoster.map(r => (
                  <span key={r.id} className="group relative inline-flex items-center rounded-xl bg-secondary/70 py-1 pl-3 pr-1 text-[13px] font-semibold text-foreground">
                    {getPlayerName(players, r.player_id)}
                    <button type="button" onClick={() => setDeleteTarget({ type: "roster", id: r.id })} disabled={saving} className="-my-1 ml-0.5 inline-flex items-center justify-center rounded-full p-1.5 text-destructive hover:bg-destructive/15 active:scale-90 disabled:opacity-40" aria-label="명단에서 제거"><X size={12} /></button>
                  </span>
                ))}
              </div>
            )}
            {showAddRoster && nonRosterPlayers.length > 0 && (
              <div className="mt-3 border-t border-border pt-3">
                {isCustomMatch && teamA && teamB ? (
                  <>
                    <p className="text-[10px] text-muted-foreground mb-2">팀을 선택한 후 선수를 클릭하여 추가:</p>
                    <div className="flex gap-2 mb-2">
                      <Button size="sm" variant={addToTeamId === teamA.id ? "default" : "outline"} onClick={() => setAddToTeamId(teamA.id)}
                        className={`h-6 text-[10px] ${addToTeamId === teamA.id ? "bg-blue-500 text-white" : "border-blue-500/40 text-blue-500"}`}>
                        🅰️ {teamA.name}
                      </Button>
                      <Button size="sm" variant={addToTeamId === teamB.id ? "default" : "outline"} onClick={() => setAddToTeamId(teamB.id)}
                        className={`h-6 text-[10px] ${addToTeamId === teamB.id ? "bg-orange-500 text-white" : "border-orange-500/40 text-orange-500"}`}>
                        🅱️ {teamB.name}
                      </Button>
                    </div>
                    {!addToTeamId && <p className="text-[10px] text-destructive">⬆️ 먼저 팀을 선택하세요</p>}
                    <div className="flex flex-wrap gap-1.5">
                      {nonRosterPlayers.map(p => (
                        <button key={p.id} onClick={() => addToTeamId && handleAddPlayerToRoster(p.id, addToTeamId)} disabled={saving || !addToTeamId}
                          className={`min-h-9 rounded-xl border border-dashed px-3 py-1.5 text-[13px] font-semibold transition ${
                            addToTeamId ? "border-primary/30 text-primary hover:bg-primary/10" : "border-muted text-muted-foreground cursor-not-allowed"
                          }`}>
                          + {p.name}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-[10px] text-muted-foreground mb-2">클릭하여 추가:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {nonRosterPlayers.map(p => (
                        <button key={p.id} onClick={() => handleAddPlayerToRoster(p.id)} disabled={saving}
                          className="min-h-9 rounded-xl border border-dashed border-primary/40 px-3 py-1.5 text-[13px] font-semibold text-primary hover:bg-primary/10 active:scale-95 transition">
                          + {p.name}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          </AdminStep>

          <AdminStep step={3} title="쿼터 · 라인업 · 세부 포지션" done={(matchQuartersQ.data?.length ?? 0) > 0}
            summary={(matchQuartersQ.data?.length ?? 0) > 0 ? `${matchQuartersQ.data!.length}쿼터 기록됨 · 피치에서 자리 지정` : "쿼터별 득실과 자리(세부 포지션)를 한 번에"}>
            {isCustomMatch && teamA && teamB ? (
              <AdminLineupEditor
                matchId={matchId}
                formatCode={editFormat}
                players={players}
                teams={[
                  { key: "teamA", name: teamA.name || "A팀", kit: "sky", playerIds: matchRoster.filter(r => r.team_id === teamA.id).map(r => r.player_id) },
                  { key: "teamB", name: teamB.name || "B팀", kit: "orange", playerIds: matchRoster.filter(r => r.team_id === teamB.id).map(r => r.player_id) },
                ]}
              />
            ) : (
              <AdminLineupEditor
                matchId={matchId}
                formatCode={editFormat}
                players={players}
                teams={[{ key: "main", name: ourTeam?.name || "버니즈", kit: "pink", playerIds: [...rosterPlayerIds] }]}
              />
            )}
          </AdminStep>

          <AdminStep step={4} title="골 기록" done={matchGoals.length > 0} defaultOpen={matchRoster.length > 0}
            summary={matchGoals.length ? `${matchGoals.length}골 · ${[...new Set(matchGoals.filter(g => !g.is_own_goal && g.goal_player_id).map(g => getPlayerName(players, g.goal_player_id!)))].slice(0, 3).join(", ")}` : "득점·도움 기록"}>
          {/* Goal Events */}
          <div>
            {ytId && (
              <div className="mb-3 space-y-2">
                <YouTubePlayer ref={ytRef} videoId={ytId} />
                <button onClick={captureMoment} className="flex h-12 w-full flex-col items-center justify-center rounded-2xl gradient-pink text-primary-foreground shadow-lg shadow-primary/25 active:scale-[0.98]">
                  <span className="text-[14px] font-black">⏱ 지금 장면 골 기록</span>
                  <span className="text-[10px] font-semibold opacity-85">영상 일시정지 + 시간 자동 입력</span>
                </button>
                {draft.ts && showAddGoal && <p className="text-center text-[11px] text-muted-foreground">영상 {draft.ts} 시점 · 쿼터는 직전 기록 기준으로 추정했어요</p>}
              </div>
            )}
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-[11px] leading-snug text-muted-foreground">{isCustomMatch ? "양 팀 득점을 기록합니다." : "우리 팀 득점만 기록해요. 실점은 3단계 쿼터 스코어로."}</span>
              <button onClick={() => setShowAddGoal(!showAddGoal)} className={`flex h-9 shrink-0 items-center gap-1 rounded-full px-3.5 text-[12px] font-black active:scale-95 ${showAddGoal ? "bg-secondary text-foreground" : "gradient-pink text-primary-foreground shadow-lg shadow-primary/20"}`}>
                {showAddGoal ? <><X size={13} /> 닫기</> : <><Plus size={13} /> 골 추가</>}
              </button>
            </div>

            {showAddGoal && (
              <div className="mb-3">
                <GoalForm
                  draft={draft}
                  onChange={setDraft}
                  quarters={quarterOptions}
                  players={rosterPlayers.map(p => ({ id: p.id, name: p.name }))}
                  onPitchByQuarter={onPitchByQuarter}
                  others={nonRosterPlayers.map(p => ({ id: p.id, name: p.name }))}
                  teams={isCustomMatch && teamA && teamB ? [teamA, teamB].map(t => ({ id: t.id, name: t.name })) : undefined}
                  teamOfPlayer={pid => matchRoster.find(r => r.player_id === pid)?.team_id}
                  submitLabel={`${draft.quarter}Q 골 기록 추가`}
                  onSubmit={handleAddGoalRecord}
                  saving={saving}
                />
              </div>
            )}

            {quarterCheck.length > 0 && (
              <div className="mb-3 rounded-2xl bg-secondary p-3 ring-1 ring-border">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[12px] font-bold text-muted-foreground">쿼터별 골 기록 확인</span>
                  <span className="text-[10px] text-muted-foreground">기록 / 쿼터 득점</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quarterCheck.map(c => {
                    const ok = c.logged === c.score;
                    return (
                      <button
                        key={c.quarter}
                        onClick={() => { setDraft(d => ({ ...emptyDraft(c.quarter, d.teamId) })); setShowAddGoal(true); }}
                        className={`rounded-xl px-2.5 py-1.5 text-left ring-1 transition-colors ${ok ? "bg-emerald-500/10 ring-emerald-500/30" : "bg-amber-400/10 ring-amber-400/50"}`}
                      >
                        <div className="text-[10px] font-bold text-muted-foreground">{c.quarter}Q</div>
                        <div className={`font-num text-[13px] font-black ${ok ? "text-emerald-400" : "text-amber-300"}`}>{c.logged}/{c.score}{ok ? " ✓" : ""}</div>
                      </button>
                    );
                  })}
                </div>
                {quarterCheck.some(c => c.logged !== c.score) && (
                  <p className="mt-2 text-[11px] text-amber-300">
                    {quarterCheck.filter(c => c.logged < c.score).map(c => `${c.quarter}Q ${c.score - c.logged}골 미기록`).concat(quarterCheck.filter(c => c.logged > c.score).map(c => `${c.quarter}Q ${c.logged - c.score}골 초과`)).join(" · ")} — 쿼터를 누르면 그 쿼터로 골 추가
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              {matchGoals.map(g => (
                <div key={g.id}>
                  {editingGoalId === g.id ? (
                    <GoalForm
                      draft={editDraft}
                      onChange={setEditDraft}
                      quarters={Array.from({ length: Math.max(quarterOptions.length, g.quarter) }, (_, i) => i + 1)}
                      players={rosterPlayers.map(p => ({ id: p.id, name: p.name }))}
                      onPitchByQuarter={onPitchByQuarter}
                      others={nonRosterPlayers.map(p => ({ id: p.id, name: p.name }))}
                      teams={isCustomMatch && teamA && teamB ? [teamA, teamB].map(t => ({ id: t.id, name: t.name })) : undefined}
                      teamOfPlayer={pid => matchRoster.find(r => r.player_id === pid)?.team_id}
                      submitLabel="수정 저장"
                      onSubmit={handleSaveGoalEdit}
                      onCancel={() => setEditingGoalId(null)}
                      saving={saving}
                    />
                  ) : (
                    <div className="flex items-center justify-between gap-2 rounded-2xl bg-secondary/40 py-1.5 pl-3 pr-1 ring-1 ring-border">
                      <div className="flex min-w-0 flex-wrap items-center gap-2 text-[13px]">
                        <span className="rounded-md bg-primary/15 px-1.5 py-0.5 font-num text-[11px] font-black text-primary">{g.quarter}Q</span>
                        {g.video_timestamp && parseTimestamp(g.video_timestamp) != null && (
                          <button
                            onClick={() => ytRef.current?.seek(parseTimestamp(g.video_timestamp)!)}
                            disabled={!ytId}
                            className="rounded bg-primary/15 px-1.5 py-px font-mono text-[10px] font-bold text-primary disabled:opacity-60"
                          >
                            ▶ {formatSeconds(parseTimestamp(g.video_timestamp)!)}
                          </button>
                        )}
                        {g.is_own_goal && !g.goal_player_id ? (
                          <span className="font-semibold text-emerald-400">🎁 상대 자책골</span>
                        ) : g.is_own_goal ? (
                          <span className="text-destructive">😵 자책골 · {getPlayerName(players, g.goal_player_id!)}</span>
                        ) : (
                          <>
                            <span className="text-foreground">⚽ {g.goal_player_id ? getPlayerName(players, g.goal_player_id) : (g.video_timestamp?.startsWith("용병:") ? g.video_timestamp.replace("용병: ", "🎽 ") : "?")}</span>
                            {g.assist_player_id && <span className="text-muted-foreground">← {getPlayerName(players, g.assist_player_id)}</span>}
                            {g.goal_type && <span className="text-[10px] text-primary/70">({g.goal_type})</span>}
                          </>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button onClick={() => handleEditGoal(g)} className="flex h-9 w-9 items-center justify-center rounded-full text-primary hover:bg-primary/10" aria-label="수정"><Edit size={15} /></button>
                        <button onClick={() => setDeleteTarget({ type: "goal", id: g.id })} className="flex h-9 w-9 items-center justify-center rounded-full text-destructive hover:bg-destructive/10" aria-label="삭제"><Trash2 size={15} /></button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {matchGoals.length === 0 && <p className="rounded-2xl bg-secondary py-6 text-center text-xs text-muted-foreground">아직 기록된 골이 없어요</p>}
            </div>
          </div>

          </AdminStep>

          <AdminStep step={5} title="최종 스코어" done={!!ourResult && ((ourResult.score_for ?? 0) + (ourResult.score_against ?? 0) > 0 || ourResult.result !== "무")}
            summary={ourResult ? `${ourResult.score_for ?? "-"} : ${ourResult.score_against ?? "-"} (${ourResult.result})` : "결과 미입력"}>
          {(() => {
            const rA = teamA ? matchResults.find(r => r.team_id === teamA.id) : null;
            const rB = teamB ? matchResults.find(r => r.team_id === teamB.id) : null;
            const stored = isCustomMatch ? [rA?.score_for ?? 0, rB?.score_for ?? 0] : [ourResult?.score_for ?? 0, ourResult?.score_against ?? 0];
            const changed = stored[0] !== scoreFor || stored[1] !== scoreAgainst;
            const res = scoreFor > scoreAgainst ? "승" : scoreFor < scoreAgainst ? "패" : "무";
            const tone = res === "승" ? "bg-[hsl(var(--win))]" : res === "패" ? "bg-[hsl(var(--loss))]" : "bg-[hsl(var(--draw))]";
            return (
              <Panel title={isCustomMatch ? "자체전 스코어" : "경기 결과"}>
                <div className="flex items-start gap-1">
                  <ScoreStepper label={isCustomMatch ? teamA?.name || "팀 A" : ourTeam?.name || "우리팀"} value={scoreFor} onChange={setScoreFor} />
                  <div className="flex flex-col items-center pt-6">
                    <span className={`rounded-md px-2 py-0.5 text-[11px] font-black text-white ${tone}`}>{isCustomMatch ? (res === "무" ? "무" : res === "승" ? "A승" : "B승") : res}</span>
                  </div>
                  <ScoreStepper label={isCustomMatch ? teamB?.name || "팀 B" : matchTeams.find(t => !t.is_ours)?.name || "상대팀"} value={scoreAgainst} onChange={setScoreAgainst} />
                </div>
                <div className="mt-3 flex gap-2">
                  <button onClick={fillScoreFromQuarters} className="flex h-10 items-center gap-1 rounded-xl bg-secondary px-3 text-[12px] font-bold active:scale-95">
                    <Sigma size={13} /> 쿼터 합계로
                  </button>
                  <button onClick={handleSaveScore} disabled={saving || !changed} className={`h-10 flex-1 rounded-xl text-[13px] font-black transition-all ${changed ? "gradient-pink text-primary-foreground shadow-lg shadow-primary/20" : "bg-secondary/50 text-muted-foreground"}`}>
                    {saving ? "저장 중..." : changed ? `${scoreFor} : ${scoreAgainst} 저장` : "저장됨"}
                  </button>
                </div>
              </Panel>
            );
          })()}
          </AdminStep>

          <AdminStep step={6} title="MOM 지정" optional
            summary={currentMom ? `현재 ${getPlayerName(players, currentMom.playerIds[0])} · ${currentMom.source === "vote" ? "투표·지정" : "Data MOM"}` : "투표 대신 MOM을 직접 지정"}>
            {currentMom && currentMom.playerIds.length > 0 && (
              <Panel title="현재 공식 MOM">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-[15px] font-black">⭐ {currentMom.playerIds.map(id => getPlayerName(players, id)).join(" · ")}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {currentMom.source === "vote" ? `MOM 투표 ${matchVotes.length}표 기준 (관리자 지정 포함)` : "투표가 없어 Data MOM(경기 최고 평점)이 공식 MOM"}
                      {dataMomId != null && currentMom.source === "vote" && dataMomId !== currentMom.playerIds[0] ? ` · Data MOM은 ${getPlayerName(players, dataMomId)}` : ""}
                    </div>
                  </div>
                  {currentMom.source === "vote" && (
                    <button onClick={handleResetMOM} disabled={saving} className="shrink-0 rounded-full bg-secondary px-3 py-1.5 text-[11px] font-bold disabled:opacity-40">Data MOM으로</button>
                  )}
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">공식 MOM은 발롱도르·이달의 선수 점수에 바로 반영돼요.</p>
              </Panel>
            )}
            <Panel title="MOM으로 지정할 선수">
              <div className="flex flex-wrap gap-1.5">
                {rosterPlayers.map(p => (
                  <Chip key={p.id} active={manualMOM === String(p.id)} onClick={() => setManualMOM(manualMOM === String(p.id) ? "" : String(p.id))}>{p.name}</Chip>
                ))}
              </div>
              <button onClick={handleSetManualMOM} disabled={saving || !manualMOM} className="mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl gradient-pink text-[14px] font-black text-primary-foreground disabled:opacity-40">
                <Star size={14} /> {manualMOM ? `${getPlayerName(players, Number(manualMOM))} MOM 확정` : "선수를 고르세요"}
              </button>
              <p className="mt-1.5 text-[11px] text-muted-foreground">기존 MOM 투표는 지워지고 이 선수가 공식 MOM이 됩니다. 발롱도르·이달의 선수도 다시 계산돼요.</p>
            </Panel>
          </AdminStep>

          {/* Delete Match */}
          <Button variant="destructive" onClick={() => setDeleteTarget({ type: "match", id: matchId })} className="w-full">
            <Trash2 size={14} /> 경기 전체 삭제
          </Button>
        </>
      )}

      {/* Confirm Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center gap-2"><AlertTriangle className="text-destructive" size={18} /> 삭제 확인</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {deleteTarget?.type === "match" ? "이 경기의 모든 데이터가 삭제됩니다. 되돌릴 수 없습니다."
                : deleteTarget?.type === "roster" ? "이 선수를 명단에서 제거하시겠습니까?"
                : "이 골 이벤트를 삭제하시겠습니까?"}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)} className="border-border">취소</Button>
            <Button variant="destructive" disabled={saving} onClick={() => {
              const target = deleteTarget;
              if (!target) return;
              // Close the dialog first, then run the action after the close animation.
              // Removing the chip (dialog trigger) while the dialog is still closing
              // leaves the page locked (pointer-events: none) → "frozen" screen.
              setDeleteTarget(null);
              setTimeout(() => {
                unlockBody();
                if (target.type === "match") handleDeleteMatch(target.id);
                else if (target.type === "goal") handleDeleteGoal(target.id);
                else if (target.type === "roster") handleRemoveFromRoster(target.id);
              }, 250);
            }}>
              {saving ? "삭제 중..." : "삭제"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminMatchEdit;
