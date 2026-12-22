import { localISODate } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Player { id: number; name: string; name_en?: string | null; is_active: boolean; is_member?: boolean; is_guest?: boolean; join_date: string; back_number: number | null; profile_image_url: string | null; age?: number | null; birth_year?: number | null; pref_positions?: string | null; sub_positions?: string | null; note?: string | null; }
export interface Venue { id: number; name: string; }
export interface Match { id: number; date: string; venue_id: number; match_type: string; is_custom: boolean; has_detail_log: boolean; youtube_link: string | null; sub_venue?: string | null; match_format?: string | null; }
export interface Team { id: number; match_id: number; name: string; is_ours: boolean; original_age_desc: string | null; age_category: string | null; }
export interface Result { id: number; team_id: number; match_id: number; result: string; score_for: number | null; score_against: number | null; }
export interface Roster { id: number; match_id: number; team_id: number; player_id: number; goals: number; assists: number; }
export interface GoalEvent { id: number; match_id: number; team_id: number; quarter: number; goal_player_id: number | null; assist_player_id: number | null; is_own_goal: boolean; video_timestamp: string | null; assist_type: string | null; goal_type: string | null; build_up_process: string | null; }
export interface MatchQuarter { id: number; match_id: number; quarter: number; score_for: number; score_against: number; lineup: any; }

const PAGE = 1000;

/**
 * Whole table, ordered by id so pages never overlap or skip rows.
 * The first page also returns the row count, so any further pages load in parallel
 * instead of one round trip after another.
 */
/** A request that never answers must fail, not hold the screen for ever. */
const REQUEST_TIMEOUT_MS = 10_000;
type Answer = { data: unknown; error: unknown; count?: number | null };
const withTimeout = (q: { abortSignal: (s: AbortSignal) => PromiseLike<Answer> }): PromiseLike<Answer> =>
  q.abortSignal(AbortSignal.timeout(REQUEST_TIMEOUT_MS));

async function fetchAll<T>(table: string): Promise<T[]> {
  // No exact count on the first page: every club table fits in one page, and asking the database to
  // count all rows of every table on each launch is work nobody reads.
  const first = await withTimeout((supabase as any).from(table).select("*").order("id").range(0, PAGE - 1));
  if (first.error) throw first.error;
  const rows = (first.data ?? []) as T[];
  if (rows.length < PAGE) return rows;
  // a full page means there may be more: now it is worth asking how many
  const counted = await withTimeout((supabase as any).from(table).select("id", { count: "exact", head: true }));
  const total: number = counted.count ?? rows.length;
  if (total <= PAGE) return rows;
  const rest = await Promise.all(
    Array.from({ length: Math.ceil(total / PAGE) - 1 }, (_, i) =>
      withTimeout((supabase as any).from(table).select("*").order("id").range((i + 1) * PAGE, (i + 2) * PAGE - 1)),
    ),
  );
  for (const r of rest) {
    if (r.error) throw r.error;
    rows.push(...((r.data ?? []) as T[]));
  }
  return rows;
}

// ─── Instant app start: keep the last copy of the club tables on the device ───
// On launch the app renders straight from this copy, then refreshes in the background
// (the copy is marked with its save time, so React Query refetches it right away).
const CACHE_VERSION = 1;
const cacheKey = (table: string) => `bfc:table:${table}`;
const boot = new Map<string, { data: unknown; savedAt: number } | null>();

function readTableCache<T>(table: string): { data: T[]; savedAt: number } | undefined {
  if (!boot.has(table)) {
    let hit: { data: unknown; savedAt: number } | null = null;
    try {
      const raw = localStorage.getItem(cacheKey(table));
      if (raw) {
        const parsed = JSON.parse(raw) as { v: number; t: number; d: unknown };
        if (parsed.v === CACHE_VERSION && Array.isArray(parsed.d)) hit = { data: parsed.d, savedAt: parsed.t };
      }
    } catch {
      hit = null;
    }
    boot.set(table, hit);
  }
  return (boot.get(table) ?? undefined) as { data: T[]; savedAt: number } | undefined;
}

