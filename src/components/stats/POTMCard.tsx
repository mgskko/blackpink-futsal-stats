import { useMomVotes } from "@/hooks/useSquadTable";
import { computePOTMWinners } from "@/lib/potm";
import { localISODate } from "@/lib/utils";
import { useMemo, useRef } from "react";
import { motion } from "framer-motion";
import { User, Download, Trophy } from "lucide-react";
import html2canvas from "html2canvas";
import type { Player, Match, Roster, GoalEvent, MatchQuarter } from "@/hooks/useFutsalData";
import type { Team, Result } from "@/hooks/useFutsalData";
import { useTranslation } from "react-i18next";
import { getPlayerName } from "@/hooks/useFutsalData";

interface Props {
  players: Player[];
  matches: Match[];
  teams: Team[];
  results: Result[];
  rosters: Roster[];
  goalEvents: GoalEvent[];
  allQuarters: MatchQuarter[];
}

export default function POTMCard({ players, matches, teams, results, rosters, goalEvents, allQuarters }: Props) {
  const { i18n } = useTranslation();
  const lang = i18n.language ?? "ko";
  const isEn = lang.startsWith("en");
  const L = (ko: string, en: string) => (isEn ? en : ko);
  const cardRef = useRef<HTMLDivElement>(null);
  const { data: momVotes = [] } = useMomVotes();

  // Same rules as the honours archive (computePOTMWinners): last month's winner.
  const potm = useMemo(() => {
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prefix = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}`;
    const ids = new Set(matches.filter(m => m.date.startsWith(prefix) && m.date <= localISODate(now)).map(m => m.id));
    if (ids.size < 2) return null;
    const w = computePOTMWinners(
      players,
      matches.filter(m => ids.has(m.id)),
      teams,
      results,
      rosters.filter(r => ids.has(r.match_id)),
      goalEvents.filter(g => ids.has(g.match_id)),
      allQuarters.filter(q => ids.has(q.match_id)),
      momVotes.filter(v => ids.has(v.match_id)),
    ).find(x => x.prefix === prefix);
    return w ? { ...w, ap: w.goals + w.assists } : null;
  }, [players, matches, teams, results, rosters, goalEvents, allQuarters, momVotes]);

  const handleDownload = async () => {
    if (!cardRef.current) return;
    const canvas = await html2canvas(cardRef.current, { backgroundColor: null, scale: 2 });
    const link = document.createElement("a");
    link.download = `POTM_${potm?.year}_${potm?.month}.png`;
    link.href = canvas.toDataURL();
    link.click();
  };

  if (!potm) return null;

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
      <h3 className="mb-3 text-[15px] font-bold text-foreground flex items-center gap-2"><Trophy size={16} className="text-amber-400" /> {L("이달의 선수", "Player of the month")}</h3>
      <div ref={cardRef} className="relative rounded-xl border-2 border-yellow-500/50 bg-gradient-to-br from-yellow-900/30 via-amber-900/20 to-orange-900/30 p-5 overflow-hidden">
        {/* Gold shimmer overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-yellow-500/5 to-transparent animate-pulse pointer-events-none" />
        
        <div className="relative z-10">
          <div className="text-center mb-1">
            <span className="text-[10px] font-bold tracking-widest text-yellow-400/70">{isEn ? `${potm.year}.${String(potm.month).padStart(2, "0")}` : `${potm.year}년 ${potm.month}월`}</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="h-20 w-20 rounded-xl border-2 border-yellow-500/50 bg-secondary overflow-hidden shadow-lg shadow-yellow-500/10 flex-shrink-0">
              {potm.player.profile_image_url ? (
                <img src={potm.player.profile_image_url} alt={getPlayerName(players, potm.player.id, lang)} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center"><User size={32} className="text-yellow-500/50" /></div>
              )}
            </div>
            <div className="flex-1">
              <div className="font-display text-2xl text-yellow-400 tracking-wide">{getPlayerName(players, potm.player.id, lang)}</div>
              <div className="grid grid-cols-4 gap-2 mt-2">
                <div className="text-center">
                  <div className="font-display text-lg text-yellow-300">{potm.goals}</div>
                  <div className="text-[10px] text-yellow-500/60">{L("골", "G")}</div>
                </div>
                <div className="text-center">
                  <div className="font-display text-lg text-yellow-300">{potm.assists}</div>
                  <div className="text-[10px] text-yellow-500/60">{L("도움", "A")}</div>
                </div>
                <div className="text-center">
                  <div className="font-display text-lg text-yellow-300">{potm.appearances}</div>
                  <div className="text-[10px] text-yellow-500/60">{L("출전", "GP")}</div>
                </div>
                <div className="text-center">
                  <div className="font-display text-lg text-yellow-300">{potm.momCount}</div>
                  <div className="text-[10px] text-yellow-500/60">MOM</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <button onClick={handleDownload} className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-yellow-500/30 bg-yellow-500/5 py-2 text-xs font-bold text-yellow-400 transition-colors hover:bg-yellow-500/10">
        <Download size={14} /> {L("카드 이미지 저장", "Save Card Image")}
      </button>
    </motion.div>
  );
}
