import type { Player, Match, Roster, GoalEvent, MatchQuarter } from "@/hooks/useFutsalData";
import { getPlayerPosition, getPlayerTeamInLineup } from "@/hooks/useCourtStats";
import { sportOfMatch } from "@/lib/sport";
import { useTranslation } from "react-i18next";
import { translateTierLabel } from "@/lib/i18nBadges";

export type TierLevel = "worldclass" | "nationalAce" | "semipro" | "k5" | "amateur1" | "amateur3" | "morning" | "casual";

export interface TierInfo {
  level: TierLevel;
  label: string;
  emoji: string;
  colorClass: string;
  bgClass: string;
  borderClass: string;
  score: number;
}

/** One accent for the top tiers, neutral below — tiers read by label/emoji, not by a rainbow. */
export const TIER_CONFIG: Record<TierLevel, Omit<TierInfo, "score" | "level">> = {
  worldclass:  { label: "월드클래스",    emoji: "🏆", colorClass: "text-primary", bgClass: "bg-primary/15", borderClass: "border-primary/40" },
  nationalAce: { label: "국대급 에이스", emoji: "🌟", colorClass: "text-primary", bgClass: "bg-primary/15", borderClass: "border-primary/40" },
  semipro:     { label: "세미프로",       emoji: "💎", colorClass: "text-primary", bgClass: "bg-primary/15", borderClass: "border-primary/40" },
  k5:          { label: "K5 리거",        emoji: "🥇", colorClass: "text-foreground", bgClass: "bg-secondary", borderClass: "border-border" },
  amateur1:    { label: "아마추어 1부",   emoji: "🥈", colorClass: "text-foreground", bgClass: "bg-secondary", borderClass: "border-border" },
  amateur3:    { label: "아마추어 3부",   emoji: "🥉", colorClass: "text-foreground", bgClass: "bg-secondary", borderClass: "border-border" },
  morning:     { label: "조기축구",       emoji: "☀️", colorClass: "text-muted-foreground", bgClass: "bg-secondary/50", borderClass: "border-border" },
  casual:      { label: "동네축구",       emoji: "⚽", colorClass: "text-muted-foreground", bgClass: "bg-secondary/50", borderClass: "border-border" },
};

const TIER_DEFS = TIER_CONFIG;

/** Role weights for tier points (same direction as rating v4.1 and the awards). */
const TIER_POS = {
  attack: { FW: 1, MF: 1.15, DF: 1.3, GK: 1.5 },
  margin: { GK: 1.5, DF: 1.35, MF: 1, FW: 0.75 },
  clean: { GK: 3, DF: 2.5, MF: 1, FW: 0 },
} as const;

export function getPlayerTier(
  playerId: number,
  matches: Match[],
  rosters: Roster[],
  goalEvents: GoalEvent[],
  momVotes?: { match_id: number; voted_player_id: number }[],
  worstVotes?: { match_id: number; voted_player_id: number }[],
  allQuarters?: MatchQuarter[]
): TierInfo {
  const playerMatchIds = [...new Set(rosters.filter(r => r.player_id === playerId).map(r => r.match_id))];
  const sortedMatches = matches.filter(m => playerMatchIds.includes(m.id)).sort((a, b) => b.date.localeCompare(a.date));

  if (sortedMatches.length < 3) {
    return { level: "casual", score: 0, ...TIER_DEFS.casual };
  }

  let score = 0;

  // 1. Attendance: +1 per match appearance
  score += playerMatchIds.length;

  // 2. Per quarter on the pitch (rating v4.1 philosophy): attack points for every position,
  //    on-pitch margin and clean quarters weighted toward the back line. Football counts double.
  if (allQuarters) {
    const byId = new Map(matches.map(m => [m.id, m]));
    allQuarters.forEach(q => {
      if (!q.lineup) return;
      const pos = getPlayerPosition(q.lineup, playerId) as keyof typeof TIER_POS.attack | "BENCH" | null;
      if (!pos || pos === "BENCH" || !(pos in TIER_POS.attack)) return;
      const m = byId.get(q.match_id);
      const f = m && sportOfMatch(m) === "soccer" ? 2 : 1;
      const team = getPlayerTeamInLineup(q.lineup, playerId);
      const gf = team === "teamB" ? q.score_against || 0 : q.score_for || 0;
      const ga = team === "teamB" ? q.score_for || 0 : q.score_against || 0;
      const qGoals = goalEvents.filter(g => g.match_id === q.match_id && g.quarter === q.quarter && g.goal_player_id === playerId && !g.is_own_goal).length;
      const qAssists = goalEvents.filter(g => g.match_id === q.match_id && g.quarter === q.quarter && g.assist_player_id === playerId && !g.is_own_goal).length;
      score += (qGoals * 3 + qAssists * 2.5) * TIER_POS.attack[pos] * f;
      const margin = gf - ga;
      score += (margin > 0 ? 1 : margin < 0 ? -0.5 : 0) * TIER_POS.margin[pos] * f;
      if (ga === 0) score += TIER_POS.clean[pos];
    });
  } else {
    // Fallback: simple AP scoring
    const recent10 = sortedMatches.slice(0, 10);
    const r10Ids = new Set(recent10.map(m => m.id));
    const goals = goalEvents.filter(g => r10Ids.has(g.match_id) && g.goal_player_id === playerId && !g.is_own_goal).length;
    const assists = goalEvents.filter(g => r10Ids.has(g.match_id) && g.assist_player_id === playerId).length;
    score += (goals * 3 + assists * 2.5);
  }

  // 3. MOM: +5 per MOM selection
  if (momVotes) {
    const momCount = momVotes.filter(v => v.voted_player_id === playerId).length;
    score += momCount * 5;
  }

  // 4. Worst: -3 per worst vote
  if (worstVotes) {
    const worstCount = worstVotes.filter(v => v.voted_player_id === playerId).length;
    score -= worstCount * 3;
  }

  let level: TierLevel;
  if (score >= 200) level = "worldclass";
  else if (score >= 150) level = "nationalAce";
  else if (score >= 110) level = "semipro";
  else if (score >= 80) level = "k5";
  else if (score >= 55) level = "amateur1";
  else if (score >= 35) level = "amateur3";
  else if (score >= 18) level = "morning";
  else level = "casual";

  return { level, score: Math.round(score), ...TIER_DEFS[level] };
}

interface PlayerTierBadgeProps {
  tier: TierInfo;
  size?: "sm" | "md";
}

const PlayerTierBadge = ({ tier, size = "sm" }: PlayerTierBadgeProps) => {
  const { i18n } = useTranslation();
  const isEn = (i18n.language ?? i18n.resolvedLanguage ?? "ko").startsWith("en");
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${tier.bgClass} ${tier.borderClass} ${tier.colorClass}`}>
      <span>{tier.emoji}</span>
      <span>{translateTierLabel(tier.label, isEn)}</span>
      {size === "md" && <span className="opacity-60">({tier.score}pt)</span>}
    </span>
  );
};

export default PlayerTierBadge;