function writeTableCache(table: string, data: unknown[]) {
  try {
    localStorage.setItem(cacheKey(table), JSON.stringify({ v: CACHE_VERSION, t: Date.now(), d: data }));
  } catch {
    /* storage full or blocked: the app still works, it just loads from the network next time */
  }
}

// ─── One request for the whole club, not one per table ───────────────────────
// Every request to the database costs about the same second whatever it asks for — a 23-row table
// is as slow as a 648-row one — and holds a connection while it waits. Eight of them on each launch
// is what used to exhaust the pool and answer "데이터베이스 연결 시간 초과". These two functions
// return the same rows in one round trip each, so a launch opens two connections instead of eight.
// They run as the caller, so everyone still reads exactly what they are allowed to read.

type Bundle = "core" | "rest";
const RPC_OF = { core: "club_core", rest: "club_rest" } as const;
/** Which bundle each table arrives in. A table that is in neither is fetched on its own. */
const BUNDLE_OF: Record<string, Bundle> = {
  matches: "core",
  teams: "core",
  results: "core",
  venues: "core",
  players: "rest",
  rosters: "rest",
  goal_events: "rest",
  match_quarters: "rest",
};
type BundleRows = Record<string, unknown[]>;

/**
 * index.html starts the core bundle downloading before this file has even parsed, which on a phone
 * saves about a second. Anything unexpected falls through to a normal request.
 */
function takePrefetched(bundle: Bundle): Promise<BundleRows | null> | null {
  const store = (window as Window & { __bfcPrefetch?: Record<string, Promise<unknown>> }).__bfcPrefetch;
  const p = store?.[bundle];
  if (!p) return null;
  delete store[bundle];
  return p.then(d => (d && typeof d === "object" && !Array.isArray(d) ? (d as BundleRows) : null)).catch(() => null);
}

// A reader who may not read one of a bundle's tables is refused the whole bundle — a signed-out
// visitor and the squad list, today. Asking again on every screen would cost them a wasted round
// trip each time, so the first refusal stands for this visit and they go straight to the tables
// they may read. A timeout is not a refusal: the database may well answer the next request.
const refused = new Set<Bundle>();

async function callBundle(bundle: Bundle): Promise<BundleRows | null> {
  if (refused.has(bundle)) return null;
  try {
    const { data, error } = await withTimeout(supabase.rpc(RPC_OF[bundle]));
    if (error) {
      const code = (error as { code?: string }).code;
      if (code === "42501" || code === "PGRST301") refused.add(bundle);
      return null;
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    return data as BundleRows;
  } catch {
    return null; // a timeout: the caller asks for the tables one by one instead
  }
}

// The tables of one bundle all mount in the same tick, so they share a single call. The hold is
// deliberately short: a later refresh must ask the database again rather than replay this answer.
const BUNDLE_SHARE_MS = 2_000;
const inFlight = new Map<Bundle, { at: number; rows: Promise<BundleRows | null> }>();

function loadBundle(bundle: Bundle): Promise<BundleRows | null> {
  const held = inFlight.get(bundle);
  if (held && Date.now() - held.at < BUNDLE_SHARE_MS) return held.rows;
  const early = takePrefetched(bundle);
  const rows = early ? early.then(d => d ?? callBundle(bundle)) : callBundle(bundle);
  inFlight.set(bundle, { at: Date.now(), rows });
  return rows;
}

/** This table's rows out of its bundle, or null if the bundle is unavailable to this reader. */
async function takeBundled<T>(table: string): Promise<T[] | null> {
  const bundle = BUNDLE_OF[table];
  if (!bundle) return null;
  const rows = (await loadBundle(bundle))?.[table];
  return Array.isArray(rows) ? (rows as T[]) : null;
}

/**
 * One club table, kept on the device: the saved copy renders at once and is refreshed behind it.
 * `enabled: false` keeps a heavy table (the quarter log) off screens that never read it — including
 * the cost of parsing its saved copy.
 */
export function useTable<T>(table: string, enabled = true) {
  const cached = enabled ? readTableCache<T>(table) : undefined;
  return useQuery({
    enabled,
    queryKey: [table],
    queryFn: async () => {
      const data = (await takeBundled<T>(table)) ?? (await fetchAll<T>(table));
      writeTableCache(table, data);
      return data;
    },
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.savedAt,
  });
}

export function usePlayers() {
  return useTable<Player>("players");
}
export function useVenues() {
  return useTable<Venue>("venues");
}
export function useMatches() {
  return useTable<Match>("matches");
}
export function useTeams() {
  return useTable<Team>("teams");
}
export function useResults() {
  return useTable<Result>("results");
}
export function useRosters() {
  return useTable<Roster>("rosters");
}
export function useGoalEvents() {
  return useTable<GoalEvent>("goal_events");
}

export function useMatchQuarters(matchId: number) {
  return useQuery({
    queryKey: ["match_quarters", matchId],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("match_quarters").select("*").eq("match_id", matchId).order("quarter");
      if (error) throw error;
      return (data ?? []) as MatchQuarter[];
    },
    enabled: !!matchId,
  });
}

