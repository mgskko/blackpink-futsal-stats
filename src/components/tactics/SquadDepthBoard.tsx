import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";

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
  onPlayerClick?: (playerId: number) => void;
}

const SquadDepthBoard = ({ playerNames, onPlayerClick }: Props) => {
  const { i18n } = useTranslation();
  const isEnglish = (i18n.language ?? "ko").startsWith("en");
  const { data: rows = [], isLoading } = useSquadDepth();

  const byPos = new Map<string, DepthRow[]>();
  rows.forEach((r) => byPos.set(r.position_code, [...(byPos.get(r.position_code) ?? []), r]));

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[15px] font-bold text-foreground">
          {isEnglish ? "SQUAD DEPTH" : "스쿼드 뎁스"}
        </h2>
        <span className="text-[10px] text-muted-foreground">
          {isEnglish ? "11-a-side · 4-2-3-1" : "11인제 · 4-2-3-1"}
        </span>
      </div>

      <div
        className="relative w-full overflow-hidden rounded-2xl border border-white/10"
        style={{
          aspectRatio: "3 / 4.6",
          // slight broadcast-camera lean (3D)
          transform: "perspective(1400px) rotateX(10deg)",
          transformOrigin: "50% 100%",
          boxShadow: "0 30px 50px -25px rgba(0,0,0,0.7)",
          background:
            "linear-gradient(180deg, hsl(160 40% 12%) 0%, hsl(160 45% 9%) 50%, hsl(160 40% 12%) 100%)",
        }}
      >
        {/* pitch markings */}
        <div className="pointer-events-none absolute inset-3 rounded-md border border-white/15" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[16%] w-[22%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15" />
        <div className="pointer-events-none absolute left-3 right-3 top-1/2 border-t border-white/15" />
        <div className="pointer-events-none absolute left-1/2 top-3 h-[13%] w-[46%] -translate-x-1/2 border border-white/15" />
        <div className="pointer-events-none absolute bottom-3 left-1/2 h-[13%] w-[46%] -translate-x-1/2 border border-white/15" />

        {isLoading && (
          <div className="absolute inset-0 grid place-items-center text-xs text-white/60">
            {isEnglish ? "Loading..." : "불러오는 중..."}
          </div>
        )}

        {DEPTH_POSITIONS.map((pos) => {
          const list = (byPos.get(pos.code) ?? []).filter((r) => r.player_id != null);
          return (
            <div
              key={pos.code}
              className="absolute flex w-[27%] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1"
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
            >
              <span className="rounded-full bg-black/45 px-1.5 py-px text-[10px] font-bold tracking-wider text-white/70">
                {pos.code}
              </span>
              {list.length === 0 ? (
                <span className="w-full rounded-full border border-dashed border-white/25 bg-white/5 px-2 py-1 text-center text-[10px] text-white/50">
                  {isEnglish ? "TBD" : "미정"}
                </span>
              ) : (
                list.map((r, i) => (
                  <motion.button
                    key={r.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    onClick={() => r.player_id && onPlayerClick?.(r.player_id)}
                    className="w-full truncate rounded-full bg-sky-400/75 px-2 py-1 text-center text-[11px] font-bold text-slate-900 shadow-sm backdrop-blur-sm"
                  >
                    {playerNames.get(r.player_id!) ?? `#${r.player_id}`}
                  </motion.button>
                ))
              )}
            </div>
          );
        })}
      </div>
      <p className="text-[10px] text-muted-foreground">
        {isEnglish
          ? "Tap a name to open the player profile."
          : "이름을 탭하면 선수 프로필로 이동합니다."}
      </p>
    </div>
  );
};

export default SquadDepthBoard;
