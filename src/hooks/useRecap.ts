import { useMemo } from "react";
import { useAllFutsalData } from "@/hooks/useFutsalData";
import { useAllQuarters, useMomVotes } from "@/hooks/useSquadTable";
import { useKeyedOverrideMap } from "@/hooks/useMatchRatings";
import { officialMom } from "@/lib/potm";
import { buildRecap, yearMatches, type Recap } from "@/lib/recap";
import { localISODate } from "@/lib/utils";

/** The year a recap is for: this year from December, the year just gone until then. */
export function recapYear(now = new Date()): string {
  const y = now.getFullYear();
  return now.getMonth() >= 11 ? String(y) : String(y - 1);
}

/**
 * One member's year story. `enabled` is false until the story is actually about to be shown, so
 * opening the app never pays for the quarter log, the votes and the rating overrides.
 */
export function useRecap(
  playerId: number | null | undefined,
  year = recapYear(),
  enabled = true,
): { recap: Recap | null; isLoading: boolean } {
  const on = enabled && !!playerId;
  const data = useAllFutsalData();
  const { players, matches, teams, results, rosters, goalEvents, isLoading } = data;
  const { data: quarters = [], isLoading: qLoading } = useAllQuarters(on);
  const { data: votes = [] } = useMomVotes(on);
  const overrideKeyed = useKeyedOverrideMap(on);

  const recap = useMemo(() => {
    if (!on || !playerId || isLoading || qLoading || !players.length) return null;
    const today = localISODate();
    const momByMatch = new Map<number, number>();
    yearMatches(matches, year, today).forEach(m => {
      const { playerIds } = officialMom(m, players, teams, results, goalEvents, quarters, votes);
      // intrasquad games have one MOM per team; whoever is listed counts for that match
      playerIds.forEach(id => {
        if (id === playerId) momByMatch.set(m.id, id);
      });
      if (!momByMatch.has(m.id) && playerIds[0] != null) momByMatch.set(m.id, playerIds[0]);
    });
    return buildRecap({
      playerId,
      year,
      players,
      matches,
      teams,
      results,
      rosters,
      goalEvents,
      quarters,
      momByMatch,
      overrideKeyed,
      today,
    });
  }, [on, playerId, year, players, matches, teams, results, rosters, goalEvents, quarters, votes, overrideKeyed, isLoading, qLoading]);

  return { recap, isLoading: on && (isLoading || qLoading) };
}
