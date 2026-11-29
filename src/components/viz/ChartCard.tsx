import { useState, type ReactNode } from "react";
import { Table2, BarChart3 } from "lucide-react";
import Reveal3D from "@/components/fx/Reveal3D";

interface Props {
  title: string;
  subtitle?: string;
  /** headline number shown top-right */
  kpi?: ReactNode;
  legend?: { label: string; color: string; shape?: "dot" | "line" }[];
  /** accessible table view of the same data */
  table?: { head: string[]; rows: (string | number)[][] };
  isEn: boolean;
  children: ReactNode;
  delay?: number;
}

/** Shared frame for every chart: title, legend, chart ↔ table toggle, 3D reveal. */
export default function ChartCard({ title, subtitle, kpi, legend, table, isEn, children, delay }: Props) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Reveal3D delay={delay}>
      <section className="surface overflow-hidden rounded-2xl">
        <div className="flex items-start justify-between gap-3 px-4 pb-1 pt-3.5">
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold leading-tight" style={{ fontFamily: "inherit" }}>{title}</h3>
            {subtitle && <p className="mt-0.5 text-[11px] text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {kpi}
            {table && (
              <button
                onClick={() => setAsTable(v => !v)}
                aria-label={asTable ? (isEn ? "Show chart" : "차트로 보기") : isEn ? "Show table" : "표로 보기"}
                className="rounded-lg p-1.5 text-muted-foreground ring-1 ring-border hover:text-foreground"
              >
                {asTable ? <BarChart3 size={14} /> : <Table2 size={14} />}
              </button>
            )}
          </div>
        </div>
        {legend && legend.length > 1 && !asTable && (
          <div className="flex flex-wrap gap-x-3 gap-y-1 px-4 pb-1 pt-1">
            {legend.map(l => (
              <span key={l.label} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className={l.shape === "line" ? "h-0.5 w-3 rounded-full" : "h-2 w-2 rounded-sm"} style={{ background: l.color }} />
                {l.label}
              </span>
            ))}
          </div>
        )}
        <div className="px-2 pb-3 pt-1">
          {asTable && table ? (
            <div className="max-h-72 overflow-auto px-2">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    {table.head.map(h => <th key={h} className="py-1.5 pr-2 font-semibold">{h}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {table.rows.map((r, i) => (
                    <tr key={i}>{r.map((c, j) => <td key={j} className="py-1.5 pr-2 font-num">{c}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            children
          )}
        </div>
      </section>
    </Reveal3D>
  );
}

/** Tooltip body shared by all charts (text inks, colour only on the swatch). */
export function VizTooltip({ active, payload, label, format }: { active?: boolean; payload?: { name: string; value: number; color?: string; fill?: string; stroke?: string }[]; label?: string; format?: (v: number, name: string) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-popover/95 px-3 py-2 text-[12px] shadow-xl backdrop-blur-md">
      {label && <div className="mb-1 font-semibold">{label}</div>}
      {payload.map(p => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-sm" style={{ background: p.color ?? p.fill ?? p.stroke }} />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto font-num font-bold">{format ? format(p.value, p.name) : p.value}</span>
        </div>
      ))}
    </div>
  );
}