export function useAllFutsalData() {
  const players = usePlayers();
  const venues = useVenues();
  const matches = useMatches();
  const teams = useTeams();
  const results = useResults();
  const rosters = useRosters();
  const goalEvents = useGoalEvents();

  // the match list only needs the fixtures and the scoreline, so it must not wait for the rest
  const coreLoading = matches.isLoading || teams.isLoading || results.isLoading || venues.isLoading;
  // nothing to show and the database did not answer: the screen says so rather than spinning
  const coreFailed = !matches.data?.length && (matches.isError || teams.isError || results.isError);
  const retryCore = () => {
    void matches.refetch();
    void teams.refetch();
    void results.refetch();
    void venues.refetch();
  };
  const isLoading = coreLoading || players.isLoading || rosters.isLoading || goalEvents.isLoading;

  return {
    players: players.data ?? [],
    venues: venues.data ?? [],
    matches: matches.data ?? [],
    teams: teams.data ?? [],
    results: results.data ?? [],
    rosters: rosters.data ?? [],
    goalEvents: goalEvents.data ?? [],
    isLoading,
    coreLoading,
    coreFailed,
    retryCore,
  };
}

// ─── CORE FIX: Non-duplicating AP computation ───
// For matches with has_detail_log=true, use goal_events only.
// For matches without, use rosters only.
export function computeNonDuplicatedAP(
  playerId: number,
  matches: Match[],
  rosters: Roster[],
  goalEvents: GoalEvent[],
  filterMatchIds?: Set<number>
): { goals: number; assists: number } {
  let goals = 0, assists = 0;
  const detailMatchIds = new Set(matches.filter(m => m.has_detail_log && (!filterMatchIds || filterMatchIds.has(m.id))).map(m => m.id));
  const nonDetailMatchIds = new Set(matches.filter(m => !m.has_detail_log && (!filterMatchIds || filterMatchIds.has(m.id))).map(m => m.id));

  // From goal_events (only for detail_log matches)
  goalEvents.forEach(g => {
    if (!detailMatchIds.has(g.match_id)) return;
    if (filterMatchIds && !filterMatchIds.has(g.match_id)) return;
    if (g.goal_player_id === playerId && !g.is_own_goal) goals++;
    if (g.assist_player_id === playerId) assists++;
  });

  // From rosters (only for NON-detail_log matches)
  rosters.forEach(r => {
    if (r.player_id !== playerId) return;
    if (!nonDetailMatchIds.has(r.match_id)) return;
    if (filterMatchIds && !filterMatchIds.has(r.match_id)) return;
    goals += r.goals || 0;
    assists += r.assists || 0;
  });

  return { goals, assists };
}

// Per-match AP (non-duplicated)
export function computeMatchAP(
  playerId: number,
  match: Match,
  rosters: Roster[],
  goalEvents: GoalEvent[]
): { goals: number; assists: number } {
  if (match.has_detail_log) {
    const g = goalEvents.filter(e => e.match_id === match.id && e.goal_player_id === playerId && !e.is_own_goal).length;
    const a = goalEvents.filter(e => e.match_id === match.id && e.assist_player_id === playerId).length;
    return { goals: g, assists: a };
  } else {
    const r = rosters.find(r => r.match_id === match.id && r.player_id === playerId);
    return { goals: r?.goals || 0, assists: r?.assists || 0 };
  }
}

