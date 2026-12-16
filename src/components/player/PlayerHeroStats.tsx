import { ratingTone } from "@/lib/matchRating";
import { motion } from "framer-motion";
import CountUp from "@/components/fx/CountUp";

interface Props {
  isEn: boolean;
  rating: number;
  appearances: number;
  goals: number;
  assists: number;
  winRate: number;
  margin?: number | null;
  ppq?: number | null;
  goalsPerGame: string;
}

/** FotMob-style key metric summary card. */
export default function PlayerHeroStats({ isEn, rating, appearances, goals, assists, winRate, margin, ppq, goalsPerGame }: Props) {
  const L = (ko: string, en: string) => (isEn ? en : ko);
  const ratingColor = `${ratingTone(rating)} ring-white/20`;

  const main = [
    { label: L("출전", "Matches"), value: appearances },
    { label: L("골", "Goals"), value: goals },
    { label: L("도움", "Assists"), value: assists },
  ];
  const sub = [
    { label: L("공격포인트", "G+A"), value: <CountUp value={goals + assists} /> },
    { label: L("경기당 골", "Goals / match"), value: Number.isFinite(parseFloat(goalsPerGame)) ? <CountUp value={parseFloat(goalsPerGame)} decimals={2} /> : goalsPerGame },
    { label: L("승률", "Win rate"), value: <CountUp value={winRate} suffix="%" /> },
    { label: "+/-", value: margin === null || margin === undefined ? "-" : <CountUp value={margin} signed /> },
    { label: "PPQ", value: ppq === null || ppq === undefined ? "-" : <CountUp value={ppq} decimals={2} /> },
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className="surface mx-4 mt-3 overflow-hidden rounded-3xl">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <span className="eyebrow">
          {L("시즌 퍼포먼스", "Performance summary")}
        </span>
        <span className={`rounded-xl px-2.5 py-1 font-jersey text-[22px] font-extrabold leading-none ring-1 ${ratingColor}`}>
          <CountUp value={rating} decimals={2} />
          <span className="ml-1 align-middle text-[10px] font-bold uppercase tracking-wider opacity-70">
            {L("평점", "Rating")}
          </span>
        </span>
      </div>

      <div className="grid grid-cols-3 divide-x divide-border">
        {main.map(s => (
          <div key={s.label} className="px-2 py-4 text-center">
            <div className="font-jersey text-[48px] font-black leading-none text-foreground"><CountUp value={s.value} /></div>
            <div className="mt-1.5 text-[10px] font-semibold text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-5 divide-x divide-border border-t border-border bg-secondary">
        {sub.map(s => (
          <div key={s.label} className="px-1 py-2.5 text-center">
            <div className="font-jersey text-[20px] font-extrabold text-foreground">{s.value}</div>
            <div className="mt-0.5 text-[10px] leading-tight text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
