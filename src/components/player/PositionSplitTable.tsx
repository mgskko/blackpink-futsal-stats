import { useMemo } from "react";
import type { GoalEvent, MatchQuarter } from "@/hooks/useFutsalData";
import { ALL_SLOTS, slotOfPlayer } from "@/lib/positions";

interface Row { code: string; q: number; goals: number; assists: number; gf: number; ga: number }

const idsIn = (raw: any): number[] => (raw == null ? [] : (Array.isArray(raw) ? raw : [raw]).map(Number));

/** Quarters, goals and assists per detailed position (slot) the player actually played. */
export default function PositionSplitTable({ playerId, quarters, goalEvents, isEn }: { playerId: number; quarters: MatchQuarter[]; goalEvents: GoalEvent[]; isEn: boolean }) {
  const L = (ko: string, en: string) => (isEn ? en : ko);
  const rows = useMemo(() => {
    const map = new Map<string, Row>();
    const evByQ = new Map<string, GoalEvent[]>();
    goalEvents.forEach(g => {
      const k = `${g.match_id}:${g.quarter}`;
      evByQ.set(k, [...(evByQ.get(k) ?? []), g]);
    });
    quarters.forEach(q => {
      const l: any = q.lineup;
      if (!l || typeof l !== "object") return;
      const units: [any, boolean][] = l.teamA || l.teamB ? [[l.teamA, false], [l.teamB, true]] : [[l, false]];
      units.forEach(([u, isB]) => {
        if (!u) return;
        const onPitch = (["GK", "DF", "MF", "FW"] as const).some(r => idsIn(u[r]).includes(playerId));
        if (!onPitch) return;
        const role = (["GK", "DF", "MF", "FW"] as const).find(r => idsIn(u[r]).includes(playerId))!;
        const code = slotOfPlayer(u, playerId) ?? role;
        const row = map.get(code) ?? { code, q: 0, goals: 0, assists: 0, gf: 0, ga: 0 };
        row.q++;
        row.gf += isB ? q.score_against || 0 : q.score_for || 0;
        row.ga += isB ? q.score_for || 0 : q.score_against || 0;
        (evByQ.get(`${q.match_id}:${q.quarter}`) ?? []).forEach(g => {
          if (g.goal_player_id === playerId && !g.is_own_goal) row.goals++;
          if (g.assist_player_id === playerId) row.assists++;
        });
        map.set(code, row);
      });
    });
    return [...map.values()].sort((a, b) => b.q - a.q);
  }, [playerId, quarters, goalEvents]);

  if (!rows.length) return null;
  const label = (code: string) => {
    const sl = ALL_SLOTS[code];
    return sl ? `${code} · ${isEn ? sl.en : sl.ko}` : `${code} · ${L("세부 미지정", "no detail")}`;
  };
  return (
    <section className="surface mt-4 overflow-hidden rounded-2xl">
      <div className="px-4 pb-1 pt-3.5">
        <h3 className="text-[15px] font-bold" style={{ fontFamily: "inherit" }}>{L("세부 포지션별 기록", "By detailed position")}</h3>
        <p className="text-[11px] text-muted-foreground">{L("그 포지션으로 뛴 쿼터의 골·도움·득실", "Goals, assists and goal difference in quarters at each position")}</p>
      </div>
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-2 text-[10px] font-bold text-muted-foreground">
        <span className="flex-1">{L("포지션", "Position")}</span>
        <span className="w-8 text-center">Q</span>
        <span className="w-8 text-center">{L("골", "G")}</span>
        <span className="w-8 text-center">{L("도움", "A")}</span>
        <span className="w-12 text-center">{L("득실/Q", "+/- Q")}</span>
      </div>
      <div className="divide-y divide-white/[0.05]">
        {rows.map(r => {
          const pm = (r.gf - r.ga) / r.q;
          return (
            <div key={r.code} className="flex items-center gap-2 px-4 py-2 text-[13px]">
              <span className="min-w-0 flex-1 truncate font-semibold">{label(r.code)}</span>
              <span className="w-8 text-center font-num text-muted-foreground">{r.q}</span>
              <span className="w-8 text-center font-num font-bold">{r.goals || "-"}</span>
              <span className="w-8 text-center font-num font-bold">{r.assists || "-"}</span>
              <span className={`w-12 text-center font-num font-bold ${pm > 0 ? "text-win" : pm < 0 ? "text-loss" : ""}`}>{pm > 0 ? "+" : ""}{pm.toFixed(2)}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
