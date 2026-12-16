import { CalendarClock, MapPin, Users } from "lucide-react";
import burneesLogo from "@/assets/burnees-logo.png";
import Tilt3D from "@/components/fx/Tilt3D";
import CountUp from "@/components/fx/CountUp";
import { parseLocalDate } from "@/lib/utils";

export type ResultKind = "win" | "draw" | "loss";

export interface SeasonRecord {
  played: number;
  win: number;
  draw: number;
  loss: number;
  goalsFor: number;
  goalsAgainst: number;
  /** most-recent first */
  form: ResultKind[];
}

export interface NextFixture {
  id: number;
  date: string;
  opponent: string;
  venue?: string;
  attending?: number;
}

interface Props {
  record: SeasonRecord;
  next?: NextFixture | null;
  isEn: boolean;
  onOpenMatch?: (id: number) => void;
}

/** Form chips in kit colours: a win is the club pink, a draw a muted plate, a loss only an outline. */
const FORM_CHIP: Record<ResultKind, string> = {
  win: "bg-kit-ink text-kit",
  draw: "bg-white/15 text-white",
  loss: "text-white/60 ring-1 ring-inset ring-white/30",
};

function dDay(date: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((parseLocalDate(date).getTime() - today.getTime()) / 86_400_000);
  return diff === 0 ? "D-DAY" : diff > 0 ? `D-${diff}` : `D+${-diff}`;
}

/**
 * The club's record printed like the back of a shirt: crest-ink panel, wins / draws / losses in
 * jersey numerals with the wins in bunny pink, the W-D-L split as one bar, last five as kit chips,
 * and the next fixture along the hem.
 */
export default function SeasonHero({ record, next, isEn, onOpenMatch }: Props) {
  const L = (ko: string, en: string) => (isEn ? en : ko);
  const decided = record.win + record.draw + record.loss;
  const winRate = decided ? Math.round((record.win / decided) * 100) : 0;
  const pct = (n: number) => (decided ? `${(n / decided) * 100}%` : "0%");
  const gd = record.goalsFor - record.goalsAgainst;

  const cols: { n: number; label: string; tone: string }[] = [
    { n: record.win, label: L("승", "Won"), tone: "text-kit-ink" },
    { n: record.draw, label: L("무", "Drawn"), tone: "text-white" },
    { n: record.loss, label: L("패", "Lost"), tone: "text-white" },
  ];

  return (
    <Tilt3D max={5} holo={false} wrapperClassName="mx-4" className="overflow-hidden rounded-[22px] bg-kit text-white">
      <div className="px-5 pb-4 pt-4">
        <div className="flex items-center gap-2">
          <img src={burneesLogo} alt="" className="h-7 w-7 rounded-full ring-1 ring-white/20" />
          <span className="text-[13px] font-bold text-white/90">{L("버니즈 FC 통산 기록", "Bunnies FC all-time")}</span>
          <span className="ml-auto text-[12px] font-semibold text-white/55">
            <CountUp value={record.played} />
            {L("경기", " played")}
          </span>
        </div>

        {/* W / D / L as shirt numbers */}
        <div className="mt-3 grid grid-cols-3">
          {cols.map(c => (
            <div key={c.label} className="flex flex-col">
              <CountUp value={c.n} duration={1.1} className={`font-jersey text-[64px] font-black leading-[0.9] ${c.tone}`} />
              <span className="mt-1 text-[12px] font-semibold text-white/60">{c.label}</span>
            </div>
          ))}
        </div>

        {/* one bar instead of a ring: how the decided games split */}
        <div className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
          <span className="bg-kit-ink" style={{ width: pct(record.win) }} />
          <span className="bg-white/45" style={{ width: pct(record.draw) }} />
        </div>
        <div className="mt-2 flex items-baseline justify-between text-[12px] text-white/60">
          <span>
            {L("승률", "Win rate")} <b className="font-jersey text-[17px] font-extrabold text-white">{winRate}%</b>
          </span>
          <span>
            {L("득", "GF")} {record.goalsFor} {L("실", "GA")} {record.goalsAgainst}{" "}
            <b className={`font-jersey text-[17px] font-extrabold ${gd > 0 ? "text-kit-ink" : "text-white"}`}>
              {gd > 0 ? `+${gd}` : gd}
            </b>
          </span>
        </div>

        {record.form.length > 0 && (
          <div className="mt-3 flex items-center gap-1.5">
            <span className="mr-1 text-[12px] text-white/60">{L("최근", "Last")} {record.form.length}</span>
            {record.form.map((f, i) => (
              <span key={i} className={`flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-black ${FORM_CHIP[f]}`}>
                {f === "win" ? L("승", "W") : f === "draw" ? L("무", "D") : L("패", "L")}
              </span>
            ))}
          </div>
        )}
      </div>

      {next && (
        <button
          onClick={() => onOpenMatch?.(next.id)}
          className="flex w-full items-center gap-3 border-t border-white/10 bg-white/[0.04] px-5 py-3 text-left active:bg-white/10"
        >
          <span className="font-jersey rounded-md bg-kit-ink px-2 py-0.5 text-[15px] font-black text-kit">{dDay(next.date)}</span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-bold">
              {L("다음 경기", "Next")} vs {next.opponent}
            </div>
            <div className="mt-0.5 flex items-center gap-2 truncate text-[12px] text-white/60">
              <span className="flex shrink-0 items-center gap-1"><CalendarClock size={12} />{next.date.slice(5).replace("-", ".")}</span>
              {next.venue && <span className="flex min-w-0 items-center gap-1 truncate"><MapPin size={12} />{next.venue}</span>}
            </div>
          </div>
          {next.attending ? (
            <span className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[12px] font-bold">
              <Users size={12} /> {next.attending}
            </span>
          ) : null}
        </button>
      )}
    </Tilt3D>
  );
}