// Helper functions. `lang` is optional — when the active app language starts with
// "en" the English-only display name (name_en) is returned when populated.
export function getPlayerName(players: Player[], id: number, lang?: string): string {
  const p = players.find(pp => pp.id === id);
  if (!p) return lang?.startsWith("en") ? `Player #${id}` : `선수#${id}`;
  if (lang?.startsWith("en")) {
    if (p.name_en && p.name_en.trim()) return p.name_en;
    // Well-known guests: 용병1 → Guest 1
    const guestMatch = p.name.match(/^용병(\d+)$/);
    if (guestMatch) return `Guest ${guestMatch[1]}`;
  }
  return p.name;
}

export function getVenueName(venues: Venue[], id: number): string {
  return venues.find(v => v.id === id)?.name ?? "미정";
}

export function getMatchResult(teams: Team[], results: Result[], matchId: number) {
  const matchTeams = teams.filter(t => t.match_id === matchId);
  const ourTeam = matchTeams.find(t => t.is_ours && t.name === "버니즈") || matchTeams.find(t => t.is_ours);
  const opponentTeam = matchTeams.find(t => !t.is_ours) || matchTeams.find(t => t.id !== ourTeam?.id);
  if (!ourTeam || !opponentTeam) return null;

  const ourResult = results.find(r => r.team_id === ourTeam.id && r.match_id === matchId);
  const opponentResult = results.find(r => r.team_id === opponentTeam.id && r.match_id === matchId);
  if (!ourResult || !opponentResult) return null;

  return { ourTeam, opponentTeam, ourResult, opponentResult };
}

/** Our side and the opponent for a match, whether or not a result was recorded yet. */
/**
 * Own goals come in two kinds:
 *  - our own goal:      is_own_goal + goal_player_id = our player (a goal conceded)
 *  - opponent own goal: is_own_goal + goal_player_id = null      (a goal FOR the team in team_id)
 */
export const isOpponentOwnGoal = (g: Pick<GoalEvent, "is_own_goal" | "goal_player_id">) => g.is_own_goal && !g.goal_player_id;
export const isOurOwnGoal = (g: Pick<GoalEvent, "is_own_goal" | "goal_player_id">) => g.is_own_goal && !!g.goal_player_id;
/** True when this event put a goal on the board for team `teamIds` (in non-intrasquad logs). */
export const countsForUs = (g: Pick<GoalEvent, "is_own_goal" | "goal_player_id" | "team_id">, ourTeamIds: Set<number>) =>
  isOpponentOwnGoal(g) ? ourTeamIds.has(g.team_id) : !g.is_own_goal && ourTeamIds.has(g.team_id);

export function getMatchSides(teams: Team[], matchId: number) {
  const matchTeams = teams.filter(t => t.match_id === matchId);
  const ourTeam = matchTeams.find(t => t.is_ours && t.name === "버니즈") || matchTeams.find(t => t.is_ours);
  const opponentTeam = matchTeams.find(t => !t.is_ours) || matchTeams.find(t => t.id !== ourTeam?.id);
  return { ourTeam, opponentTeam };
}

export function getMatchTeams(teams: Team[], matchId: number): Team[] {
  return teams.filter(t => t.match_id === matchId);
}

export function getMatchRoster(rosters: Roster[], matchId: number): Roster[] {
  return rosters.filter(r => r.match_id === matchId);
}

export function getMatchGoalEvents(goalEvents: GoalEvent[], matchId: number): GoalEvent[] {
  return goalEvents.filter(g => g.match_id === matchId);
}

