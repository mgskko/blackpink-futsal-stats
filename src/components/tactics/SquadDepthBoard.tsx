import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { Markings } from "@/components/match/FotmobPitch";
import type { Player } from "@/hooks/useFutsalData";

/** The club plays 4-2-3-1: depth chart slots use the same codes as the 11-a-side lineup slots. */
export const DEPTH_POSITIONS = [
  { code: "ST", ko: "스트라이커", en: "Striker", x: 50, y: 9 },
  { code: "LW", ko: "왼쪽 윙어", en: "Left Wing", x: 16, y: 30 },
  { code: "AM", ko: "공격형 미드필더", en: "Attacking Mid", x: 50, y: 33 },
  { code: "RW", ko: "오른쪽 윙어", en: "Right Wing", x: 84, y: 30 },
  { code: "L-DM", ko: "좌측 수비형 미드필더", en: "Left Holding Mid", x: 32, y: 56 },
  { code: "R-DM", ko: "우측 수비형 미드필더", en: "Right Holding Mid", x: 68, y: 56 },
  { code: "LB", ko: "왼쪽 풀백", en: "Left Back", x: 14, y: 70 },
  { code: "LCB", ko: "좌측 센터백", en: "Left Centre Back", x: 30, y: 78 },
  { code: "RCB", ko: "우측 센터백", en: "Right Centre Back", x: 70, y: 78 },
  { code: "RB", ko: "오른쪽 풀백", en: "Right Back", x: 86, y: 70 },
  { code: "GK", ko: "골키퍼", en: "Goalkeeper", x: 50, y: 89 },
] as const;

export type DepthRow = { id: string; position_code: string; player_id: number | null; sort_order: number; legacy_code?: string };

/** Old 4-3-3 codes → 4-2-3-1 slots (holding mids become the double pivot; AM starts empty). */
export const LEGACY_DEPTH: Record<string, string> = { DM: "L-DM", LCM: "L-DM", RCM: "R-DM", CM: "R-DM", CDM: "L-DM", CAM: "AM" };
export const depthCode = (code: string) => LEGACY_DEPTH[code] ?? code;

export const useSquadDepth = () =>
  useQuery({
    queryKey: ["squad_depth"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("squad_depth")
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      // read old 4-3-3 rows as 4-2-3-1 so every screen shows the club's shape
      return ((data ?? []) as unknown as DepthRow[]).map(r => ({ ...r, legacy_code: r.position_code !== depthCode(r.position_code) ? r.position_code : undefined, position_code: depthCode(r.position_code) }));
    },
  });

interface Props {
  playerNames: Map<number, string>;
  /** for photos / shirt numbers on the tokens */
  players?: Player[];
  onPlayerClick?: (playerId: number) => void;
}

/** Real 4-2-3-1 positions on a vertical pitch (attack up), in % of the pitch. */
const SPOT: Record<string, { x: number; y: number }> = {
  ST: { x: 50, y: 12 },
  LW: { x: 16, y: 30 }, AM: { x: 50, y: 32 }, RW: { x: 84, y: 30 },
  "L-DM": { x: 34, y: 51 }, "R-DM": { x: 66, y: 51 },
  LB: { x: 15, y: 67 }, LCB: { x: 37, y: 71 }, RCB: { x: 63, y: 71 }, RB: { x: 85, y: 67 },
  GK: { x: 50, y: 86 },
};

/**
 * Squad depth as a real formation graphic: the first choice stands on the pitch as a shirt token,
 * the alternatives are listed underneath (2nd, 3rd …). Tap any name for the profile.
 */
