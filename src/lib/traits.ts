import { guestIdSet, isGuestPlayer } from "@/lib/guests";
// ─────────────────────────────────────────────────────────────
// Player traits v2 — one place, explicit rules, minimum samples.
// honors: titles (career / current & past seasons)
// good / fun / bad: rating-based character traits (sport-aware)
// Rules are mirrored in the Club › Guide "선수 특성" section.
// ─────────────────────────────────────────────────────────────
import type { GoalEvent, Match, MatchQuarter, Player, Result, Roster, Team } from "@/hooks/useFutsalData";
import { computeMatchAP, getMatchResult } from "@/hooks/useFutsalData";
import { computeMatchRatings, isDefensiveGroup, type MatchRatingDetail } from "@/lib/matchRating";
import { computeSeasonTitles } from "@/lib/awards";
import { dataMomCounts } from "@/lib/potm";
import { sportOfMatch } from "@/lib/sport";
import { localISODate } from "@/lib/utils";

export type TraitTone = "honor" | "good" | "fun" | "bad";
export interface Trait {
  key: string;
  emoji: string;
  label: string;
  label_en: string;
  desc: string;
  desc_en: string;
  tone: TraitTone;
}

export interface TraitCtx {
  players: Player[];
  matches: Match[];
  teams: Team[];
  results: Result[];
  rosters: Roster[];
  goalEvents: GoalEvent[];
  quarters: MatchQuarter[];
  overrideKeyed?: Map<string, number>;
  /** precomputed official MOM counts across `matches` (expensive — pass when rendering many players) */
  momCounts?: Map<number, number>;
  /** MOM votes / admin picks (override Data MOM for that match) */
  momVotes?: { match_id: number; voted_player_id: number }[];
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const sd = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map(x => (x - m) ** 2)));
};
const f1 = (n: number) => n.toFixed(1);
const f2 = (n: number) => n.toFixed(2);

const TITLE: Record<string, [string, string, string]> = {
  goals: ["⚽", "득점왕", "Top scorer"],
  assists: ["🅰️", "도움왕", "Top assister"],
  ap: ["💥", "공포왕", "Most G+A"],
  apps: ["🏟️", "출석왕", "Most appearances"],
};