export function getPlayerStats(players: Player[], matches: Match[], teams: Team[], results: Result[], rosters: Roster[], goalEvents: GoalEvent[], playerId: number) {
  const today = localISODate();
  // Filter out scheduled (future) matches from stat calculations
  const playedMatches = matches.filter(m => m.date <= today);
  const playedMatchIds = new Set(playedMatches.map(m => m.id));

  const { goals, assists } = computeNonDuplicatedAP(playerId, playedMatches, rosters.filter(r => playedMatchIds.has(r.match_id)), goalEvents.filter(g => playedMatchIds.has(g.match_id)));
  const appearances = [...new Set(rosters.filter(r => r.player_id === playerId && playedMatchIds.has(r.match_id)).map(r => r.match_id))].length;

  const playerRosters = rosters.filter(r => r.player_id === playerId && playedMatchIds.has(r.match_id));
  let wins = 0, losses = 0, draws = 0;

  const matchIds = [...new Set(playerRosters.map(r => r.match_id))];
  matchIds.forEach(matchId => {
    // Use only ONE team per match (the team the player is rostered on)
    const playerTeamIds = [...new Set(playerRosters.filter(r => r.match_id === matchId).map(r => r.team_id))];
    playerTeamIds.forEach(teamId => {
      const result = results.find(r => r.team_id === teamId && r.match_id === matchId);
      if (result) {
        if (result.result === "승") wins++;
        else if (result.result === "패") losses++;
        else if (result.result === "무") draws++;
        // Skip other/empty result values (scheduled matches)
      }
    });
  });

  const totalGames = wins + losses + draws;
  const winRate = totalGames > 0 ? Math.round((wins / totalGames) * 100) : 0;

  return { goals, assists, attackPoints: goals + assists, appearances, wins, losses, draws, winRate };
}

export function getPlayerBestAPMatch(matches: Match[], rosters: Roster[], goalEvents: GoalEvent[], playerId: number) {
  const playerMatchIds = [...new Set(rosters.filter(r => r.player_id === playerId).map(r => r.match_id))];
  let best: { matchId: number; goals: number; assists: number; ap: number; date: string } | null = null;

  playerMatchIds.forEach(matchId => {
    const match = matches.find(m => m.id === matchId);
    if (!match) return;
    const { goals: g, assists: a } = computeMatchAP(playerId, match, rosters, goalEvents);
    const ap = g + a;
    if (!best || ap > best.ap) {
      best = { matchId, goals: g, assists: a, ap, date: match.date };
    }
  });
  return best;
}

export function getPlayerAssistGiven(goalEvents: GoalEvent[], playerId: number, topN = 7) {
  const map = new Map<number, number>();
  goalEvents.forEach(g => {
    if (g.assist_player_id === playerId && g.goal_player_id && !g.is_own_goal) {
      map.set(g.goal_player_id, (map.get(g.goal_player_id) || 0) + 1);
    }
  });
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, topN).map(([partnerId, count]) => ({ partnerId, count }));
}

export function getPlayerAssistReceived(goalEvents: GoalEvent[], playerId: number, topN = 7) {
  const map = new Map<number, number>();
  goalEvents.forEach(g => {
    if (g.goal_player_id === playerId && g.assist_player_id && !g.is_own_goal) {
      map.set(g.assist_player_id, (map.get(g.assist_player_id) || 0) + 1);
    }
  });
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, topN).map(([partnerId, count]) => ({ partnerId, count }));
}

export function getDeadlyDuos(goalEvents: GoalEvent[], topN = 10) {
  const duoMap = new Map<string, { p1: number; p2: number; count: number }>();
  goalEvents.forEach(g => {
    if (g.goal_player_id && g.assist_player_id && !g.is_own_goal) {
      const key = [Math.min(g.goal_player_id, g.assist_player_id), Math.max(g.goal_player_id, g.assist_player_id)].join("-");
      const existing = duoMap.get(key);
      if (existing) existing.count++;
      else duoMap.set(key, { p1: Math.min(g.goal_player_id, g.assist_player_id), p2: Math.max(g.goal_player_id, g.assist_player_id), count: 1 });
    }
  });
  return [...duoMap.values()].sort((a, b) => b.count - a.count).slice(0, topN);
}

export function getQuarterGoalDistribution(goalEvents: GoalEvent[], allQuarters?: MatchQuarter[]) {
  const goalDist: Record<number, number> = {};
  goalEvents.forEach(g => { goalDist[g.quarter] = (goalDist[g.quarter] || 0) + 1; });
  const concededDist: Record<number, number> = {};
  if (allQuarters) {
    allQuarters.forEach(q => { concededDist[q.quarter] = (concededDist[q.quarter] || 0) + (q.score_against || 0); });
  }
  const allQs = new Set([...Object.keys(goalDist).map(Number), ...Object.keys(concededDist).map(Number)]);
  return [...allQs].sort((a, b) => a - b).map(q => ({ quarter: q, goals: goalDist[q] || 0, conceded: concededDist[q] || 0 }));
}
