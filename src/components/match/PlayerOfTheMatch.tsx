import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { RotateCw } from "lucide-react";
import type { Player } from "@/hooks/useFutsalData";
import type { MatchRatingDetail } from "@/lib/matchRating";
import PlayerAvatar from "@/components/player/PlayerAvatar";
import RatingBadge from "@/components/player/RatingBadge";

const GROUP_KO: Record<string, string> = { GK: "골키퍼", DF: "수비수", MF: "미드필더", W: "윙어", FW: "공격수" };

/**
 * FotMob "Player of the Match" card. Tap to flip it in 3D and see how the
 * rating was built (attack / on-pitch impact / defence / result).
 */
export default function PlayerOfTheMatch({ player, detail, name, teamLabel, isEn, onOpen }: { player: Player; detail?: MatchRatingDetail; name: string; teamLabel?: string; isEn: boolean; onOpen: () => void }) {
  const L = (ko: string, en: string) => (isEn ? en : ko);
  const [flipped, setFlipped] = useState(false);
  const reduce = useReducedMotion();
  const parts = detail
    ? [
        { k: L("공격", "Attack"), v: detail.attack },
        { k: L("영향력 (+/-)", "Impact (+/-)"), v: detail.impact },
        { k: L("수비", "Defence"), v: detail.defense },
        { k: L("팀 결과", "Result"), v: detail.teamMod },
      ]
    : [];
  const maxAbs = Math.max(0.5, ...parts.map(p => Math.abs(p.v)));

  const face = "absolute inset-0 overflow-hidden rounded-2xl [backface-visibility:hidden]";
  return (
    <div style={{ perspective: 1000 }} className="h-[108px]">
      <motion.div
        className="relative h-full w-full"
        style={{ transformStyle: "preserve-3d" }}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 160, damping: 18 }}
      >
        {/* front */}
        <button onClick={() => setFlipped(true)} className={`${face} surface flex items-center gap-3 p-4 text-left`} aria-label={L("평점 구성 보기", "Show rating breakdown")}>
          <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/25 blur-3xl" />
          <div className="relative">
            <PlayerAvatar player={player} size={56} ring />
            <span className="absolute -bottom-1 -right-1 text-lg">👑</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-black uppercase tracking-[0.14em] text-primary">
              {L("오늘의 선수", "Player of the Match")}{teamLabel ? ` · ${teamLabel}` : ""}
            </div>
            <div className="truncate text-[18px] font-extrabold">{name}</div>
            {detail && (
              <div className="mt-0.5 flex flex-wrap gap-x-2 font-num text-[11px] text-muted-foreground">
                <span>{isEn ? detail.group : GROUP_KO[detail.group] ?? detail.group}</span>
                {detail.goals > 0 && <span>⚽ {detail.goals}</span>}
                {detail.assists > 0 && <span>🅰 {detail.assists}</span>}
                <span>{detail.quartersPlayed}Q</span>
                {detail.cleanSheet && <span>🧤</span>}
              </div>
            )}
          </div>
          <div className="flex flex-col items-center gap-1">
            <RatingBadge value={detail?.rating ?? 0} size="lg" />
            <RotateCw size={11} className="text-muted-foreground" />
          </div>
        </button>

        {/* back: rating breakdown */}
        <div className={`${face} surface flex flex-col justify-center gap-1.5 px-4 py-3`} style={{ transform: "rotateY(180deg)" }}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold">{L("평점 구성", "Rating breakdown")} · {L("기준", "base")} {detail?.base.toFixed(2)}</span>
            <div className="flex gap-1.5">
              <button onClick={onOpen} className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary">{L("프로필", "Profile")}</button>
              <button onClick={() => setFlipped(false)} className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold">{L("닫기", "Back")}</button>
            </div>
          </div>
          {parts.map(p => (
            <div key={p.k} className="flex items-center gap-2 text-[11px]">
              <span className="w-20 shrink-0 text-muted-foreground">{p.k}</span>
              <div className="relative h-2 flex-1 rounded-full bg-muted">
                <span className="absolute inset-y-0 left-1/2 w-px bg-border" />
                <motion.span
                  className={`absolute inset-y-0 rounded-full ${p.v >= 0 ? "bg-win" : "bg-loss"}`}
                  initial={false}
                  animate={{ width: `${(Math.abs(p.v) / maxAbs) * 50}%`, left: p.v >= 0 ? "50%" : `${50 - (Math.abs(p.v) / maxAbs) * 50}%` }}
                />
              </div>
              <span className="w-10 text-right font-num font-bold">{p.v > 0 ? "+" : ""}{p.v.toFixed(2)}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
