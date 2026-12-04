import { useId } from "react";
import GlassSegmented from "@/components/GlassSegmented";
import type { SportFilter } from "@/lib/sport";
import { sportLabel, sportEmoji } from "@/lib/sport";

interface Props {
  value: SportFilter;
  onChange: (v: SportFilter) => void;
  isEn: boolean;
  className?: string;
  /** hide the "All" segment (default: shown) */
  withAll?: boolean;
  /** smaller secondary filter (chips) */
  compact?: boolean;
}

const SPORTS: SportFilter[] = ["all", "soccer", "futsal"];

export default function SportToggle({ value, onChange, isEn, className, withAll = true, compact = false }: Props) {
  const uid = useId();
  const options = withAll ? SPORTS : SPORTS.filter(s => s !== "all");
  return (
    <GlassSegmented
      id={`sport-${uid}`}
      size={compact ? "sm" : "md"}
      className={className}
      options={options.map(s => ({ key: s, label: <>{sportEmoji(s)} {sportLabel(s, isEn)}</> }))}
      value={value}
      onChange={k => onChange(k)}
    />
  );
}
