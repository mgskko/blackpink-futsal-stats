import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowDownToLine, Wand2 } from "lucide-react";
import { Markings } from "@/components/match/FotmobPitch";
import {
  applyShape, defaultShape, getFormat, getSlot, getSlots, placePlayer, playersOnPitch, presetsFor, shapeOf, shapeSlotCodes,
  type SlotLineup,
} from "@/lib/positions";

export interface PoolPlayer {
  id: number;
  name: string;
  /** e.g. "B팀 출전 중" — shown under the name in the tray */
  note?: string;
}

interface Props {
  lineup: SlotLineup;
  pool: PoolPlayer[];
  formatCode: string;
  onChange: (next: SlotLineup, takenId?: number) => void;
  kit?: "pink" | "sky" | "orange";
}

const KIT = {
  pink: "linear-gradient(160deg, hsl(330 95% 66%), hsl(330 75% 42%))",
  sky: "linear-gradient(160deg, hsl(205 90% 60%), hsl(215 70% 38%))",
  orange: "linear-gradient(160deg, hsl(28 95% 60%), hsl(18 80% 42%))",
};
const ROLE_RING: Record<string, string> = { GK: "ring-amber-300", DF: "ring-sky-300", MF: "ring-emerald-300", FW: "ring-rose-300" };

type Pick = { kind: "slot"; code: string } | { kind: "player"; id: number } | null;

/**
 * Tap-to-place lineup editor: choosing a spot on the pitch sets the role *and* the detailed position
 * in one go. Tap a spot then a player (or a player then a spot); tapping another placed player swaps.
 */
