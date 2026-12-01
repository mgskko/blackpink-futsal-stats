import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, X } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import type { Player } from "@/hooks/useFutsalData";
import type { RatingGroup } from "@/lib/matchRating";
import type { AwardBreakdown } from "@/lib/potm";
import PlayerAvatar from "@/components/player/PlayerAvatar";
import RatingBadge from "@/components/player/RatingBadge";

export interface AwardRow {
  playerId: number;
  rank: number;
  eligible: boolean;
  score: number;
  rating: number;
  group: RatingGroup;
  apps: number;
  /** e.g. matches in the month, for "3/4경기" */
  appsOf?: number;
  goals: number;
  assists: number;
  margin: number;
  quarters: number;
  cleanQuarters: number;
  mom: number;
  potm?: number;
  breakdown: AwardBreakdown;
  note?: string;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  subtitle: string;
  rows: AwardRow[];
  players: Map<number, Player>;
  nameOf: (id: number) => string;
  isEn: boolean;
  accent: "amber" | "pink";
}

const POS: Record<RatingGroup, [string, string]> = { GK: ["골키퍼", "GK"], DF: ["수비", "DEF"], FB: ["풀백", "FB"], DM: ["수비형 미드", "DM"], MF: ["미드", "MID"], AM: ["공격형 미드", "AM"], W: ["윙", "W"], FW: ["공격", "FWD"] };
const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`);

/** Score components in display order, with colours that read on dark and light. */
const PARTS: { key: keyof AwardBreakdown; ko: string; en: string; color: string }[] = [
  { key: "rating", ko: "평점", en: "Rating", color: "#22c55e" },
  { key: "attack", ko: "공격", en: "Attack", color: "#f43f5e" },
  { key: "margin", ko: "마진", en: "Margin", color: "#3b82f6" },
  { key: "clean", ko: "무실점", en: "Clean", color: "#06b6d4" },
  { key: "quarters", ko: "출전", en: "Minutes", color: "#a3a3a3" },
  { key: "mom", ko: "MOM", en: "MOM", color: "#f59e0b" },
  { key: "potm", ko: "이달의 선수", en: "POTM", color: "#ec4899" },
  { key: "apps", ko: "출석", en: "Apps", color: "#8b5cf6" },
];

/** Bottom sheet with the full award table and a per-player score breakdown. */
export default function AwardRankingSheet({ open, onOpenChange, title, subtitle, rows, players, nameOf, isEn, accent }: Props) {
  const navigate = useNavigate();
  const L = (ko: string, en: string) => (isEn ? en : ko);
  const [expanded, setExpanded] = useState<number | null>(null);
  const max = Math.max(1, ...rows.map(r => PARTS.reduce((a, p) => a + Math.max(0, r.breakdown[p.key] ?? 0), 0)));
  const tone = accent === "amber" ? "text-amber-300" : "text-primary";

  return (
    <Sheet open={open} onOpenChange={v => { onOpenChange(v); if (!v) setExpanded(null); }}>
      <SheetContent side="bottom" className="mx-auto flex max-h-[88vh] max-w-lg flex-col rounded-t-3xl border-white/10 p-0 [&>button]:hidden">
        <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-muted" aria-hidden />
        <SheetHeader className="flex-row items-start justify-between space-y-0 px-5 pb-3 pt-3 text-left">
          <div className="min-w-0">
            <SheetTitle className={`text-[19px] font-black ${tone}`} style={{ fontFamily: "inherit" }}>{title}</SheetTitle>
            <SheetDescription className="mt-0.5 text-[11px]">{subtitle}</SheetDescription>
          </div>
          <button onClick={() => onOpenChange(false)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary" aria-label={L("닫기", "Close")}>
            <X size={16} />
          </button>
        </SheetHeader>

        {/* legend */}
        <div className="no-scrollbar flex shrink-0 gap-2.5 overflow-x-auto border-y border-white/[0.06] px-5 py-2">
          {PARTS.filter(p => rows.some(r => (r.breakdown[p.key] ?? 0) !== 0)).map(p => (
            <span key={p.key} className="flex shrink-0 items-center gap-1 text-[10px] font-semibold text-muted-foreground">
              <span className="h-2 w-2 rounded-sm" style={{ background: p.color }} /> {L(p.ko, p.en)}
            </span>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          {rows.map((r, i) => {
            const p = players.get(r.playerId);
            const isOpen = expanded === r.playerId;
            const first = r.eligible && r.rank === 1;
            return (
              <div key={r.playerId} className={`border-b border-white/[0.05] ${r.eligible ? "" : "opacity-55"} ${first ? "bg-gradient-to-r from-amber-400/10 to-transparent" : ""}`}>
                <button onClick={() => setExpanded(isOpen ? null : r.playerId)} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left">
                  <span className={`w-6 shrink-0 text-center font-num text-[13px] font-black ${first ? "text-amber-300" : "text-muted-foreground"}`}>
                    {r.eligible ? (first ? "🏆" : r.rank) : "–"}
                  </span>
                  {p && <PlayerAvatar player={p} size={34} />}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-bold">{nameOf(r.playerId)}</div>
                    <div className="truncate font-num text-[10px] text-muted-foreground">
                      {POS[r.group][isEn ? 1 : 0]} · {r.appsOf ? `${r.apps}/${r.appsOf}` : r.apps}{L("경기", " apps")} · ⚽{r.goals} 🅰{r.assists} · ±{signed(r.margin)}{r.mom ? ` · 👑${r.mom}` : ""}{r.potm ? ` · 📅${r.potm}` : ""}
                    </div>
                    {/* stacked score bar */}
                    <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-muted/60">
                      {PARTS.map(part => {
                        const v = Math.max(0, r.breakdown[part.key] ?? 0);
                        return v > 0 ? <motion.span key={part.key} style={{ background: part.color }} initial={{ width: 0 }} animate={{ width: `${(v / max) * 100}%` }} transition={{ delay: Math.min(i, 12) * 0.02 }} /> : null;
                      })}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className={`font-num text-[16px] font-black ${first ? "text-amber-300" : ""}`}>{r.score.toFixed(1)}</span>
                    {r.rating > 0 && <RatingBadge value={r.rating} size="sm" />}
                  </div>
                  <ChevronDown size={14} className={`shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <div className="mx-4 mb-3 rounded-2xl bg-black/20 p-3">
                        {r.note && <p className="mb-2 text-[11px] font-semibold text-amber-300">{r.note}</p>}
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                          {PARTS.filter(part => r.breakdown[part.key] != null).map(part => {
                            const v = r.breakdown[part.key] ?? 0;
                            return (
                              <div key={part.key} className="flex items-center justify-between text-[12px]">
                                <span className="flex items-center gap-1.5 text-muted-foreground">
                                  <span className="h-2 w-2 rounded-sm" style={{ background: part.color }} /> {L(part.ko, part.en)}
                                </span>
                                <span className={`font-num font-bold ${v < 0 ? "text-red-400" : v > 0 ? "" : "text-muted-foreground"}`}>{signed(Math.round(v * 10) / 10)}</span>
                              </div>
                            );
                          })}
                        </div>
                        <div className="mt-2 flex items-center justify-between border-t border-white/[0.06] pt-2 font-num text-[11px] text-muted-foreground">
                          <span>{r.quarters}{L("쿼터", "Q")} · {L("무실점", "clean")} {r.cleanQuarters}{L("쿼터", "Q")}</span>
                          <button onClick={() => navigate(`/player/${r.playerId}`)} className="font-bold text-primary">{L("선수 보기 →", "Profile →")}</button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
          {rows.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted-foreground">{L("기록이 없어요", "No data")}</p>}
        </div>
      </SheetContent>
    </Sheet>
  );
}
