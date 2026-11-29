import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Copy, Minus, Plus, Save, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Player } from "@/hooks/useFutsalData";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { carrySlots, slotMapOf } from "@/lib/positions";

type Pos = "GK" | "DF" | "MF" | "FW" | "Bench";
const POSITIONS: Pos[] = ["GK", "DF", "MF", "FW", "Bench"];
type Lineup = Record<Pos, number[]>;

interface QuarterData {
  quarter: number;
  score_for: number;
  score_against: number;
  lineup: Lineup;
  /** the lineup as stored (keeps `_slot` detailed positions across saves) */
  raw: any;
}

interface Props {
  matchId: number;
  rosterPlayerIds: number[];
  players: Player[];
  formatCode?: string | null;
}

const empty = (): Lineup => ({ GK: [], DF: [], MF: [], FW: [], Bench: [] });
const ROLE_TONE: Record<Pos, string> = {
  GK: "bg-amber-400 text-black",
  DF: "bg-sky-500 text-white",
  MF: "bg-emerald-500 text-white",
  FW: "bg-rose-500 text-white",
  Bench: "bg-foreground text-background",
};

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-1">
      <span className="text-[11px] font-bold text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <button onClick={() => onChange(Math.max(0, value - 1))} className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary active:scale-95" aria-label="-1"><Minus size={16} /></button>
        <span className="w-8 text-center font-num text-3xl font-black">{value}</span>
        <button onClick={() => onChange(value + 1)} className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary active:scale-95" aria-label="+1"><Plus size={16} /></button>
      </div>
    </div>
  );
}

