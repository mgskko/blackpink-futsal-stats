import { localISODate } from "@/lib/utils";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2, Plus, Coins } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAllFutsalData } from "@/hooks/useFutsalData";
import { useDisplayName } from "@/lib/displayName";
import { useFines, summarizeFines, FINE_AMOUNTS, FineType, fineLabel, formatKRW } from "@/hooks/useFines";
import { Input } from "@/components/ui/input";
import { Chip } from "@/components/admin/AdminStep";
import { toast } from "@/hooks/use-toast";

const TYPES: FineType[] = ["late", "no_show", "late_cancel"];

const AdminFines = () => {
  const { i18n } = useTranslation();
  const isEn = (i18n.language ?? i18n.resolvedLanguage ?? "ko").startsWith("en");
  const L = (ko: string, en: string) => (isEn ? en : ko);
  const displayName = useDisplayName();
  const { players } = useAllFutsalData();
  const { data: fines = [] } = useFines();
  const qc = useQueryClient();

  const activePlayers = players.filter(p => p.is_active);
  const [playerId, setPlayerId] = useState<string>("");
  const [fineType, setFineType] = useState<FineType>("late");
  const [matchDate, setMatchDate] = useState<string>(localISODate());
  const [amount, setAmount] = useState<string>(String(FINE_AMOUNTS.late));
  const [isWaived, setIsWaived] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<"unpaid" | "all" | "paid">("unpaid");

  const playerName = (id: number) => {
    const p = players.find(x => x.id === id);
    return p ? displayName(p) : `#${id}`;
  };

  const totals = useMemo(() => summarizeFines(fines), [fines]);
  const shown = fines.filter(f => (filter === "all" ? true : filter === "paid" ? f.is_paid : !f.is_paid && !f.is_waived));

  // 연간 1회 면제: 해당 선수의 올해 late_cancel 면제 사용 여부
  const waiverUsed = useMemo(() => {
    if (!playerId) return false;
    const year = (matchDate || "").slice(0, 4);
    return fines.some(f =>
      f.player_id === Number(playerId) &&
      f.fine_type === "late_cancel" &&
      f.is_waived &&
      (f.match_date ?? f.created_at).slice(0, 4) === year
    );
  }, [fines, playerId, matchDate]);

  const handleTypeChange = (t: FineType) => {
    setFineType(t);
    setAmount(String(FINE_AMOUNTS[t]));
    if (t !== "late_cancel") setIsWaived(false);
  };

  const refresh = () => qc.invalidateQueries({ queryKey: ["player_fines"] });

  const handleAdd = async () => {
    if (!playerId) {
      toast({ title: L("선수를 선택하세요", "Select a player"), variant: "destructive" });
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("player_fines").insert({
      player_id: Number(playerId),
      fine_type: fineType,
      amount: isWaived ? 0 : Number(amount) || 0,
      match_date: matchDate || null,
      is_waived: isWaived,
      note: note.trim() || null,
    });
    setSaving(false);
    if (error) {
      toast({ title: L("오류", "Error"), description: error.message, variant: "destructive" });
      return;
    }
    setNote("");
    setIsWaived(false);
    refresh();
    toast({ title: L("벌금이 부과되었습니다", "Fine recorded") });
  };

  const togglePaid = async (id: string, paid: boolean) => {
    const { error } = await supabase.from("player_fines").update({ is_paid: paid }).eq("id", id);
    if (error) toast({ title: L("오류", "Error"), description: error.message, variant: "destructive" });
    refresh();
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("player_fines").delete().eq("id", id);
    if (error) toast({ title: L("오류", "Error"), description: error.message, variant: "destructive" });
    refresh();
  };

  return (
    <div className="space-y-4 mt-4">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-2">
        <div className="surface rounded-2xl p-3 text-center">
          <div className="text-[10px] text-muted-foreground">{L("총 벌금", "Total Fines")}</div>
          <div className="text-sm font-bold text-primary">{formatKRW(totals.total, isEn)}</div>
        </div>
        <div className="surface rounded-2xl p-3 text-center">
          <div className="text-[10px] text-muted-foreground">{L("납부", "Paid")}</div>
          <div className="text-sm font-bold text-foreground">{formatKRW(totals.paid, isEn)}</div>
        </div>
        <div className="surface rounded-2xl p-3 text-center">
          <div className="text-[10px] text-muted-foreground">{L("미납", "Unpaid")}</div>
          <div className="text-sm font-bold text-destructive">{formatKRW(totals.unpaid, isEn)}</div>
        </div>
      </div>

      {/* Create */}
      <section className="surface space-y-3.5 rounded-2xl p-4">
        <div className="flex items-center gap-2 text-[15px] font-bold">
          <Coins size={16} className="text-primary" /> {L("벌금 부과", "Issue a Fine")}
        </div>

        <div>
          <p className="mb-1.5 text-[11px] font-bold text-muted-foreground">{L("선수", "Player")}</p>
          <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
            {activePlayers.map(p => (
              <Chip key={p.id} active={playerId === String(p.id)} onClick={() => setPlayerId(playerId === String(p.id) ? "" : String(p.id))}>{displayName(p)}</Chip>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[11px] font-bold text-muted-foreground">{L("사유", "Reason")}</p>
          <div className="grid grid-cols-3 gap-1.5">
            {TYPES.map(t => (
              <button
                key={t}
                onClick={() => handleTypeChange(t)}
                className={`rounded-xl px-2 py-2.5 text-center transition-all active:scale-95 ${fineType === t ? "gradient-pink text-primary-foreground shadow-lg shadow-primary/20" : "bg-secondary/50 ring-1 ring-border"}`}
              >
                <div className="text-[13px] font-bold">{fineLabel(t, isEn)}</div>
                <div className="font-num text-[11px] opacity-80">{formatKRW(FINE_AMOUNTS[t], isEn)}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-muted-foreground">{L("경기일", "Match date")}</span>
            <Input type="date" value={matchDate} onChange={e => setMatchDate(e.target.value)} className="h-11 bg-background/60" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-muted-foreground">{L("금액 (원)", "Amount")}</span>
            <Input type="number" inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value)} className="h-11 bg-background/60 font-num" />
          </label>
        </div>

        {fineType === "late_cancel" && (
          <button
            onClick={() => setIsWaived(w => !w)}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold ring-1 transition-colors ${isWaived ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/40" : "bg-secondary/40 ring-border"}`}
          >
            <span>
              {L("연간 1회 면제 적용", "Apply annual one-time waiver")}
              {waiverUsed && <span className="ml-1 text-[11px] text-destructive">{L("(올해 이미 사용)", "(already used this year)")}</span>}
            </span>
            <span className={`h-5 w-9 rounded-full p-0.5 transition-colors ${isWaived ? "bg-emerald-500" : "bg-muted"}`}>
              <span className={`block h-4 w-4 rounded-full bg-white transition-transform ${isWaived ? "translate-x-4" : ""}`} />
            </span>
          </button>
        )}

        <Input value={note} onChange={e => setNote(e.target.value)} placeholder={L("메모 (선택)", "Note (optional)")} className="h-10 bg-background/60" />

        <button onClick={handleAdd} disabled={saving || !playerId} className="flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl gradient-pink text-[14px] font-black text-primary-foreground shadow-lg shadow-primary/20 disabled:opacity-40">
          <Plus size={16} />
          {playerId ? `${playerName(Number(playerId))} · ${fineLabel(fineType, isEn)} ${formatKRW(isWaived ? 0 : Number(amount) || 0, isEn)}` : L("선수를 고르세요", "Pick a player")}
        </button>
      </section>

      {/* List */}
      <div className="segmented flex w-full">
        {([["unpaid", L("미납", "Unpaid")], ["all", L("전체", "All")], ["paid", L("납부", "Paid")]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} className={`flex-1 rounded-full py-2 text-[13px] font-bold transition-colors ${filter === k ? "gradient-pink text-primary-foreground" : "text-muted-foreground"}`}>
            {l} {k === "unpaid" ? fines.filter(f => !f.is_paid && !f.is_waived).length : k === "paid" ? fines.filter(f => f.is_paid).length : fines.length}
          </button>
        ))}
      </div>
      <div className="space-y-2">
        {shown.length === 0 && (
          <p className="rounded-2xl bg-black/10 py-8 text-center text-xs text-muted-foreground">{L("해당 내역이 없습니다", "Nothing here")}</p>
        )}
        {shown.map(f => (
          <div key={f.id} className="surface flex items-center justify-between gap-2 rounded-2xl py-2.5 pl-3.5 pr-1.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[14px] font-bold">
                {playerName(f.player_id)}
                <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">{fineLabel(f.fine_type, isEn)}</span>
                {f.is_waived && <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">{L("면제", "Waived")}</span>}
              </div>
              <div className="mt-0.5 truncate font-num text-[11px] text-muted-foreground">
                {f.match_date ?? f.created_at.slice(0, 10)} · {formatKRW(f.is_waived ? 0 : f.amount, isEn)}
                {f.note ? ` · ${f.note}` : ""}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              {!f.is_waived && (
                <button
                  onClick={() => togglePaid(f.id, !f.is_paid)}
                  className={`h-8 rounded-full px-3 text-[11px] font-black transition-colors active:scale-95 ${f.is_paid ? "bg-emerald-500/15 text-emerald-400" : "bg-destructive/15 text-destructive"}`}
                >
                  {f.is_paid ? L("✓ 납부", "✓ Paid") : L("미납", "Unpaid")}
                </button>
              )}
              <button onClick={() => remove(f.id)} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive" aria-label={L("삭제", "Delete")}>
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminFines;