const SquadDepthBoard = ({ playerNames, players = [], onPlayerClick }: Props) => {
  const { i18n } = useTranslation();
  const isEnglish = (i18n.language ?? "ko").startsWith("en");
  const { data: rows = [], isLoading } = useSquadDepth();
  const byId = new Map(players.map(p => [p.id, p]));

  const byPos = new Map<string, DepthRow[]>();
  rows.forEach((r) => byPos.set(r.position_code, [...(byPos.get(r.position_code) ?? []), r]));
  const name = (id: number) => playerNames.get(id) ?? `#${id}`;

  return (
    <section className="space-y-2.5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[17px] font-bold" style={{ fontFamily: "inherit" }}>{isEnglish ? "Squad depth" : "스쿼드 뎁스"}</h2>
        <span className="rounded-full bg-secondary px-2.5 py-1 font-num text-[11px] font-bold">4-2-3-1</span>
      </div>

      <div
        className="relative w-full overflow-hidden rounded-2xl"
        style={{
          aspectRatio: "68 / 100",
          backgroundColor: "#1c4a33",
          backgroundImage: [
            "radial-gradient(120% 70% at 50% 50%, rgba(255,255,255,0.06), transparent 70%)",
            "repeating-linear-gradient(180deg, rgba(255,255,255,0.035) 0 7.14%, rgba(0,0,0,0.035) 7.14% 14.28%)",
            "linear-gradient(180deg, #1f5238, #18412d)",
          ].join(","),
          boxShadow: "inset 0 0 60px rgba(0,0,0,0.35)",
        }}
      >
        <Markings sport="soccer" />
        {isLoading && <div className="absolute inset-0 grid place-items-center text-xs text-white/60">{isEnglish ? "Loading…" : "불러오는 중…"}</div>}

        {DEPTH_POSITIONS.map((pos, idx) => {
          const spot = SPOT[pos.code] ?? { x: pos.x, y: pos.y };
          const list = (byPos.get(pos.code) ?? []).filter((r) => r.player_id != null);
          const first = list[0]?.player_id ?? null;
          const p = first != null ? byId.get(first) : undefined;
          return (
            // outer div positions (CSS translate), inner motion.div animates — framer's transform would
            // otherwise replace the centring translate and push tokens off the pitch
            <div key={pos.code} className="absolute w-[24%] -translate-x-1/2 -translate-y-[22px]" style={{ left: `${spot.x}%`, top: `${spot.y}%` }}>
            <motion.div
              initial={{ opacity: 0, scale: 0.7, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 22, delay: idx * 0.03 }}
              className="flex flex-col items-center"
            >
              {first != null ? (
                <button onClick={() => onPlayerClick?.(first)} className="flex flex-col items-center">
                  <span className="relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-white text-[15px] font-black text-[#12321f] shadow-[0_4px_12px_rgba(0,0,0,0.45)] ring-2 ring-white/90">
                    {p?.profile_image_url ? <img src={p.profile_image_url} alt="" className="h-full w-full object-cover" loading="lazy" /> : <span className="font-num">{p?.back_number ?? name(first).charAt(0)}</span>}
                  </span>
                  <span className="mt-1 max-w-full truncate rounded px-1 text-[12px] font-bold leading-tight text-white" style={{ textShadow: "0 1px 3px rgba(0,0,0,0.9)" }}>{name(first)}</span>
                </button>
              ) : (
                <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-dashed border-white/40 text-[10px] font-black text-white/70">{pos.code}</span>
              )}
              {first != null && <span className="text-[10px] font-semibold text-white/55">{pos.code}</span>}
              {list.length > 1 && (
                <div className="mt-0.5 flex max-w-full flex-col items-center">
                  {list.slice(1, 3).map((r, i) => (
                    <button key={r.id} onClick={() => r.player_id && onPlayerClick?.(r.player_id)} className="max-w-full truncate text-[10px] font-semibold leading-tight text-white/80">
                      <span className="font-num text-white/50">{i + 2}</span> {name(r.player_id!)}
                    </button>
                  ))}
                  {list.length > 3 && <span className="text-[10px] text-white/50">+{list.length - 3}</span>}
                </div>
              )}
            </motion.div>
            </div>
          );
        })}
      </div>
      <p className="text-[11px] text-muted-foreground">{isEnglish ? "First choice on the pitch, alternatives underneath. Tap a name for the profile." : "경기장 위가 1순위, 아래 숫자는 2·3순위예요. 이름을 누르면 프로필로 이동해요."}</p>
    </section>
  );
};

export default SquadDepthBoard;
