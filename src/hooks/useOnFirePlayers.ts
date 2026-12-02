import { useMemo } from "react";
import type { Match, Roster } from "@/hooks/useFutsalData";

export type FireTier = "none" | "warming" | "heating" | "onfire" | "legendary" | "godmode";

export interface FireInfo {
  tier: FireTier;
  streak: number;
}

export function getFireTier(streak: number): FireTier {
  if (streak >= 30) return "godmode";
  if (streak >= 10) return "legendary";
  if (streak >= 7) return "onfire";
  if (streak >= 5) return "heating";
  if (streak >= 3) return "warming";
  return "none";
}

/** Streak tiers: one accent style for all levels (the label and emoji tell them apart). */
export const FIRE_TIER_CONFIG: Record<Exclude<FireTier, "none">, {
  label: string;
  emoji: string;
  borderClass: string;
  cardClass: string;
  ringClass: string;
  textClass: string;
  bgClass: string;
}> = {
  warming: {
    label: "WARMING UP",
    emoji: "🟡",
    borderClass: "border-primary/40",
    cardClass: "",
    ringClass: "border-primary/60",
    textClass: "text-primary",
    bgClass: "border-primary/30 bg-primary/10",
  },
  heating: {
    label: "HEATING UP",
    emoji: "💎",
    borderClass: "border-primary/40",
    cardClass: "",
    ringClass: "border-primary/60",
    textClass: "text-primary",
    bgClass: "border-primary/30 bg-primary/10",
  },
  onfire: {
    label: "ON FIRE",
    emoji: "🔥",
    borderClass: "border-primary/40",
    cardClass: "",
    ringClass: "border-primary/60",
    textClass: "text-primary",
    bgClass: "border-primary/30 bg-primary/10",
  },
  legendary: {
    label: "LEGENDARY",
    emoji: "👑",
    borderClass: "border-primary/40",
    cardClass: "",
    ringClass: "border-primary/60",
    textClass: "text-primary",
    bgClass: "border-primary/30 bg-primary/10",
  },
  godmode: {
    label: "GOD MODE",
    emoji: "💫",
    borderClass: "border-primary/40",
    cardClass: "",
    ringClass: "border-primary/60",
    textClass: "text-primary",
    bgClass: "border-primary/30 bg-primary/10",
  },
};

export function useOnFirePlayers(matches: Match[], rosters?: Roster[]) {
  const fireMap = useMemo(() => {
    const map = new Map<number, FireInfo>();
    if (!rosters || rosters.length === 0 || matches.length === 0) return map;

    // Only consider matches that actually have rosters (completed matches)
    const matchIdsWithRosters = new Set(rosters.map(r => r.match_id));
    const sorted = [...matches]
      .filter(m => matchIdsWithRosters.has(m.id))
      .sort((a, b) => b.date.localeCompare(a.date));

    if (sorted.length === 0) return map;

    // Get all unique player IDs from rosters
    const allPlayerIds = new Set(rosters.map(r => r.player_id));

    allPlayerIds.forEach(playerId => {
      let streak = 0;
      for (const match of sorted) {
        const inRoster = rosters.some(r => r.match_id === match.id && r.player_id === playerId);
        if (inRoster) {
          streak++;
        } else {
          break; // streak broken
        }
      }
      const tier = getFireTier(streak);
      if (tier !== "none") {
        map.set(playerId, { tier, streak });
      }
    });

    return map;
  }, [matches, rosters]);

  return fireMap;
}