/** Quarter scores and line-by-line lineup editor for a normal (non-intrasquad) match. */
export default function AdminQuarterEditor({ matchId, rosterPlayerIds, players, formatCode }: Props) {
  const queryClient = useQueryClient();
  const [quarters, setQuarters] = useState<QuarterData[]>([]);
  const [sel, setSel] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const rosterKey = rosterPlayerIds.join(",");
  const valid = useMemo(() => new Set(players.filter(p => rosterPlayerIds.includes(p.id)).map(p => p.id)), [players, rosterKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const rosterPlayers = players.filter(p => valid.has(p.id));

  const clean = (raw: any): Lineup => {
    const base = empty();
    if (!raw || typeof raw !== "object") return base;
    POSITIONS.forEach(pos => {
      base[pos] = (Array.isArray(raw[pos]) ? raw[pos] : raw[pos] != null ? [raw[pos]] : []).map(Number).filter((id: number) => valid.has(id));
    });
    return base;
  };

  useEffect(() => {
    if (!matchId) return;
    (async () => {
      const { data } = await (supabase as any).from("match_quarters").select("*").eq("match_id", matchId).order("quarter");
      setQuarters((data ?? []).map((q: any) => ({ quarter: q.quarter, score_for: q.score_for || 0, score_against: q.score_against || 0, lineup: clean(q.lineup), raw: q.lineup })));
      setLoaded(true);
      setDirty(false);
    })();
  }, [matchId]); // eslint-disable-line react-hooks/exhaustive-deps

  // roster shrank → drop removed players from every quarter
  useEffect(() => {
    setQuarters(prev => prev.map(q => ({ ...q, lineup: clean(q.lineup) })));
  }, [rosterKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const mutate = (fn: (qs: QuarterData[]) => QuarterData[]) => {
    setQuarters(fn);
    setDirty(true);
  };
  const cur = quarters[Math.min(sel, quarters.length - 1)];
  const idx = Math.min(sel, quarters.length - 1);

  const addQuarter = (copyPrev: boolean) => {
    const next = quarters.length ? Math.max(...quarters.map(q => q.quarter)) + 1 : 1;
    const prev = quarters[quarters.length - 1];
    mutate(qs => [...qs, { quarter: next, score_for: 0, score_against: 0, lineup: copyPrev && prev ? JSON.parse(JSON.stringify(prev.lineup)) : empty(), raw: copyPrev && prev ? prev.raw : null }]);
    setSel(quarters.length);
  };
  const copyPrevInto = () => {
    if (idx <= 0) return;
    const prev = quarters[idx - 1];
    mutate(qs => qs.map((q, i) => (i === idx ? { ...q, lineup: JSON.parse(JSON.stringify(prev.lineup)), raw: prev.raw } : q)));
  };
  const setPos = (pid: number, pos: Pos | null) =>
    mutate(qs =>
      qs.map((q, i) => {
        if (i !== idx) return q;
        const l = empty();
        POSITIONS.forEach(p => (l[p] = q.lineup[p].filter(id => id !== pid)));
        if (pos) l[pos] = [...l[pos], pid];
        return { ...q, lineup: l };
      })
    );
  const posOf = (q: QuarterData, pid: number): Pos | null => POSITIONS.find(p => q.lineup[p].includes(pid)) ?? null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await (supabase as any).from("match_quarters").delete().eq("match_id", matchId);
      if (quarters.length > 0) {
        const inserts = quarters.map(q => ({
          match_id: matchId,
          quarter: q.quarter,
          score_for: q.score_for,
          score_against: q.score_against,
          // keep detailed positions for players still in a matching role
          lineup: carrySlots(q.raw, q.lineup, formatCode),
        }));
        const { error } = await (supabase as any).from("match_quarters").insert(inserts);
        if (error) throw error;
      }
      ["all_match_quarters", "match_quarters"].forEach(k => queryClient.invalidateQueries({ queryKey: [k] }));
      setDirty(false);
      toast({ title: "쿼터 스코어·라인업이 저장되었습니다 ✅" });
    } catch (err: any) {
      toast({ title: "오류", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return <div className="h-24 animate-pulse rounded-xl bg-secondary/40" />;

  const total = quarters.reduce((a, q) => ({ f: a.f + q.score_for, a: a.a + q.score_against }), { f: 0, a: 0 });
  const onPitch = cur ? (["GK", "DF", "MF", "FW"] as const).reduce((n, p) => n + cur.lineup[p].length, 0) : 0;

  return (
    <div className="space-y-3">
      {/* quarter chips */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
        {quarters.map((q, i) => (
          <button
            key={q.quarter}
            onClick={() => setSel(i)}
            className={`shrink-0 rounded-xl px-3 py-2 text-left transition-colors ${i === idx ? "gradient-pink text-primary-foreground" : "bg-secondary/60"}`}
          >
            <div className="text-[11px] font-black">{q.quarter}Q</div>
            <div className="font-num text-[11px] opacity-80">{q.score_for}:{q.score_against}</div>
          </button>
        ))}
        <button onClick={() => addQuarter(true)} className="flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-primary/50 px-3 py-2 text-[11px] font-bold text-primary">
          <Plus size={13} /> {quarters.length ? "쿼터 추가 (라인업 복사)" : "1쿼터 만들기"}
        </button>
      </div>

      {quarters.length > 0 && (
        <p className="font-num text-[11px] text-muted-foreground">합계 {total.f} : {total.a} · {quarters.length}쿼터</p>
      )}

      {cur && (
        <div className="space-y-3 rounded-2xl bg-black/15 p-3">
          <div className="flex items-center gap-2">
            <Stepper label="우리 득점" value={cur.score_for} onChange={v => mutate(qs => qs.map((q, i) => (i === idx ? { ...q, score_for: v } : q)))} />
            <span className="pt-5 font-num text-xl font-black text-muted-foreground">:</span>
            <Stepper label="상대 득점" value={cur.score_against} onChange={v => mutate(qs => qs.map((q, i) => (i === idx ? { ...q, score_against: v } : q)))} />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold">
              라인업 · 출전 {onPitch}명
              <span className="ml-1.5 font-num text-muted-foreground">{cur.lineup.DF.length}-{cur.lineup.MF.length}-{cur.lineup.FW.length}</span>
            </span>
            <div className="flex gap-1.5">
              {idx > 0 && (
                <button onClick={copyPrevInto} className="flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-bold">
                  <Copy size={11} /> 이전 쿼터 복사
                </button>
              )}
              <button onClick={() => { mutate(qs => qs.filter((_, i) => i !== idx)); setSel(Math.max(0, idx - 1)); }} className="flex items-center gap-1 rounded-full bg-destructive/15 px-2.5 py-1 text-[11px] font-bold text-destructive">
                <Trash2 size={11} /> 쿼터 삭제
              </button>
            </div>
          </div>

          <div className="space-y-1">
            {rosterPlayers.map(p => {
              const pos = posOf(cur, p.id);
              const slot = slotMapOf(cur.raw)[String(p.id)];
              return (
                <div key={p.id} className="flex items-center gap-2 rounded-xl bg-background/40 px-2.5 py-1.5">
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">
                    {p.name}
                    {slot && pos && pos !== "Bench" && <span className="ml-1 rounded bg-primary/15 px-1 text-[9px] font-bold text-primary">{slot}</span>}
                  </span>
                  <div className="flex shrink-0 gap-0.5">
                    {POSITIONS.map(ps => (
                      <button
                        key={ps}
                        onClick={() => setPos(p.id, pos === ps ? null : ps)}
                        className={`h-7 min-w-[2.1rem] rounded-lg px-1 text-[10px] font-black transition-colors ${pos === ps ? ROLE_TONE[ps] : "bg-secondary/60 text-muted-foreground"}`}
                      >
                        {ps === "Bench" ? "벤치" : ps}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            {rosterPlayers.length === 0 && <p className="text-xs text-muted-foreground">먼저 2단계에서 출전 명단을 등록하세요.</p>}
          </div>
          <p className="text-[10px] text-muted-foreground">세부 포지션(픽소·아라 등)은 저장 후 경기 화면 › 라인업 › 포지션에서 프리셋으로 지정하세요. 저장해도 기존 세부 포지션은 유지됩니다.</p>
        </div>
      )}

      <Button onClick={handleSave} disabled={saving || !dirty} className="h-11 w-full gradient-pink font-bold text-primary-foreground">
        <Save size={14} /> {saving ? "저장 중..." : dirty ? "쿼터 스코어·라인업 저장" : "저장됨"}
      </Button>
    </div>
  );
}