export default function LineupPitchEditor({ lineup, pool, formatCode, onChange, kit = "pink" }: Props) {
  const [pick, setPick] = useState<Pick>(null);
  const fmt = getFormat(formatCode);
  const slots = getSlots(formatCode);
  const nameOf = (id: number) => pool.find(p => p.id === id)?.name ?? `#${id}`;
  const occupant = (code: string) => Object.keys(lineup.slots).find(pid => lineup.slots[pid] === code);
  const placedCount = Object.keys(lineup.slots).length;
  const target = playersOnPitch(formatCode);
  const shape = shapeOf(lineup.slots, formatCode);

  const outfieldTarget = target - 1;
  const presets = useMemo(() => presetsFor(formatCode, outfieldTarget), [formatCode, outfieldTarget]);
  const def = defaultShape(formatCode);
  const [hintShape, setHintShape] = useState<string | null>(def && presets.some(p => p.name === def) ? def : null);
  // the shape on the pitch wins over the remembered hint once it is a known preset
  const activeShape = presets.some(p => p.name === shape) && placedCount >= target ? shape : hintShape;
  const hinted = useMemo(() => new Set(activeShape ? shapeSlotCodes(formatCode, activeShape) : []), [activeShape, formatCode]);
  const [showAll, setShowAll] = useState(false);
  // the club's shape is fixed (4-2-3-1 in 11-a-side); other shapes stay one tap away
  const [otherShapes, setOtherShapes] = useState(false);
  const shownPresets = def && !otherShapes ? presets.filter(p => p.name === def || p.name === activeShape) : presets;

  const tray = pool.filter(p => !lineup.slots[String(p.id)]);

  const place = (pid: number, code: string | null) => {
    const fromOutside = !lineup.slots[String(pid)] && !lineup.bench.includes(pid);
    onChange(placePlayer(lineup, pid, code), fromOutside ? pid : undefined);
    setPick(null);
  };

  const tapSlot = (code: string) => {
    const occ = occupant(code);
    if (pick?.kind === "player") return place(pick.id, code);
    if (pick?.kind === "slot") {
      if (pick.code === code) return setPick(null);
      // move/swap between two spots
      const from = occupant(pick.code);
      if (from) return place(Number(from), code);
      if (occ) return place(Number(occ), pick.code);
      return setPick({ kind: "slot", code });
    }
    setPick(occ ? { kind: "player", id: Number(occ) } : { kind: "slot", code });
  };

  const tapTray = (pid: number) => {
    if (pick?.kind === "slot") return place(pid, pick.code);
    setPick(pick?.kind === "player" && pick.id === pid ? null : { kind: "player", id: pid });
  };

  /** Fill the empty spots of a shape with the bench, in order. */
  const fillShape = (preset: string) => {
    let next = applyShape(lineup, formatCode, preset);
    const free = shapeSlotCodes(formatCode, preset).filter(c => !Object.values(next.slots).includes(c));
    const waiting = pool.filter(p => !next.slots[String(p.id)] && !p.note).map(p => p.id);
    free.forEach((c, i) => { if (waiting[i] != null) next = placePlayer(next, waiting[i], c); });
    onChange(next);
    setHintShape(preset);
    setPick(null);
  };

  const pickedId = pick?.kind === "player" ? pick.id : null;
  const pickedCode = pick?.kind === "slot" ? pick.code : pickedId != null ? lineup.slots[String(pickedId)] : null;
  const help =
    pick?.kind === "slot"
      ? `${getSlot(pick.code, formatCode)?.ko ?? pick.code} 자리에 넣을 선수를 아래에서 탭하세요`
      : pickedId != null
        ? `${nameOf(pickedId)} → 옮길 자리를 탭하세요 (다른 선수를 탭하면 자리 교체)`
        : "자리를 탭하고 선수를 고르세요. 자리가 곧 세부 포지션입니다.";

  return (
    <div className="space-y-2.5">
      {/* formation shortcuts */}
      {presets.length > 0 && (
        <div className="no-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto px-1">
          <span className="flex shrink-0 items-center gap-1 text-[11px] font-bold text-muted-foreground"><Wand2 size={12} /> 포메이션</span>
          {shownPresets.map(p => (
            <button
              key={p.name}
              onClick={() => fillShape(p.name)}
              className={`shrink-0 rounded-full px-3 py-1.5 font-num text-[12px] font-black transition-colors active:scale-95 ${
                activeShape === p.name ? "gradient-pink text-primary-foreground" : "bg-secondary/70 text-foreground/80"
              }`}
            >
              {p.name}
            </button>
          ))}
          {def && presets.length > 1 && (
            <button onClick={() => setOtherShapes(v => !v)} className="shrink-0 rounded-full px-2.5 py-1.5 text-[11px] font-bold text-muted-foreground">
              {otherShapes ? "기본만" : "다른 포메이션"}
            </button>
          )}
        </div>
      )}

      {placedCount === 0 && def && pool.some(p => !p.note) && (
        <button
          onClick={() => fillShape(def)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl gradient-pink py-3 text-[14px] font-black text-primary-foreground shadow-lg shadow-primary/25 active:scale-[0.98]"
        >
          <Wand2 size={15} /> {def}로 자동 배치
          <span className="text-[11px] font-semibold opacity-80">벤치 순서대로</span>
        </button>
      )}

      {/* pitch */}
      <div
        className="relative mx-auto w-full overflow-hidden rounded-2xl"
        style={{
          aspectRatio: fmt.sport === "soccer" ? "68 / 92" : "25 / 34",
          backgroundColor: "#1c4a33",
          backgroundImage: [
            "radial-gradient(120% 70% at 50% 50%, rgba(255,255,255,0.06), transparent 70%)",
            "repeating-linear-gradient(180deg, rgba(255,255,255,0.035) 0 8.33%, rgba(0,0,0,0.035) 8.33% 16.66%)",
            "linear-gradient(180deg, #1f5238, #18412d)",
          ].join(","),
          boxShadow: "inset 0 0 60px rgba(0,0,0,0.35)",
        }}
      >
        <Markings sport={fmt.sport} />
        <span className="absolute left-2 top-2 rounded-md bg-black/45 px-1.5 py-0.5 font-num text-[11px] font-bold text-white backdrop-blur-sm">
          {placedCount}/{target}명 · {placedCount > 1 ? shape : activeShape ?? "-"}
        </span>
        {slots.length > target && (
          <button
            onClick={() => setShowAll(v => !v)}
            className="absolute right-2 top-2 z-10 rounded-md bg-black/45 px-1.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm"
          >
            {showAll ? "포메이션 자리만" : "모든 자리 보기"}
          </button>
        )}
        {slots.map(sl => {
          const occ = occupant(sl.code);
          const isPicked = pickedCode === sl.code;
          // FotMob-style: only the formation's spots are drawn; the rest stay as small dots
          const minor = !occ && !isPicked && hinted.size > 0 && !hinted.has(sl.code) && !showAll;
          const x = Math.min(91, Math.max(9, sl.x));
          const y = Math.min(93, Math.max(7, sl.y));
          return (
            <button
              key={sl.code}
              onClick={() => tapSlot(sl.code)}
              className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
              style={{ left: `${x}%`, top: `${y}%`, zIndex: isPicked ? 5 : occ ? 3 : 1 }}
              aria-label={`${sl.ko}${occ ? ` · ${nameOf(Number(occ))}` : ""}`}
            >
              {minor ? (
                <span className="flex h-7 w-7 items-center justify-center" aria-hidden>
                  <span className="h-2 w-2 rounded-full bg-white/25" />
                </span>
              ) : occ ? (
                <motion.span
                  layoutId={`tok-${occ}`}
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-[9px] font-black tracking-tight text-white shadow-lg ring-2 ${isPicked ? "ring-white scale-110" : ROLE_RING[sl.role]}`}
                  style={{ background: KIT[kit] }}
                >
                  {sl.code}
                </motion.span>
              ) : (
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-dashed text-[8px] font-black tracking-tight transition-colors ${
                    isPicked ? "border-white bg-white/25 text-white" : hinted.has(sl.code) ? "border-white/70 bg-white/10 text-white/90" : "border-white/30 text-white/55"
                  }`}
                >
                  {sl.code}
                </span>
              )}
              {!minor && <span
                className={`mt-0.5 max-w-[4.8rem] truncate rounded px-1 text-[10px] font-bold leading-tight ${
                  occ ? "bg-black/55 text-white" : "text-white/50"
                }`}
              >
                {occ ? nameOf(Number(occ)) : sl.ko.replace("좌측 ", "좌 ").replace("우측 ", "우 ").replace(" 미드필더", " 미드")}
              </span>}
            </button>
          );
        })}
      </div>

      <p className={`text-center text-[11px] ${pick ? "font-bold text-primary" : "text-muted-foreground"}`}>{help}</p>

      {/* tray: bench / not yet placed */}
      <div className="rounded-2xl bg-background/40 p-2.5 ring-1 ring-white/[0.06]">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-bold text-muted-foreground">벤치 · 대기 ({tray.length})</span>
          {pickedId != null && lineup.slots[String(pickedId)] && (
            <button onClick={() => place(pickedId, null)} className="flex items-center gap-1 rounded-full bg-foreground px-2.5 py-1 text-[11px] font-bold text-background">
              <ArrowDownToLine size={11} /> {nameOf(pickedId)} 벤치로
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {tray.map(p => (
            <button
              key={p.id}
              onClick={() => tapTray(p.id)}
              className={`min-h-9 rounded-xl px-3 py-1.5 text-left text-[13px] font-semibold transition-all active:scale-95 ${
                pickedId === p.id ? "gradient-pink text-primary-foreground" : p.note ? "bg-secondary/30 text-muted-foreground" : "bg-secondary/70 text-foreground"
              }`}
            >
              {p.name}
              {p.note && <span className="block text-[9px] font-bold opacity-80">{p.note}</span>}
            </button>
          ))}
          {tray.length === 0 && <span className="text-[11px] text-muted-foreground">모두 출전 중</span>}
        </div>
      </div>
    </div>
  );
}
