import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAllFutsalData } from "@/hooks/useFutsalData";
import { DEPTH_POSITIONS, useSquadDepth } from "@/components/tactics/SquadDepthBoard";
import { toast } from "@/hooks/use-toast";
import { Trash2, ArrowUp } from "lucide-react";
import { useTranslation } from "react-i18next";

const AdminSquadDepth = () => {
  const { i18n } = useTranslation();
  const isEnglish = (i18n.language ?? "ko").startsWith("en");
  const qc = useQueryClient();
  const { players } = useAllFutsalData();
  const activePlayers = players.filter((p) => p.is_active);
  const { data: rows = [] } = useSquadDepth();
  const [adding, setAdding] = useState<string | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: ["squad_depth"] });

  const add = async (code: string, playerId: number) => {
    const list = rows.filter((r) => r.position_code === code);
    if (list.some((r) => r.player_id === playerId)) return;
    const { error } = await supabase
      .from("squad_depth")
      .insert({ position_code: code, player_id: playerId, sort_order: list.length } as never);
    if (error) return toast({ title: "오류", description: error.message, variant: "destructive" });
    refresh();
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("squad_depth").delete().eq("id", id);
    if (error) return toast({ title: "오류", description: error.message, variant: "destructive" });
    refresh();
  };

  // rewrite a slot's order 0..n (merged legacy rows can share a sort_order)
  const writeOrder = async (code: string, ordered: typeof rows) => {
    await Promise.all(ordered.map((r, i) => supabase.from("squad_depth").update({ sort_order: i, position_code: code } as never).eq("id", r.id)));
  };

  const moveUp = async (code: string, id: string) => {
    const list = rows.filter((r) => r.position_code === code);
    const idx = list.findIndex((r) => r.id === id);
    if (idx <= 0) return;
    const next = [...list];
    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
    await writeOrder(code, next);
    refresh();
  };

  const legacy = rows.filter((r) => r.legacy_code);
  /** save the 4-3-3 → 4-2-3-1 mapping into the database (DM/LCM → L-DM, RCM → R-DM) */
  const convertLegacy = async () => {
    const codes = [...new Set(legacy.map((r) => r.position_code))];
    for (const code of codes) await writeOrder(code, rows.filter((r) => r.position_code === code));
    refresh();
    toast({ title: isEnglish ? "Depth chart saved as 4-2-3-1" : "스쿼드 뎁스를 4-2-3-1로 정리했어요" });
  };

  return (
    <div className="mt-4 space-y-3">
      <p className="text-xs text-muted-foreground">
        {isEnglish
          ? "Manage football squad depth by position. Changes appear instantly on the Tactics tab."
          : "포지션별 스쿼드 뎁스를 관리합니다. 수정 시 TACTICS 탭에 즉시 반영됩니다."}
      </p>

      {legacy.length > 0 && (
        <div className="rounded-2xl bg-amber-400/10 p-3 ring-1 ring-amber-400/40">
          <p className="text-[12px] font-semibold text-amber-200">
            {isEnglish
              ? `${legacy.length} entries still use 4-3-3 slots (DM/LCM/RCM). They're shown as the 4-2-3-1 double pivot; the attacking-mid slot is empty.`
              : `4-3-3 자리(DM·LCM·RCM)로 저장된 ${legacy.length}명은 4-2-3-1 수비형 미드필더(L-DM·R-DM)로 보여요. 공격형 미드필더(AM)는 비어 있어요.`}
          </p>
          <button onClick={convertLegacy} className="mt-2 h-9 w-full rounded-xl gradient-pink text-[13px] font-black text-primary-foreground">
            {isEnglish ? "Save as 4-2-3-1" : "4-2-3-1로 정리해서 저장"}
          </button>
        </div>
      )}

      {DEPTH_POSITIONS.map((pos) => {
        const list = rows.filter((r) => r.position_code === pos.code);
        return (
          <div key={pos.code} className="surface rounded-2xl p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="rounded-md bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary">{pos.code}</span>
              <span className="text-xs text-muted-foreground">{isEnglish ? pos.en : pos.ko}</span>
            </div>

            <div className="space-y-1">
              {list.length === 0 && (
                <p className="text-[11px] text-muted-foreground">{isEnglish ? "TBD" : "미정"}</p>
              )}
              {list.map((r, i) => (
                <div key={r.id} className="flex items-center gap-2 rounded-lg bg-background px-2 py-1.5">
                  <span className="w-4 text-[10px] text-muted-foreground">{i + 1}</span>
                  <span className="flex-1 truncate text-xs font-medium text-foreground">
                    {players.find((p) => p.id === r.player_id)?.name ?? `#${r.player_id}`}
                  </span>
                  <button
                    onClick={() => moveUp(pos.code, r.id)}
                    disabled={i === 0}
                    className="text-muted-foreground disabled:opacity-30"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button onClick={() => remove(r.id)} className="text-muted-foreground hover:text-destructive">
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>

            {adding === pos.code ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {activePlayers
                  .filter((p) => !list.some((r) => r.player_id === p.id))
                  .map((p) => (
                    <button key={p.id} onClick={() => { add(pos.code, p.id); setAdding(null); }} className="rounded-lg bg-secondary/70 px-2 py-1 text-[11px] font-semibold active:scale-95">
                      + {p.name}
                    </button>
                  ))}
                <button onClick={() => setAdding(null)} className="rounded-lg px-2 py-1 text-[11px] font-bold text-muted-foreground">{isEnglish ? "Close" : "닫기"}</button>
              </div>
            ) : (
              <button onClick={() => setAdding(pos.code)} className="mt-2 flex h-8 w-full items-center justify-center rounded-lg border border-dashed border-primary/40 text-[11px] font-bold text-primary">
                {isEnglish ? "+ Add player" : "+ 선수 추가"}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default AdminSquadDepth;