export function getPlayerTraits(pid: number, ctx: TraitCtx): Trait[] {
  if (isGuestPlayer(ctx.players.find(p => p.id === pid))) return [];
  const out: Trait[] = [];
  const today = localISODate();
  const played = ctx.matches.filter(m => m.date <= today);

  // ── honors ──
  const titles = computeSeasonTitles(ctx.players, played, ctx.rosters, ctx.goalEvents).filter(t => t.playerId === pid && t.scope !== "custom");
  titles
    .sort((a, b) => (a.scope === "career" ? -1 : 1) - (b.scope === "career" ? -1 : 1) || (b.year ?? 0) - (a.year ?? 0))
    .forEach(t => {
      const [e, ko, en] = TITLE[t.kind];
      const career = t.scope === "career";
      out.push({
        key: `title-${t.scope}-${t.year ?? "all"}-${t.kind}`,
        emoji: career ? "👑" : e,
        label: career ? `종합 ${ko}` : `${t.year} ${ko}`,
        label_en: career ? `All-time ${en.toLowerCase()}` : `${t.year} ${en.toLowerCase()}`,
        desc: `${career ? "전체 기간" : `${t.year}시즌`} ${ko} (${t.value}${t.kind === "apps" ? "경기" : ""}) · 정회원 기준, 동률은 공동 수상`,
        desc_en: `${career ? "All-time" : `${t.year} season`} ${en.toLowerCase()} (${t.value}) · members only, ties share it`,
        tone: "honor",
      });
    });
  const moms = ctx.momCounts ?? dataMomCounts(ctx.players, played, ctx.teams, ctx.results, ctx.goalEvents, ctx.quarters, ctx.momVotes);
  const memberIds = new Set(ctx.players.filter(p => (p as any).is_member !== false && !isGuestPlayer(p)).map(p => p.id));
  const momTop = [...moms.entries()].filter(([id]) => memberIds.has(id)).sort((a, b) => b[1] - a[1])[0];
  if (momTop && momTop[0] === pid && momTop[1] >= 3)
    out.push({ key: "mom-leader", emoji: "🌟", label: "Data MOM 1위", label_en: "Most Player of the Match", desc: `통산 Data MOM(경기 최고 평점) ${momTop[1]}회로 클럽 1위`, desc_en: `${momTop[1]} Player of the Match awards — the club's most`, tone: "honor" });

  // ── per-match facts for character traits ──
  const myMatchIds = new Set(ctx.rosters.filter(r => r.player_id === pid).map(r => r.match_id));
  const mine = played.filter(m => myMatchIds.has(m.id)).sort((a, b) => b.date.localeCompare(a.date));
  if (mine.length < 5) return out;
  const guests = guestIdSet(ctx.players);
  const facts = mine.map(m => {
    const overrides = new Map<number, number>();
    ctx.overrideKeyed?.forEach((v, k) => { const [mid, p] = k.split(":").map(Number); if (mid === m.id) overrides.set(p, v); });
    const d: MatchRatingDetail | undefined = computeMatchRatings({
      match: m,
      quarters: ctx.quarters.filter(q => q.match_id === m.id),
      goalEvents: ctx.goalEvents.filter(g => g.match_id === m.id),
      rosters: ctx.rosters.filter(r => r.match_id === m.id),
      overrides,
      guestIds: guests,
    }).get(pid);
    const ap = computeMatchAP(pid, m, ctx.rosters, ctx.goalEvents);
    const mr = m.is_custom ? null : getMatchResult(ctx.teams, ctx.results, m.id);
    const margin = mr ? (mr.ourResult.score_for ?? 0) - (mr.ourResult.score_against ?? 0) : null;
    return { m, d, ap, result: mr?.ourResult.result ?? null, margin, soccer: sportOfMatch(m) === "soccer" };
  });
  const rated = facts.filter(x => x.d);
  const ratings = rated.map(x => x.d!.rating);
  const soccerShare = facts.filter(x => x.soccer).length / facts.length;
  const k = 1 - 0.6 * soccerShare; // football thresholds ≈ 40% of futsal's

  // 🧚 / 👻 team win rate with vs without the player (span of their club career only)
  const club = played.filter(m => !m.is_custom);
  const first = mine[mine.length - 1].date, last = mine[0].date;
  const span = club.filter(m => m.date >= first && m.date <= last);
  const res = (m: Match) => getMatchResult(ctx.teams, ctx.results, m.id)?.ourResult.result;
  const withP = span.filter(m => myMatchIds.has(m.id) && res(m));
  const without = span.filter(m => !myMatchIds.has(m.id) && res(m));
  if (withP.length >= 8 && without.length >= 5) {
    const wr = (list: Match[]) => (list.filter(m => res(m) === "승").length / list.length) * 100;
    const diff = wr(withP) - wr(without);
    if (diff >= 15)
      out.push({ key: "charm", emoji: "🧚", label: "승리의 부적", label_en: "Lucky charm", tone: "good",
        desc: `출전 시 팀 승률 ${Math.round(wr(withP))}% vs 결장 시 ${Math.round(wr(without))}% (+${Math.round(diff)}%p · 출전 ${withP.length} / 결장 ${without.length}경기)`,
        desc_en: `Team wins ${Math.round(wr(withP))}% with them vs ${Math.round(wr(without))}% without (+${Math.round(diff)} pts)` });
    if (diff <= -15)
      out.push({ key: "doom", emoji: "👻", label: "패배 요정", label_en: "Doom fairy", tone: "bad",
        desc: `출전 시 팀 승률 ${Math.round(wr(withP))}% vs 결장 시 ${Math.round(wr(without))}% (${Math.round(diff)}%p)`,
        desc_en: `Team wins ${Math.round(wr(withP))}% with them vs ${Math.round(wr(without))}% without (${Math.round(diff)} pts)` });
  }

  // 🎲 / 🍚 consistency of the last 10 ratings
  const last10 = ratings.slice(0, 10);
  if (last10.length >= 6) {
    const s = sd(last10), m10 = mean(last10);
    if (s >= 0.9)
      out.push({ key: "dice", emoji: "🎲", label: "주사위형 선수", label_en: "Wildcard", tone: "fun",
        desc: `최근 ${last10.length}경기 평점 편차 ±${f2(s)} — 터지는 날과 조용한 날이 극명`, desc_en: `Rating spread ±${f2(s)} over the last ${last10.length} — boom or bust` });
    if (last10.length >= 8 && s <= 0.45 && m10 >= 6.6)
      out.push({ key: "steady", emoji: "🍚", label: "국밥형 선수", label_en: "Mr. Reliable", tone: "good",
        desc: `최근 ${last10.length}경기 평균 ${f2(m10)} · 편차 ±${f2(s)} — 매 경기 계산이 서는 선수`, desc_en: `Avg ${f2(m10)}, spread ±${f2(s)} over the last ${last10.length}` });
  }

  // 🔥 clutch: tight games (decided by ≤ 1 goal)
  const tight = rated.filter(x => x.margin != null && Math.abs(x.margin) <= 1);
  const tightAvg = mean(tight.map(x => x.d!.rating));
  if (tight.length >= 4 && tightAvg >= 7.2 && tightAvg >= mean(ratings) + 0.3)
    out.push({ key: "clutch", emoji: "🔥", label: "접전 해결사", label_en: "Big-game player", tone: "good",
      desc: `1골 차 이내 접전 ${tight.length}경기 평균 평점 ${f2(tightAvg)} (평소 ${f2(mean(ratings))})`, desc_en: `Avg ${f2(tightAvg)} in ${tight.length} one-goal games (usual ${f2(mean(ratings))})` });

  // 🦾 iron man
  const shares = rated.map(x => x.d!.share);
  if (rated.length >= 10 && mean(shares) >= 0.9)
    out.push({ key: "iron", emoji: "🦾", label: "철인", label_en: "Iron man", tone: "good",
      desc: `${rated.length}경기 평균 출전 ${Math.round(mean(shares) * 100)}% — 거의 교체 없이 풀타임`, desc_en: `${Math.round(mean(shares) * 100)}% of minutes across ${rated.length} matches` });

  // 🧱 wall: defensive component at the back
  const back = rated.filter(x => isDefensiveGroup(x.d!.group));
  if (back.length >= 5 && mean(back.map(x => x.d!.defense)) >= 0.35)
    out.push({ key: "wall", emoji: "🧱", label: "통곡의 벽", label_en: "The wall", tone: "good",
      desc: `수비수·골키퍼로 뛴 ${back.length}경기 수비 평점 평균 +${f2(mean(back.map(x => x.d!.defense)))}`, desc_en: `+${f2(mean(back.map(x => x.d!.defense)))} defensive rating over ${back.length} matches at the back` });

  // 🎯 / 🪄 per-match output (sport-aware)
  const apps = facts.length;
  const goals = facts.reduce((a, x) => a + x.ap.goals, 0);
  const assists = facts.reduce((a, x) => a + x.ap.assists, 0);
  if (apps >= 8 && goals / apps >= 1.2 * k)
    out.push({ key: "finisher", emoji: "🎯", label: "해결사", label_en: "Finisher", tone: "good",
      desc: `${apps}경기 ${goals}골 (경기당 ${f1(goals / apps)}) — 기준 ${f1(1.2 * k)}골`, desc_en: `${goals} goals in ${apps} (${f1(goals / apps)} per match)` });
  if (apps >= 8 && assists / apps >= 0.8 * k && assists >= goals)
    out.push({ key: "maker", emoji: "🪄", label: "플레이메이커", label_en: "Playmaker", tone: "good",
      desc: `${apps}경기 ${assists}도움 (경기당 ${f1(assists / apps)}) · 골보다 도움이 많은 이타형`, desc_en: `${assists} assists in ${apps} (${f1(assists / apps)} per match), more assists than goals` });

  // 🛡️ immunity: hat-trick (futsal) / brace (football) in the last 3 matches
  const hat = facts.slice(0, 3).find(x => x.ap.goals >= (x.soccer ? 2 : 3));
  if (hat)
    out.push({ key: "immunity", emoji: "🛡️", label: "까방권 보유", label_en: "Immunity", tone: "fun",
      desc: `${hat.m.date} ${hat.ap.goals}골 — 최근 3경기 안 ${hat.soccer ? "멀티골(축구)" : "해트트릭(풋살)"}으로 당분간 비판 면제`, desc_en: `${hat.ap.goals} goals on ${hat.m.date} — criticism-proof for a while` });

  return out;
}

export const TRAIT_TONE_CLASS: Record<TraitTone, string> = {
  honor: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  good: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
  fun: "border-primary/40 bg-primary/10 text-primary",
  bad: "border-border bg-muted/50 text-muted-foreground",
};
