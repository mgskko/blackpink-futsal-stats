import type { Match } from "@/hooks/useFutsalData";
import { useTranslation } from "react-i18next";
import GlassSegmented from "@/components/GlassSegmented";

export type FilterMode = "all" | "year" | "custom";

interface PlayerFilterTabsProps {
  filterMode: FilterMode;
  selectedYear: string;
  years: string[];
  onFilterChange: (mode: FilterMode, year?: string) => void;
}

const PlayerFilterTabs = ({ filterMode, selectedYear, years, onFilterChange }: PlayerFilterTabsProps) => {
  const { i18n } = useTranslation();
  const isEn = (i18n.language ?? "ko").startsWith("en");
  return (
    <div className="mx-4 mt-4 space-y-2">
      <GlassSegmented
        id="player-filter"
        fill
        size="sm"
        options={[
          { key: "all", label: isEn ? "All-time" : "종합" },
          { key: "year", label: isEn ? "By Year" : "연도별" },
          { key: "custom", label: isEn ? "Intrasquad" : "자체전" },
        ] as const}
        value={filterMode}
        onChange={k => onFilterChange(k, k === "year" ? selectedYear || years[0] : undefined)}
      />
      {filterMode === "year" && (
        <GlassSegmented
          id="player-year"
          size="sm"
          options={years.map(y => ({ key: y, label: y }))}
          value={selectedYear}
          onChange={y => onFilterChange("year", y)}
        />
      )}
    </div>
  );
};

export default PlayerFilterTabs;

export function getAvailableYears(matches: Match[]): string[] {
  const years = new Set(matches.map(m => m.date.slice(0, 4)));
  return [...years].sort((a, b) => b.localeCompare(a));
}

export function filterMatchesByMode(
  matches: Match[],
  filterMode: FilterMode,
  selectedYear?: string
): Match[] {
  switch (filterMode) {
    case "custom":
      return matches.filter(m => m.is_custom);
    case "year":
      return selectedYear ? matches.filter(m => m.date.startsWith(selectedYear)) : matches;
    default:
      return matches;
  }
}
