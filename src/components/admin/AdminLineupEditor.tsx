import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Copy, CopyCheck, Minus, Plus, Save, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Player } from "@/hooks/useFutsalData";
import { getPlayerName } from "@/hooks/useFutsalData";
import { toast } from "@/hooks/use-toast";
import { readSlotLineup, writeSlotLineup, type SlotLineup } from "@/lib/positions";
import LineupPitchEditor, { type PoolPlayer } from "@/components/admin/LineupPitchEditor";

type UnitKey = "main" | "teamA" | "teamB";

export interface LineupTeam {
  key: UnitKey;
  name: string;
  playerIds: number[];
  kit: "pink" | "sky" | "orange";
}

interface Props {
  matchId: number;
  formatCode: string;
  players: Player[];
  /** one entry for a normal match, two (teamA/teamB) for an intrasquad match */
  teams: LineupTeam[];
}

interface QState {
  quarter: number;
  score_for: number;
  score_against: number;
  raw: any;
  slots: Partial<Record<UnitKey, Record<string, string>>>;
}

const isCustomRaw = (l: any) => !!l && typeof l === "object" && !Array.isArray(l) && (l.teamA || l.teamB);

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
      <span className="max-w-full truncate text-[11px] font-bold text-muted-foreground">{label}</span>
      <div className="flex items-center gap-1 min-[380px]:gap-2">
        <button onClick={() => onChange(Math.max(0, value - 1))} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary min-[380px]:h-10 min-[380px]:w-10 active:scale-90" aria-label={`${label} -1`}><Minus size={16} /></button>
        <span className="w-8 text-center font-num text-3xl font-black tabular-nums">{value}</span>
        <button onClick={() => onChange(value + 1)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary min-[380px]:h-10 min-[380px]:w-10 active:scale-90" aria-label={`${label} +1`}><Plus size={16} /></button>
      </div>
    </div>
  );
}

/**
 * Quarter scores + lineups for one match in a single screen. The pitch editor stores the role and the
 * detailed position together, so positions no longer need a second pass on the match page.
 */
