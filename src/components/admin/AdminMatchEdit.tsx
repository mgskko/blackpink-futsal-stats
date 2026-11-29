import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAllFutsalData, getPlayerName, useMatchQuarters } from "@/hooks/useFutsalData";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/hooks/use-toast";
import { Trash2, Edit, Plus, Save, AlertTriangle, UserPlus, Star, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import CreatableSelect from "@/components/ui/creatable-select";
import { MATCH_FORMATS, DEFAULT_FORMAT } from "@/lib/positions";
import AdminQuarterEditor from "@/components/admin/AdminQuarterEditor";
import AdminCustomQuarterEditor from "@/components/admin/AdminCustomQuarterEditor";
import AdminPositionPanel from "@/components/admin/AdminPositionPanel";
import AdminStep, { Chip } from "@/components/admin/AdminStep";
import YouTubePlayer, { type YouTubeHandle } from "@/components/media/YouTubePlayer";
import { extractYoutubeId, formatSeconds, parseTimestamp } from "@/lib/youtube";

const AGE_CATEGORIES = [
  "20대 초반", "20대 중반", "20대 후반",
  "2030 혼합", "30대 초반", "30대 중반", "30대 후반",
  "3040 혼합", "30대초중반", "30대중~40대",
  "정보없음",
];

const GOAL_TYPE_OPTIONS = ["주워먹기", "중거리골", "발리골", "헤딩골", "칩슛", "드리블골", "터닝골", "아크로바틱", "파포스트골", "엉덩이골", "가슴골", "프리킥골", "페널티킥", "코너킥직접골"];
const ASSIST_TYPE_OPTIONS = ["킬패스", "컷백패스", "크로스", "스루패스", "숏패스", "롱패스", "코너킥", "프리킥", "헤더패스", "드리블돌파", "GK어시"];
const BUILD_UP_OPTIONS = ["압박 탈취", "역습", "빌드업", "세트피스", "개인기", "키퍼 실수", "혼전", "세컨볼", "패스연계", "롱볼"];

interface AdminMatchEditProps {
  /** Open one match directly (per-match admin screen) instead of showing the picker. */
  fixedMatchId?: number;
  onDeleted?: () => void;
}

const AdminMatchEdit = ({ fixedMatchId, onDeleted }: AdminMatchEditProps = {}) => {
  const { matches, venues, teams, results, players, rosters, goalEvents } = useAllFutsalData();
  const queryClient = useQueryClient();
  const [selectedMatchId, setSelectedMatchId] = useState("");
  const [editingScore, setEditingScore] = useState(false);
  const [scoreFor, setScoreFor] = useState(0);
  const [scoreAgainst, setScoreAgainst] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<{ type: "match" | "goal" | "roster"; id: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [editFormat, setEditFormat] = useState<string>(DEFAULT_FORMAT);

  // Goal editing states
  const [editingGoalId, setEditingGoalId] = useState<number | null>(null);
  const [editGoalQuarter, setEditGoalQuarter] = useState(1);
  const [editGoalIsOwnGoal, setEditGoalIsOwnGoal] = useState(false);
  const [editGoalPlayerId, setEditGoalPlayerId] = useState("");
  const [editGoalAssistId, setEditGoalAssistId] = useState("");
  const [editGoalTimestamp, setEditGoalTimestamp] = useState("");
  const [editGoalType, setEditGoalType] = useState("");
  const [editAssistType, setEditAssistType] = useState("");
  const [editBuildUp, setEditBuildUp] = useState("");

  // YouTube link editing
  const [editYoutubeLink, setEditYoutubeLink] = useState("");
  const [editingYoutube, setEditingYoutube] = useState(false);

  // Venue editing
  const [editVenueId, setEditVenueId] = useState("");
  const [editSubVenue, setEditSubVenue] = useState("");
  const [editingVenue, setEditingVenue] = useState(false);

  // Add goal record (replaces guest-only)
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [addQuarter, setAddQuarter] = useState(1);
  const [addIsOwnGoal, setAddIsOwnGoal] = useState(false);
  /** opponent's own goal: a goal for us with no scorer of ours */
  const [addOppOwnGoal, setAddOppOwnGoal] = useState(false);
  const [addGoalPlayerId, setAddGoalPlayerId] = useState("");
  const [addAssistPlayerId, setAddAssistPlayerId] = useState("");
  const [addTimestamp, setAddTimestamp] = useState("");
  const [addGoalType, setAddGoalType] = useState("");
  const [addAssistType, setAddAssistType] = useState("");
  const [addBuildUp, setAddBuildUp] = useState("");

  // Roster add
  const [showAddRoster, setShowAddRoster] = useState(false);
  const [addToTeamId, setAddToTeamId] = useState<number | null>(null);

  // Basic info
  const [editDate, setEditDate] = useState("");
  const [editOpponent, setEditOpponent] = useState("");
  const [addTeamId, setAddTeamId] = useState<number | null>(null);

  // Manual MOM
  const [showMOM, setShowMOM] = useState(false);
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
  const nonRosterPlayers = players.filter(p => p.is_active && !rosterPlayerIds.has(p.id));
  const allSelectablePlayers = [...rosterPlayers, ...nonRosterPlayers];

  // For custom matches: group roster by team
  const teamA = isCustomMatch ? matchTeams[0] : null;
  const teamB = isCustomMatch ? matchTeams[1] : null;

  const invalidateAll = () => {
    ["matches", "teams", "results", "rosters", "goal_events", "match_attendance", "mom_votes"].forEach(k =>
      queryClient.invalidateQueries({ queryKey: [k] })
    );
  };

  const handleSelectMatch = (v: string) => {
    setSelectedMatchId(v);
    setRemovedRosterIds(new Set());
    setEditingScore(false);
    setEditingGoalId(null);
    setShowAddGoal(false);
    setShowAddRoster(false);
    setShowMOM(false);
    setEditingYoutube(false);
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
    setEditVenueId(m?.venue_id ? String(m.venue_id) : "");
    setEditSubVenue((m as any)?.sub_venue || "");
    setEditFormat((m as any)?.match_format || DEFAULT_FORMAT);
    setEditingVenue(false);
  };

  // Per-match screen: select the given match once data has loaded.
  useEffect(() => {
    if (fixedMatchId && matches.length && selectedMatchId !== String(fixedMatchId)) handleSelectMatch(String(fixedMatchId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixedMatchId, matches.length, teams.length, results.length]);

  const quarterOptions = (() => {
    const used = Math.max(4, ...matchGoals.map(g => g.quarter));
    return Array.from({ length: Math.min(10, used + 1) }, (_, i) => i + 1);
  })();

  const matchQuartersQ = useMatchQuarters(matchId ?? 0);

  // ── video-synced logging ──
  const ytRef = useRef<YouTubeHandle>(null);
  const ytId = extractYoutubeId(selectedMatch?.youtube_link ?? null);
  /** Pause the video, stamp the current time and guess the quarter from earlier stamped goals. */
  const captureMoment = () => {
    const t = ytRef.current?.time() ?? 0;
    ytRef.current?.pause();
    setAddTimestamp(formatSeconds(t));
    const before = matchGoals
      .map(g => ({ q: g.quarter, s: parseTimestamp(g.video_timestamp) }))
      .filter((x): x is { q: number; s: number } => x.s != null && x.s <= t)
      .sort((a, b) => b.s - a.s)[0];
    if (before) setAddQuarter(before.q);
    setAddIsOwnGoal(false);
    setAddOppOwnGoal(false);
    setAddGoalPlayerId("");
    setAddAssistPlayerId("");
    setShowAddGoal(true);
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
    setEditingScore(true);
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
      setEditingScore(false);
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
    setEditGoalQuarter(g.quarter);
    setEditGoalIsOwnGoal(g.is_own_goal);
    setEditGoalPlayerId(g.goal_player_id ? String(g.goal_player_id) : "");
    setEditGoalAssistId(g.assist_player_id ? String(g.assist_player_id) : "");
    setEditGoalTimestamp(g.video_timestamp || "");
    setEditGoalType(g.goal_type || "");
    setEditAssistType(g.assist_type || "");
    setEditBuildUp(g.build_up_process || "");
  };

  const handleSaveGoalEdit = async () => {
    if (!editingGoalId) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("goal_events").update({
        quarter: editGoalQuarter,
        is_own_goal: editGoalIsOwnGoal,
        goal_player_id: editGoalPlayerId ? Number(editGoalPlayerId) : null,
        assist_player_id: editGoalIsOwnGoal ? null : (editGoalAssistId && editGoalAssistId !== "none" ? Number(editGoalAssistId) : null),
        video_timestamp: editGoalTimestamp || null,
        goal_type: editGoalType || null,
        assist_type: editAssistType || null,
        build_up_process: editBuildUp || null,
      }).eq("id", editingGoalId);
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
      const { error } = await supabase.from("goal_events").insert({
        match_id: matchId,
        // intrasquad: the selected scoring team; otherwise our team
        team_id: (isCustomMatch && addTeamId) || ourTeam?.id || matchTeams[0]?.id,
        quarter: addQuarter,
        goal_player_id: addOppOwnGoal ? null : addGoalPlayerId ? Number(addGoalPlayerId) : null,
        assist_player_id: addIsOwnGoal || addOppOwnGoal ? null : (addAssistPlayerId && addAssistPlayerId !== "none" ? Number(addAssistPlayerId) : null),
        is_own_goal: addIsOwnGoal || addOppOwnGoal,
        video_timestamp: addTimestamp || null,
        goal_type: addOppOwnGoal ? (addGoalType || "상대 자책골") : addGoalType || null,
        assist_type: addAssistType || null,
        build_up_process: addBuildUp || null,
      });
      if (error) throw error;
      // Stats read goal_events only for matches flagged as detail-logged.
      if (!selectedMatch?.has_detail_log) {
        await supabase.from("matches").update({ has_detail_log: true }).eq("id", matchId);
      }
      invalidateAll();
      toast({ title: `${addQuarter}Q 골 기록 추가 ✅` });
      // keep the quarter selected for fast consecutive entry
      setAddIsOwnGoal(false); setAddOppOwnGoal(false); setAddGoalPlayerId(""); setAddAssistPlayerId(""); setAddTimestamp("");
      if (ytId) { setShowAddGoal(false); ytRef.current?.play(); }
      setAddTimestamp(""); setAddGoalType(""); setAddAssistType(""); setAddBuildUp("");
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
      setShowMOM(false);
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

  const GoalEditFields = ({ isOwnGoal, goalType, setGoalType, assistType, setAssistType, buildUp, setBuildUp }: {
    isOwnGoal: boolean; goalType: string; setGoalType: (v: string) => void;
    assistType: string; setAssistType: (v: string) => void; buildUp: string; setBuildUp: (v: string) => void;
  }) => (
    <>
      {!isOwnGoal && (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] text-muted-foreground">골 유형</label>
            <CreatableSelect value={goalType} onChange={setGoalType} options={GOAL_TYPE_OPTIONS} placeholder="골 유형" />
          </div>
          <div>
            <label className="text-[10px] text-muted-foreground">어시스트 유형</label>
            <CreatableSelect value={assistType} onChange={setAssistType} options={ASSIST_TYPE_OPTIONS} placeholder="어시 유형" />
          </div>
        </div>
      )}
      <div>
        <label className="text-[10px] text-muted-foreground">득점 과정</label>
        <CreatableSelect value={buildUp} onChange={setBuildUp} options={BUILD_UP_OPTIONS} placeholder="득점 과정" />
      </div>
    </>
  );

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
          {/* Basic info: date + opponent */}
          <div className="rounded-xl border border-white/[0.06] bg-black/10 p-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-muted-foreground">날짜</label>
                <Input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} className="h-9 text-xs bg-background border-border" />
              </div>
              {!isCustomMatch && (
                <div>
                  <label className="text-[10px] text-muted-foreground">상대팀</label>
                  <Input value={editOpponent} onChange={e => setEditOpponent(e.target.value)} placeholder="상대팀 이름" className="h-9 text-xs bg-background border-border" />
                </div>
              )}
            </div>
            <Button size="sm" onClick={handleSaveBasic} disabled={saving} className="mt-2 h-8 w-full text-xs gradient-pink text-primary-foreground"><Save size={12} /> 날짜·상대팀 저장</Button>
          </div>

          {/* Venue Edit */}
          <div className="rounded-xl border border-white/[0.06] bg-black/10 p-3">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-primary">구장</h3>
              {!editingVenue ? (
                <Button size="sm" variant="outline" onClick={() => setEditingVenue(true)} className="h-7 text-xs border-primary/30 text-primary"><Edit size={12} /> 수정</Button>
              ) : (
                <Button size="sm" onClick={async () => {
                  setSaving(true);
                  try {
                    await supabase.from("matches").update({
                      venue_id: editVenueId ? Number(editVenueId) : null,
                      sub_venue: editSubVenue || null,
                    } as any).eq("id", matchId!);
                    invalidateAll();
                    toast({ title: "구장이 수정되었습니다 ✅" });
                    setEditingVenue(false);
                  } catch (err: any) { toast({ title: "오류", description: err.message, variant: "destructive" }); }
                  finally { setSaving(false); }
                }} disabled={saving} className="h-7 text-xs gradient-pink text-primary-foreground"><Save size={12} /> 저장</Button>
              )}
            </div>
            {editingVenue ? (
              <div className="space-y-2">
                <Select value={editVenueId} onValueChange={(v) => { setEditVenueId(v); setEditSubVenue(""); }}>
                  <SelectTrigger className="h-8 text-xs bg-background border-border"><SelectValue placeholder="구장 선택" /></SelectTrigger>
                  <SelectContent>
                    {venues.map(v => <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {venues.find(v => String(v.id) === editVenueId)?.name?.includes("용산 더베이스") && (
                  <Select value={editSubVenue} onValueChange={setEditSubVenue}>
                    <SelectTrigger className="h-8 text-xs bg-background border-border"><SelectValue placeholder="1~7구장 선택" /></SelectTrigger>
                    <SelectContent>
                      {["1구장","2구장","3구장","4구장","5구장","6구장","7구장"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {venues.find(v => String(v.id) === editVenueId)?.name ?? "미정"}{editSubVenue ? ` ${editSubVenue}` : ""}
              </p>
            )}
          </div>

          {/* Opponent Age Category */}
          {(() => {
            const oppTeam = matchTeams.find(t => !t.is_ours);
            if (!oppTeam) return null;
            return (
              <div className="rounded-xl border border-white/[0.06] bg-black/10 p-3">
                <h3 className="text-sm font-bold text-primary mb-2">상대팀 연령대</h3>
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
              </div>
            );
          })()}

          {/* Match Format */}
          <div className="rounded-xl border border-white/[0.06] bg-black/10 p-3">
            <h3 className="mb-2 text-sm font-bold text-primary">경기 포맷</h3>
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
            <p className="mt-2 text-[11px] text-muted-foreground">포맷에 따라 포지션 슬롯(피치 배치)이 달라집니다.</p>
          </div>

          {/* YouTube Link Edit */}
          <div className="rounded-xl border border-white/[0.06] bg-black/10 p-3">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-primary">유튜브 링크</h3>
              {!editingYoutube ? (
                <Button size="sm" variant="outline" onClick={() => setEditingYoutube(true)} className="h-7 text-xs border-primary/30 text-primary"><Edit size={12} /> 수정</Button>
              ) : (
                <Button size="sm" onClick={async () => {
                  setSaving(true);
                  try {
                    await supabase.from("matches").update({ youtube_link: editYoutubeLink || null }).eq("id", matchId!);
                    invalidateAll();
                    toast({ title: "유튜브 링크가 수정되었습니다 ✅" });
                    setEditingYoutube(false);
                  } catch (err: any) { toast({ title: "오류", description: err.message, variant: "destructive" }); }
                  finally { setSaving(false); }
                }} disabled={saving} className="h-7 text-xs gradient-pink text-primary-foreground"><Save size={12} /> 저장</Button>
              )}
            </div>
            {editingYoutube ? (
              <Input value={editYoutubeLink} onChange={e => setEditYoutubeLink(e.target.value)} placeholder="https://youtube.com/watch?v=..." className="h-8 text-xs bg-background border-border" />
            ) : (
              <p className="text-xs text-muted-foreground truncate">{editYoutubeLink || "없음"}</p>
            )}
          </div>

          </AdminStep>

          <AdminStep step={2} title="출전 명단" done={matchRoster.length > 0} defaultOpen={matchRoster.length === 0}
            summary={matchRoster.length ? `${matchRoster.length}명 · ${rosterPlayers.slice(0, 4).map(p => p.name).join(", ")}${rosterPlayers.length > 4 ? " 외" : ""}` : "출전 선수를 등록하세요"}>
          {/* Roster with add/remove */}
          <div className="rounded-xl border border-white/[0.06] bg-black/10 p-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-primary">출전 선수 ({matchRoster.length}명)</h3>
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

          <AdminStep step={3} title="쿼터 스코어 · 라인업" summary="쿼터별 득실과 포지션 배치 (라인업 화면에 표시)">
          
          {(() => {
            const currentMatch = matches.find(m => m.id === matchId);
            if (currentMatch?.is_custom) {
              return (
                <AdminCustomQuarterEditor
                  matchId={matchId}
                  matchTeams={matchTeams}
                  rosterPlayerIds={[...rosterPlayerIds]}
                  players={players}
                  rosters={matchRoster.map(r => ({ player_id: r.player_id, team_id: r.team_id }))}
                />
              );
            }
            return (
              <div className="space-y-4">
                <AdminQuarterEditor matchId={matchId} rosterPlayerIds={[...rosterPlayerIds]} players={players} formatCode={editFormat} />
                {(matchQuartersQ.data?.length ?? 0) > 0 && (
                  <div>
                    <p className="mb-1.5 text-[12px] font-bold">세부 포지션 (프리셋으로 한 번에)</p>
                    <AdminPositionPanel matchId={matchId} quarters={matchQuartersQ.data ?? []} players={players} formatCode={editFormat} />
                  </div>
                )}
              </div>
            );
          })()}

          </AdminStep>

          <AdminStep step={4} title="골 기록" done={matchGoals.length > 0} defaultOpen={matchRoster.length > 0}
            summary={matchGoals.length ? `${matchGoals.length}골 · ${[...new Set(matchGoals.filter(g => !g.is_own_goal && g.goal_player_id).map(g => getPlayerName(players, g.goal_player_id!)))].slice(0, 3).join(", ")}` : "득점·도움 기록"}>
          {/* Goal Events */}
          <div>
            {ytId && (
              <div className="mb-3 space-y-2">
                <YouTubePlayer ref={ytRef} videoId={ytId} />
                <Button onClick={captureMoment} className="h-11 w-full gradient-pink text-sm font-black text-primary-foreground">
                  ⏱ 지금 장면 골 기록 (영상 일시정지 + 시간 자동 입력)
                </Button>
                {addTimestamp && showAddGoal && <p className="text-center text-[11px] text-muted-foreground">영상 {addTimestamp} 시점 · 쿼터는 직전 기록 기준으로 추정했어요</p>}
              </div>
            )}
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs text-muted-foreground">우리 팀 득점만 기록합니다. 실점은 쿼터 스코어에 반영하세요.</span>
              <Button size="sm" variant={showAddGoal ? "outline" : "default"} onClick={() => setShowAddGoal(!showAddGoal)} className={`h-8 shrink-0 text-xs ${showAddGoal ? "border-border" : "gradient-pink text-primary-foreground"}`}>
                {showAddGoal ? <><X size={12} /> 닫기</> : <><Plus size={12} /> 골 추가</>}
              </Button>
            </div>

            {/* Add goal form — quick entry: tap quarter → scorer → assist */}
            {showAddGoal && (
              <div className="mb-3 space-y-3 rounded-xl border border-dashed border-primary/40 bg-primary/[0.04] p-3">
                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-muted-foreground">쿼터</p>
                  <div className="flex flex-wrap gap-1.5">
                    {quarterOptions.map(q => (
                      <Chip key={q} active={addQuarter === q} onClick={() => setAddQuarter(q)}>{q}Q</Chip>
                    ))}
                  </div>
                </div>
                {isCustomMatch && teamA && teamB && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold text-muted-foreground">득점 팀</p>
                    <div className="flex gap-1.5">
                      {[teamA, teamB].map(t => (
                        <Chip key={t.id} active={addTeamId === t.id} onClick={() => setAddTeamId(t.id)}>{t.name}</Chip>
                      ))}
                    </div>
                  </div>
                )}
                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-muted-foreground">골 종류</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      ["goal", "⚽ 우리 골", "primary"],
                      ["oppOg", "🎁 상대 자책골", "neutral"],
                      ["ourOg", "😵 우리 자책골", "danger"],
                    ] as const).map(([k, label, tone]) => {
                      const on = k === "goal" ? !addIsOwnGoal && !addOppOwnGoal : k === "oppOg" ? addOppOwnGoal : addIsOwnGoal;
                      return (
                        <Chip key={k} tone={tone} active={on} onClick={() => {
                          setAddIsOwnGoal(k === "ourOg");
                          setAddOppOwnGoal(k === "oppOg");
                          setAddAssistPlayerId("");
                          if (k === "oppOg") setAddGoalPlayerId("");
                        }}>{label}</Chip>
                      );
                    })}
                  </div>
                  {addOppOwnGoal && (
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      상대 선수가 넣은 자책골로 {isCustomMatch ? "선택한 팀" : "우리 팀"} 득점에 들어갑니다. 개인 득점·도움에는 집계되지 않아요.
                    </p>
                  )}
                </div>
                {!addOppOwnGoal && (
                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-muted-foreground">{addIsOwnGoal ? "자책골 선수 (우리 팀)" : "득점자"}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {rosterPlayers.map(p => (
                      <Chip
                        key={p.id}
                        active={addGoalPlayerId === String(p.id)}
                        onClick={() => {
                          setAddGoalPlayerId(String(p.id));
                          if (addAssistPlayerId === String(p.id)) setAddAssistPlayerId("");
                          // intrasquad: the scorer's roster team is the scoring team
                          const rt = matchRoster.find(r => r.player_id === p.id)?.team_id;
                          if (isCustomMatch && rt) setAddTeamId(rt);
                        }}
                      >
                        {p.name}
                      </Chip>
                    ))}
                  </div>
                  {rosterPlayers.length === 0 && <p className="text-xs text-muted-foreground">먼저 2단계에서 명단을 등록하세요.</p>}
                </div>
                )}
                {!addIsOwnGoal && !addOppOwnGoal && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold text-muted-foreground">도움</p>
                    <div className="flex flex-wrap gap-1.5">
                      <Chip tone="neutral" active={!addAssistPlayerId || addAssistPlayerId === "none"} onClick={() => setAddAssistPlayerId("")}>없음</Chip>
                      {rosterPlayers.filter(p => String(p.id) !== addGoalPlayerId).map(p => (
                        <Chip key={p.id} active={addAssistPlayerId === String(p.id)} onClick={() => setAddAssistPlayerId(String(p.id))}>{p.name}</Chip>
                      ))}
                    </div>
                  </div>
                )}
                <details className="group rounded-lg bg-black/10 px-3 py-2">
                  <summary className="cursor-pointer text-[11px] font-bold text-muted-foreground">상세 정보 (선택) · 영상 시간, 골 유형</summary>
                  <div className="mt-2 space-y-2">
                    <div>
                      <label className="text-[10px] text-muted-foreground">영상 타임스탬프 (예: 1:12:08)</label>
                      <Input value={addTimestamp} onChange={e => setAddTimestamp(e.target.value)} placeholder="0:00" className="h-8 text-xs bg-background border-border" />
                    </div>
                    <GoalEditFields isOwnGoal={addIsOwnGoal} goalType={addGoalType} setGoalType={setAddGoalType}
                      assistType={addAssistType} setAssistType={setAddAssistType} buildUp={addBuildUp} setBuildUp={setAddBuildUp} />
                  </div>
                </details>
                <Button onClick={handleAddGoalRecord} disabled={saving || (!addGoalPlayerId && !addOppOwnGoal)} className="h-10 w-full gradient-pink font-bold text-primary-foreground">
                  {saving ? "저장 중..." : `${addQuarter}Q 골 기록 추가`}
                </Button>
              </div>
            )}

            <div className="space-y-1.5">
              {matchGoals.map(g => (
                <div key={g.id}>
                  {editingGoalId === g.id ? (
                    <div className="rounded-md border border-primary/30 bg-secondary/30 p-3 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-muted-foreground">쿼터</label>
                          <Select value={String(editGoalQuarter)} onValueChange={v => setEditGoalQuarter(Number(v))}>
                            <SelectTrigger className="h-8 text-xs bg-background border-border"><SelectValue /></SelectTrigger>
                            <SelectContent>{[1,2,3,4,5,6,7,8,9,10].map(q => <SelectItem key={q} value={String(q)}>{q}Q</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                        <div className="flex items-end gap-2 pb-1">
                          <Checkbox checked={editGoalIsOwnGoal} onCheckedChange={c => setEditGoalIsOwnGoal(c === true)} className="border-primary" />
                          <label className="text-xs text-muted-foreground">자책골</label>
                        </div>
                      </div>
                      {editGoalIsOwnGoal && (
                        <div>
                          <label className="text-[10px] text-muted-foreground">자책골 선수 (우리 팀)</label>
                          <Select value={editGoalPlayerId} onValueChange={setEditGoalPlayerId}>
                            <SelectTrigger className="h-8 text-xs bg-background border-border"><SelectValue placeholder="자책골 선수" /></SelectTrigger>
                            <SelectContent>{rosterPlayers.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                      )}
                      {!editGoalIsOwnGoal && (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] text-muted-foreground">득점자</label>
                            <Select value={editGoalPlayerId} onValueChange={setEditGoalPlayerId}>
                              <SelectTrigger className="h-8 text-xs bg-background border-border"><SelectValue placeholder="선택" /></SelectTrigger>
                              <SelectContent>{allSelectablePlayers.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent>
                            </Select>
                          </div>
                          <div>
                            <label className="text-[10px] text-muted-foreground">도움</label>
                            <Select value={editGoalAssistId} onValueChange={setEditGoalAssistId}>
                              <SelectTrigger className="h-8 text-xs bg-background border-border"><SelectValue placeholder="없음" /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">없음</SelectItem>
                                {allSelectablePlayers.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      )}
                      <div>
                        <label className="text-[10px] text-muted-foreground">타임스탬프 (예: 1:12:08)</label>
                        <Input value={editGoalTimestamp} onChange={e => setEditGoalTimestamp(e.target.value)} placeholder="0:00" className="h-8 text-xs bg-background border-border" />
                      </div>
                      <GoalEditFields isOwnGoal={editGoalIsOwnGoal} goalType={editGoalType} setGoalType={setEditGoalType}
                        assistType={editAssistType} setAssistType={setEditAssistType} buildUp={editBuildUp} setBuildUp={setEditBuildUp} />
                      <div className="flex gap-2">
                        <Button size="sm" onClick={handleSaveGoalEdit} disabled={saving} className="h-7 text-xs gradient-pink text-primary-foreground flex-1"><Save size={12} /> 저장</Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingGoalId(null)} className="h-7 text-xs border-border">취소</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between rounded-md bg-secondary/50 px-3 py-2">
                      <div className="flex items-center gap-2 text-xs flex-wrap">
                        <span className="font-bold text-primary">{g.quarter}Q</span>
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
                      <div className="flex items-center gap-1">
                        <button onClick={() => handleEditGoal(g)} className="text-primary hover:text-primary/80"><Edit size={14} /></button>
                        <button onClick={() => setDeleteTarget({ type: "goal", id: g.id })} className="text-destructive hover:text-destructive/80"><Trash2 size={14} /></button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {matchGoals.length === 0 && <p className="text-xs text-muted-foreground">골 이벤트가 없습니다</p>}
            </div>
          </div>

          </AdminStep>

          <AdminStep step={5} title="최종 스코어" done={!!ourResult && ((ourResult.score_for ?? 0) + (ourResult.score_against ?? 0) > 0 || ourResult.result !== "무")}
            summary={ourResult ? `${ourResult.score_for ?? "-"} : ${ourResult.score_against ?? "-"} (${ourResult.result})` : "결과 미입력"}>
          {/* Score Edit */}
          <div className="rounded-xl border border-white/[0.06] bg-black/10 p-3">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-primary">스코어</h3>
              {!editingScore ? (
                <div className="flex gap-1.5">
                  {!isCustomMatch && (
                    <Button size="sm" variant="outline" onClick={fillScoreFromQuarters} className="h-7 text-xs border-border">쿼터 합계 적용</Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => setEditingScore(true)} className="h-7 text-xs border-primary/30 text-primary"><Edit size={12} /> 수정</Button>
                </div>
              ) : (
                <Button size="sm" onClick={handleSaveScore} disabled={saving} className="h-7 text-xs gradient-pink text-primary-foreground"><Save size={12} /> 저장</Button>
              )}
            </div>
            {editingScore ? (
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <label className="text-[10px] text-muted-foreground">{isCustomMatch ? (teamA?.name || "팀 A") : (ourTeam?.name || "우리팀")}</label>
                  <Input type="number" value={scoreFor} onChange={e => setScoreFor(Number(e.target.value))} className="h-8 text-center bg-background border-border" />
                </div>
                <span className="text-muted-foreground font-bold">:</span>
                <div className="flex-1">
                  <label className="text-[10px] text-muted-foreground">{isCustomMatch ? (teamB?.name || "팀 B") : "상대팀"}</label>
                  <Input type="number" value={scoreAgainst} onChange={e => setScoreAgainst(Number(e.target.value))} className="h-8 text-center bg-background border-border" />
                </div>
              </div>
            ) : (
              isCustomMatch && teamA && teamB ? (
                (() => {
                  const rA = matchResults.find(r => r.team_id === teamA.id);
                  const rB = matchResults.find(r => r.team_id === teamB.id);
                  return (
                    <div className="text-center font-display text-xl text-foreground">
                      <span className="text-xs text-muted-foreground mr-1">{teamA.name}</span>
                      {rA?.score_for ?? "-"} : {rB?.score_for ?? "-"}
                      <span className="text-xs text-muted-foreground ml-1">{teamB.name}</span>
                      <div className="mt-1 text-[10px] text-muted-foreground">{teamA.name}: {rA?.result} · {teamB.name}: {rB?.result}</div>
                    </div>
                  );
                })()
              ) : (
                <div className="text-center font-display text-2xl text-foreground">
                  {ourResult?.score_for ?? "-"} : {ourResult?.score_against ?? "-"}
                  <span className="ml-2 text-sm text-muted-foreground">({ourResult?.result})</span>
                </div>
              )
            )}
          </div>

          </AdminStep>

          <AdminStep step={6} title="MOM 지정" optional summary="투표 대신 MOM을 직접 지정">
          {/* Manual MOM */}
          <div className="rounded-xl border border-white/[0.06] bg-black/10 p-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-primary flex items-center gap-1"><Star size={14} /> MOM 수동 지정</h3>
              <Button size="sm" variant="outline" onClick={() => setShowMOM(!showMOM)} className="h-7 text-xs border-primary/30 text-primary">
                {showMOM ? "닫기" : "지정"}
              </Button>
            </div>
            {showMOM && (
              <div className="flex gap-2">
                <Select value={manualMOM} onValueChange={setManualMOM}>
                  <SelectTrigger className="h-8 text-xs bg-background border-border flex-1"><SelectValue placeholder="MOM 선택" /></SelectTrigger>
                  <SelectContent>{rosterPlayers.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
                <Button size="sm" onClick={handleSetManualMOM} disabled={saving || !manualMOM} className="h-8 text-xs gradient-pink text-primary-foreground">확정</Button>
              </div>
            )}
          </div>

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