export default function AdminLineupEditor({ matchId, formatCode, players, teams }: Props) {
  const qc = useQueryClient();
  const custom = teams.length > 1;
  const [quarters, setQuarters] = useState<QState[]>([]);
  const [sel, setSel] = useState(0);
  const [teamKey, setTeamKey] = useState<UnitKey>(teams[0]?.key ?? "main");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const known = useMemo(() => new Set(players.map(p => p.id)), [players]);
  const rosterIds = useMemo(() => new Set(teams.flatMap(t => t.playerIds).filter(id => known.has(id))), [teams, known]);

  useEffect(() => {
    if (!matchId) return;
    let alive = true;
    (async () => {
      const { data } = await (supabase as any).from("match_quarters").select("*").eq("match_id", matchId).order("quarter");
      if (!alive) return;
      setQuarters(
        (data ?? []).map((q: any) => {
          const raw = q.lineup ?? {};
          const slots: QState["slots"] = {};
          if (custom) {
            const a = isCustomRaw(raw) ? raw.teamA : raw; // legacy single lineup → team A
            slots.teamA = readSlotLineup(a, formatCode).slots;
            slots.teamB = readSlotLineup(isCustomRaw(raw) ? raw.teamB : null, formatCode).slots;
          } else {
            slots.main = readSlotLineup(isCustomRaw(raw) ? raw.teamA : raw, formatCode).slots;
          }
          return { quarter: q.quarter, score_for: q.score_for || 0, score_against: q.score_against || 0, raw, slots };
        })
      );
      setLoaded(true);
      setDirty(false);
    })();
    return () => { alive = false; };
  }, [matchId, formatCode, custom]);

  const idx = Math.min(sel, Math.max(0, quarters.length - 1));
  const cur = quarters[idx];
  const mutate = (fn: (qs: QState[]) => QState[]) => { setQuarters(fn); setDirty(true); };
  const patchCur = (fn: (q: QState) => QState) => mutate(qs => qs.map((q, i) => (i === idx ? fn(q) : q)));

  const pn = (id: number) => getPlayerName(players, id);
  const teamOf = (key: UnitKey) => teams.find(t => t.key === key)!;
  const otherKey = (key: UnitKey): UnitKey | null => (custom ? (key === "teamA" ? "teamB" : "teamA") : null);

  /** valid slots only (roster changes drop removed players) */
  const slotsOf = (q: QState, key: UnitKey) =>
    Object.fromEntries(Object.entries(q.slots[key] ?? {}).filter(([pid]) => rosterIds.has(Number(pid))));

  const benchOf = (q: QState, key: UnitKey): number[] => {
    const placed = new Set(teams.flatMap(t => Object.keys(slotsOf(q, t.key)).map(Number)));
    return teamOf(key).playerIds.filter(id => rosterIds.has(id) && !placed.has(id));
  };

  const poolOf = (q: QState, key: UnitKey): PoolPlayer[] => {
    const own = teamOf(key).playerIds.filter(id => rosterIds.has(id)).map(id => ({ id, name: pn(id) }));
    const ok = otherKey(key);
    if (!ok) return own;
    const otherPlaced = slotsOf(q, ok);
    const other = teamOf(ok);
    const guests = other.playerIds
      .filter(id => rosterIds.has(id))
      .map(id => ({ id, name: pn(id), note: otherPlaced[String(id)] ? `${other.name} 출전 중` : `${other.name}` }));
    // players of the other team that are already on this side are shown on the pitch anyway
    return [...own, ...guests];
  };

  const onUnitChange = (key: UnitKey, next: SlotLineup, takenId?: number) =>
    patchCur(q => {
      const slots = { ...q.slots, [key]: next.slots };
      const ok = otherKey(key);
      // a player moved over from the other side leaves that side for this quarter
      if (ok && takenId != null) {
        const o = { ...(slots[ok] ?? {}) };
        delete o[String(takenId)];
        slots[ok] = o;
      }
      if (ok) {
        const o = { ...(slots[ok] ?? {}) };
        Object.keys(next.slots).forEach(pid => delete o[pid]);
        slots[ok] = o;
      }
      return { ...q, slots };
    });

  const addQuarter = () => {
    const nextQ = quarters.length ? Math.max(...quarters.map(q => q.quarter)) + 1 : 1;
    const prev = quarters[quarters.length - 1];
    mutate(qs => [...qs, { quarter: nextQ, score_for: 0, score_against: 0, raw: prev?.raw ?? null, slots: prev ? JSON.parse(JSON.stringify(prev.slots)) : {} }]);
    setSel(quarters.length);
  };
  const copyPrev = () => {
    if (idx <= 0) return;
    const prev = quarters[idx - 1];
    patchCur(q => ({ ...q, slots: JSON.parse(JSON.stringify(prev.slots)) }));
  };
  const copyToAll = () => {
    if (!cur) return;
    const snap = JSON.stringify(cur.slots);
    mutate(qs => qs.map(q => ({ ...q, slots: JSON.parse(snap) })));
    toast({ title: `${cur.quarter}Q 라인업을 모든 쿼터에 복사했어요` });
  };
  const removeQuarter = () => {
    mutate(qs => qs.filter((_, i) => i !== idx));
    setSel(Math.max(0, idx - 1));
  };

  const buildLineup = (q: QState) => {
    if (!custom) return writeSlotLineup(isCustomRaw(q.raw) ? q.raw.teamA : q.raw, { slots: slotsOf(q, "main"), bench: benchOf(q, "main") }, formatCode);
    const raw = isCustomRaw(q.raw) ? q.raw : { teamA: q.raw };
    return {
      ...raw,
      teamA: writeSlotLineup(raw.teamA, { slots: slotsOf(q, "teamA"), bench: benchOf(q, "teamA") }, formatCode),
      teamB: writeSlotLineup(raw.teamB, { slots: slotsOf(q, "teamB"), bench: benchOf(q, "teamB") }, formatCode),
    };
  };

  const save = async () => {
    setSaving(true);
    try {
      const { error: delErr } = await (supabase as any).from("match_quarters").delete().eq("match_id", matchId);
      if (delErr) throw delErr;
      if (quarters.length) {
        const rows = quarters.map(q => ({ match_id: matchId, quarter: q.quarter, score_for: q.score_for, score_against: q.score_against, lineup: buildLineup(q) }));
        const { error } = await (supabase as any).from("match_quarters").insert(rows);
        if (error) throw error;
      }
      ["all_match_quarters", "match_quarters"].forEach(k => qc.invalidateQueries({ queryKey: [k] }));
      setDirty(false);
      toast({ title: "쿼터 스코어 · 라인업 · 세부 포지션 저장 ✅" });
    } catch (err: any) {
      toast({ title: "저장 실패", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return <div className="h-40 animate-pulse rounded-2xl bg-secondary/40" />;
  if (rosterIds.size === 0) return <p className="text-xs text-muted-foreground">먼저 2단계에서 출전 명단을 등록하세요.</p>;

  const total = quarters.reduce((a, q) => ({ f: a.f + q.score_for, a: a.a + q.score_against }), { f: 0, a: 0 });
  const labelFor = custom ? teamOf("teamA").name : "우리";
  const labelAgainst = custom ? teamOf("teamB").name : "상대";
  const editKey: UnitKey = custom ? teamKey : "main";

  return (
    <div className="space-y-3">
      {/* quarter strip */}
      <div className="no-scrollbar -mx-1 flex items-stretch gap-1.5 overflow-x-auto px-1 pb-0.5">
        {quarters.map((q, i) => {
          const filled = teams.every(t => Object.keys(slotsOf(q, t.key)).length > 0);
          return (
            <button
              key={`${q.quarter}-${i}`}
              onClick={() => setSel(i)}
              className={`relative shrink-0 rounded-2xl px-3.5 py-2 text-left transition-all active:scale-95 ${i === idx ? "gradient-pink text-primary-foreground shadow-lg shadow-primary/20" : "bg-secondary/60"}`}
            >
              <div className="text-[12px] font-black">{q.quarter}Q</div>
              <div className="font-num text-[12px] font-bold opacity-85">{q.score_for}:{q.score_against}</div>
              {!filled && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-amber-400" title="라인업 미입력" />}
            </button>
          );
        })}
        <button onClick={addQuarter} className="flex shrink-0 items-center gap-1 rounded-2xl border border-dashed border-primary/50 px-3.5 py-2 text-[12px] font-bold text-primary active:scale-95">
          <Plus size={14} /> {quarters.length ? "쿼터 추가" : "1쿼터 시작"}
        </button>
      </div>

      {quarters.length > 0 && (
        <p className="font-num text-[11px] text-muted-foreground">
          쿼터 합계 {labelFor} {total.f} : {total.a} {labelAgainst} · {quarters.length}쿼터 · 새 쿼터는 직전 라인업을 복사해요
        </p>
      )}

      {cur && (
        <div className="space-y-3 rounded-2xl bg-black/15 p-3 ring-1 ring-white/[0.05]">
          <div className="flex items-start gap-1">
            <Stepper label={labelFor} value={cur.score_for} onChange={v => patchCur(q => ({ ...q, score_for: v }))} />
            <span className="pt-7 font-num text-xl font-black text-muted-foreground">:</span>
            <Stepper label={labelAgainst} value={cur.score_against} onChange={v => patchCur(q => ({ ...q, score_against: v }))} />
          </div>

          {custom && (
            <div className="segmented flex w-full">
              {teams.map(t => (
                <button
                  key={t.key}
                  onClick={() => setTeamKey(t.key)}
                  className={`flex-1 rounded-full py-2 text-[13px] font-bold transition-colors ${
                    teamKey === t.key ? (t.kit === "sky" ? "bg-sky-500 text-white" : "bg-orange-500 text-white") : "text-muted-foreground"
                  }`}
                >
                  {t.name} · {Object.keys(slotsOf(cur, t.key)).length}명
                </button>
              ))}
            </div>
          )}

          <LineupPitchEditor
            key={`${idx}-${editKey}`}
            lineup={{ slots: slotsOf(cur, editKey), bench: benchOf(cur, editKey) }}
            pool={poolOf(cur, editKey)}
            formatCode={formatCode}
            kit={teamOf(editKey).kit}
            onChange={(next, taken) => onUnitChange(editKey, next, taken)}
          />

          <div className="flex flex-wrap gap-1.5">
            {idx > 0 && (
              <button onClick={copyPrev} className="flex items-center gap-1 rounded-full bg-secondary px-3 py-1.5 text-[11px] font-bold active:scale-95">
                <Copy size={12} /> {quarters[idx - 1].quarter}Q 라인업 가져오기
              </button>
            )}
            {quarters.length > 1 && (
              <button onClick={copyToAll} className="flex items-center gap-1 rounded-full bg-secondary px-3 py-1.5 text-[11px] font-bold active:scale-95">
                <CopyCheck size={12} /> 모든 쿼터에 적용
              </button>
            )}
            <button onClick={removeQuarter} className="ml-auto flex items-center gap-1 rounded-full bg-destructive/15 px-3 py-1.5 text-[11px] font-bold text-destructive active:scale-95">
              <Trash2 size={12} /> {cur.quarter}Q 삭제
            </button>
          </div>
        </div>
      )}

      <div className={`${dirty ? "sticky bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-30" : ""}`}>
        <button
          onClick={save}
          disabled={saving || !dirty}
          className={`flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl text-[14px] font-black transition-all ${
            dirty ? "gradient-pink text-primary-foreground shadow-xl shadow-primary/25" : "bg-secondary/60 text-muted-foreground"
          }`}
        >
          <Save size={15} /> {saving ? "저장 중..." : dirty ? "쿼터 · 라인업 · 세부 포지션 저장" : "모두 저장됨"}
        </button>
      </div>
    </div>
  );
}
