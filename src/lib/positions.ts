// Format-aware position mapping system (futsal 5v5/6v6, soccer 7v7 ~ 11v11)

export type RoleKey = "GK" | "DF" | "MF" | "FW";

export interface PositionSlot {
  code: string;
  ko: string;
  en: string;
  role: RoleKey;
  x: number; // 0-100 (left→right)
  y: number; // 0-100 (top = attack)
}

export interface MatchFormat {
  code: string;
  ko: string;
  en: string;
  sport: "futsal" | "soccer";
  slots: PositionSlot[];
}

const s = (code: string, ko: string, en: string, role: RoleKey, x: number, y: number): PositionSlot => ({ code, ko, en, role, x, y });

export const MATCH_FORMATS: MatchFormat[] = [
  {
    code: "futsal5",
    ko: "풋살 5대5",
    en: "Futsal 5v5",
    sport: "futsal",
    slots: [
      s("GK", "골레이로", "Goleiro", "GK", 50, 88),
      s("FIXO", "픽소", "Fixo", "DF", 50, 68),
      s("L-FIXO", "좌측 픽소", "Left Fixo", "DF", 28, 68),
      s("R-FIXO", "우측 픽소", "Right Fixo", "DF", 72, 68),
      s("ALA", "중앙 아라", "Central Ala", "MF", 50, 46),
      s("L-ALA", "좌측 아라", "Left Ala", "MF", 20, 46),
      s("R-ALA", "우측 아라", "Right Ala", "MF", 80, 46),
      s("PIVO", "피보", "Pivo", "FW", 50, 22),
      s("L-PIVO", "좌측 피보", "Left Pivo", "FW", 32, 22),
      s("R-PIVO", "우측 피보", "Right Pivo", "FW", 68, 22),
    ],
  },
  {
    code: "futsal6",
    ko: "풋살 6대6",
    en: "Futsal 6v6",
    sport: "futsal",
    slots: [
      s("GK", "골레이로", "Goleiro", "GK", 50, 88),
      s("FIXO", "픽소", "Fixo", "DF", 50, 70),
      s("L-FIXO", "좌측 픽소", "Left Fixo", "DF", 28, 70),
      s("R-FIXO", "우측 픽소", "Right Fixo", "DF", 72, 70),
      s("L-ALA", "좌측 아라", "Left Ala", "MF", 18, 46),
      s("R-ALA", "우측 아라", "Right Ala", "MF", 82, 46),
      s("PIVO", "피보", "Pivo", "FW", 50, 20),
      s("L-PIVO", "좌측 피보", "Left Pivo", "FW", 32, 20),
      s("R-PIVO", "우측 피보", "Right Pivo", "FW", 68, 20),
    ],
  },
  {
    code: "futsal7",
    ko: "풋살 7대7",
    en: "Futsal 7v7",
    sport: "futsal",
    slots: [
      s("GK", "골레이로", "Goleiro", "GK", 50, 88),
      s("FIXO", "픽소", "Fixo", "DF", 50, 72),
      s("L-FIXO", "좌측 픽소", "Left Fixo", "DF", 26, 72),
      s("R-FIXO", "우측 픽소", "Right Fixo", "DF", 74, 72),
      s("ALA", "중앙 아라", "Central Ala", "MF", 50, 48),
      s("L-ALA", "좌측 아라", "Left Ala", "MF", 18, 46),
      s("R-ALA", "우측 아라", "Right Ala", "MF", 82, 46),
      s("PIVO", "피보", "Pivo", "FW", 50, 20),
      s("L-PIVO", "좌측 피보", "Left Pivo", "FW", 30, 22),
      s("R-PIVO", "우측 피보", "Right Pivo", "FW", 70, 22),
    ],
  },
  {
    code: "futsal8",
    ko: "풋살 8대8",
    en: "Futsal 8v8",
    sport: "futsal",
    slots: [
      s("GK", "골레이로", "Goleiro", "GK", 50, 90),
      s("FIXO", "픽소", "Fixo", "DF", 50, 74),
      s("L-FIXO", "좌측 픽소", "Left Fixo", "DF", 24, 74),
      s("R-FIXO", "우측 픽소", "Right Fixo", "DF", 76, 74),
      s("ALA", "중앙 아라", "Central Ala", "MF", 50, 50),
      s("L-ALA", "좌측 아라", "Left Ala", "MF", 16, 48),
      s("R-ALA", "우측 아라", "Right Ala", "MF", 84, 48),
      s("PIVO", "피보", "Pivo", "FW", 50, 18),
      s("L-PIVO", "좌측 피보", "Left Pivo", "FW", 28, 22),
      s("R-PIVO", "우측 피보", "Right Pivo", "FW", 72, 22),
    ],
  },

  {
    code: "s7",
    ko: "축구 7대7",
    en: "Soccer 7v7",
    sport: "soccer",
    slots: [
      s("GK", "골키퍼", "Goalkeeper", "GK", 50, 90),
      s("CB", "센터백", "Centre Back", "DF", 50, 72),
      s("LWB", "좌측 윙백", "Left Wing Back", "DF", 16, 66),
      s("RWB", "우측 윙백", "Right Wing Back", "DF", 84, 66),
      s("CM", "중앙 미드필더", "Centre Mid", "MF", 50, 48),
      s("LW", "좌측 윙어", "Left Winger", "FW", 18, 26),
      s("RW", "우측 윙어", "Right Winger", "FW", 82, 26),
      s("ST", "스트라이커", "Striker", "FW", 50, 18),
    ],
  },
  {
    code: "s8",
    ko: "축구 8대8",
    en: "Soccer 8v8",
    sport: "soccer",
    slots: [
      s("GK", "골키퍼", "Goalkeeper", "GK", 50, 90),
      s("CB", "센터백", "Centre Back", "DF", 50, 74),
      s("LB", "좌측 풀백", "Left Back", "DF", 16, 70),
      s("RB", "우측 풀백", "Right Back", "DF", 84, 70),
      s("CDM", "수비형 미드필더", "Defensive Mid", "MF", 50, 58),
      s("CM", "중앙 미드필더", "Centre Mid", "MF", 50, 44),
      s("LW", "좌측 윙어", "Left Winger", "FW", 18, 26),
      s("RW", "우측 윙어", "Right Winger", "FW", 82, 26),
      s("ST", "스트라이커", "Striker", "FW", 50, 16),
    ],
  },
  {
    code: "s9",
    ko: "축구 9대9",
    en: "Soccer 9v9",
    sport: "soccer",
    slots: [
      s("GK", "골키퍼", "Goalkeeper", "GK", 50, 90),
      s("CB", "센터백", "Centre Back", "DF", 50, 74),
      s("LCB", "좌측 센터백", "Left Centre Back", "DF", 34, 74),
      s("RCB", "우측 센터백", "Right Centre Back", "DF", 66, 74),
      s("LB", "좌측 풀백", "Left Back", "DF", 14, 68),
      s("RB", "우측 풀백", "Right Back", "DF", 86, 68),
      s("CM", "중앙 미드필더", "Centre Mid", "MF", 50, 48),
      s("LCM", "좌측 볼란치", "Left Volante", "MF", 34, 52),
      s("RCM", "우측 볼란치", "Right Volante", "MF", 66, 52),
      s("LW", "좌측 윙어", "Left Winger", "FW", 18, 26),
      s("RW", "우측 윙어", "Right Winger", "FW", 82, 26),
      s("ST", "스트라이커", "Striker", "FW", 50, 15),
    ],
  },
  {
    code: "s10",
    ko: "축구 10대10",
    en: "Soccer 10v10",
    sport: "soccer",
    slots: [
      s("GK", "골키퍼", "Goalkeeper", "GK", 50, 91),
      s("CB", "센터백", "Centre Back", "DF", 50, 76),
      s("LCB", "좌측 센터백", "Left Centre Back", "DF", 34, 76),
      s("RCB", "우측 센터백", "Right Centre Back", "DF", 66, 76),
      s("LB", "좌측 풀백", "Left Back", "DF", 13, 70),
      s("RB", "우측 풀백", "Right Back", "DF", 87, 70),
      s("DM", "수비형 미드필더", "Defensive Mid", "MF", 50, 60),
      s("CM", "중앙 미드필더", "Centre Mid", "MF", 50, 48),
      s("AM", "공격형 미드필더", "Attacking Mid", "MF", 50, 36),
      s("LW", "좌측 윙어", "Left Winger", "FW", 17, 26),
      s("RW", "우측 윙어", "Right Winger", "FW", 83, 26),
      s("ST", "스트라이커", "Striker", "FW", 50, 14),
    ],
  },
  {
    code: "s11",
    ko: "축구 11대11",
    en: "Soccer 11v11",
    sport: "soccer",
    slots: [
      s("GK", "골키퍼", "Goalkeeper", "GK", 50, 92),
      s("LB", "좌측 풀백", "Left Back", "DF", 12, 72),
      s("CB-L", "센터백 (좌)", "Centre Back (L)", "DF", 37, 77),
      s("CB-R", "센터백 (우)", "Centre Back (R)", "DF", 63, 77),
      s("CB", "센터백", "Centre Back", "DF", 50, 77),
      s("RB", "우측 풀백", "Right Back", "DF", 88, 72),
      s("DM", "수비형 미드필더", "Defensive Mid", "MF", 50, 61),
      s("L-DM", "좌측 더블 볼란치", "Left Double Pivot", "MF", 36, 61),
      s("R-DM", "우측 더블 볼란치", "Right Double Pivot", "MF", 64, 61),
      s("CM", "중앙 미드필더", "Centre Mid", "MF", 50, 48),
      s("LCM", "좌측 중앙 미드필더", "Left Centre Mid", "MF", 32, 49),
      s("RCM", "우측 중앙 미드필더", "Right Centre Mid", "MF", 68, 49),
      s("AM", "공격형 미드필더", "Attacking Mid", "MF", 50, 36),
      s("LW", "좌측 윙어", "Left Winger", "FW", 15, 32),
      s("RW", "우측 윙어", "Right Winger", "FW", 85, 32),
      s("ST", "스트라이커", "Striker", "FW", 50, 14),
    ],
  },
];

export const DEFAULT_FORMAT = "futsal5";

export const getFormat = (code?: string | null): MatchFormat =>
  MATCH_FORMATS.find(f => f.code === code) ?? MATCH_FORMATS[0];

export const getSlots = (code?: string | null): PositionSlot[] => getFormat(code).slots;

// Global lookup across every format (for profile rendering without match context)
export const ALL_SLOTS: Record<string, PositionSlot> = MATCH_FORMATS.reduce((acc, f) => {
  f.slots.forEach(sl => { if (!acc[sl.code]) acc[sl.code] = sl; });
  return acc;
}, {} as Record<string, PositionSlot>);

export const getSlot = (code?: string | null, formatCode?: string | null): PositionSlot | null => {
  if (!code) return null;
  const inFormat = getSlots(formatCode).find(sl => sl.code === code);
  return inFormat ?? ALL_SLOTS[code] ?? null;
};

export const slotLabel = (code: string, isEn: boolean, formatCode?: string | null) => {
  const sl = getSlot(code, formatCode);
  return sl ? (isEn ? sl.en : sl.ko) : code;
};

export const formatLabel = (code: string | null | undefined, isEn: boolean) => {
  const f = getFormat(code);
  return isEn ? f.en : f.ko;
};

/** slot map stored inside the lineup unit: { _slot: { "12": "L-ALA" } } */
export const slotMapOf = (unit: any): Record<string, string> =>
  unit && typeof unit._slot === "object" && unit._slot ? unit._slot : {};

export const slotOfPlayer = (unit: any, playerId: number): string | null =>
  slotMapOf(unit)[String(playerId)] ?? null;

/** Special "utility" tag: no fixed position, fills whatever slot is left. */
export const UTIL_CODE = "UTIL";
export const UTIL_LABEL = { ko: "땜빵 (전 포지션)", en: "Utility (any position)" };

/** Every selectable position code for admin preference tagging (dedup across formats). */
export const PREF_POSITION_OPTIONS: { code: string; ko: string; en: string }[] = [
  { code: UTIL_CODE, ko: UTIL_LABEL.ko, en: UTIL_LABEL.en },
  ...Object.values(ALL_SLOTS).map(sl => ({ code: sl.code, ko: sl.ko, en: sl.en })),
];

export const prefLabel = (code: string, isEn: boolean) => {
  if (code === UTIL_CODE) return isEn ? UTIL_LABEL.en : UTIL_LABEL.ko;
  const sl = ALL_SLOTS[code];
  return sl ? `${code} · ${isEn ? sl.en : sl.ko}` : code;
};

/** Age from birth year, based on the current calendar year. */
export const ageFromBirthYear = (birthYear?: number | null): number | null => {
  if (!birthYear || !Number.isFinite(birthYear)) return null;
  const age = new Date().getFullYear() - Number(birthYear) + 1; // Korean age convention
  return age > 0 && age < 120 ? age : null;
};

// ─────────────────────────────────────────────────────────────
// Sport scoping: keep futsal and soccer position vocabularies apart
// ─────────────────────────────────────────────────────────────

export type SportOfSlot = "futsal" | "soccer" | "both";

/** Which sports each slot code legitimately belongs to (derived from the format table). */
export const SLOT_SPORTS: Record<string, Set<"futsal" | "soccer">> = MATCH_FORMATS.reduce((acc, f) => {
  f.slots.forEach(sl => {
    if (!acc[sl.code]) acc[sl.code] = new Set();
    acc[sl.code].add(f.sport);
  });
  return acc;
}, {} as Record<string, Set<"futsal" | "soccer">>);

export const slotSport = (code?: string | null): SportOfSlot | null => {
  if (!code) return null;
  const set = SLOT_SPORTS[code];
  if (!set) return null;
  if (set.has("futsal") && set.has("soccer")) return "both";
  return set.has("futsal") ? "futsal" : "soccer";
};

/**
 * True when a stored slot code is valid for the given sport.
 * Cross-sport codes (e.g. "CB" inside a futsal match, "PIVO" inside a soccer match)
 * are treated as bad data and excluded from stats until an admin fixes them.
 */
export const isSlotForSport = (code?: string | null, sport?: "futsal" | "soccer" | "all" | null): boolean => {
  if (!code) return false;
  const s = slotSport(code);
  if (!s) return false; // unknown code → never counted
  if (!sport || sport === "all") return true;
  return s === "both" || s === sport;
};

/** Slot catalogue for one sport (deduped across that sport's formats). */
export const slotsOfSport = (sport: "futsal" | "soccer"): PositionSlot[] => {
  const out: PositionSlot[] = [];
  MATCH_FORMATS.filter(f => f.sport === sport).forEach(f =>
    f.slots.forEach(sl => { if (!out.some(o => o.code === sl.code)) out.push(sl); })
  );
  return out;
};

/** Coarse role label per sport (futsal uses the Portuguese futsal vocabulary). */
export const roleLabel = (role: RoleKey, isEn: boolean, sport: "futsal" | "soccer" | "all" = "all") => {
  if (sport === "futsal") {
    const map: Record<RoleKey, [string, string]> = {
      GK: ["골레이로", "Goleiro"],
      DF: ["픽소", "Fixo"],
      MF: ["아라", "Ala"],
      FW: ["피보", "Pivo"],
    };
    return isEn ? map[role][1] : map[role][0];
  }
  const map: Record<RoleKey, [string, string]> = {
    GK: ["골키퍼", "Goalkeeper"],
    DF: ["수비수", "Defender"],
    MF: ["미드필더", "Midfielder"],
    FW: ["공격수", "Forward"],
  };
  return isEn ? map[role][1] : map[role][0];
};

// ─────────────────────────────────────────────────────────────
// Formation presets & automatic slotting
// ─────────────────────────────────────────────────────────────
const FUTSAL_SHAPES = ["1-2-1", "2-2", "3-1", "2-1-1", "1-1-2", "1-2-2", "2-2-1", "2-1-2", "3-1-1", "1-3-1", "2-2-2", "3-2-1", "2-3-1", "1-3-2", "3-2-2", "2-3-2", "3-3-1"];
const SOCCER_SHAPES = ["2-3-1", "3-2-1", "3-3-1", "2-3-2", "3-3-2", "3-2-2", "3-4-1", "4-3-1", "4-2-2", "3-3-3", "4-3-2", "4-4-1", "3-4-2", "4-4-2", "4-3-3", "3-5-2", "4-5-1", "5-3-2", "3-4-3", "5-4-1"];

export interface FormationPreset {
  name: string;
  counts: { DF: number; MF: number; FW: number };
  /** explicit slot codes (named shapes such as 4-2-3-1), GK first */
  slots?: string[];
}

/**
 * Named shapes whose lines can't be told apart by role counts alone
 * (4-2-3-1 and 4-3-3 both have 4 DF / 3 MF / 3 FW slots). Listed first, the first one is the default.
 */
export const NAMED_SHAPES: Record<string, Record<string, string[]>> = {
  s11: {
    "4-2-3-1": ["GK", "LB", "CB-L", "CB-R", "RB", "L-DM", "R-DM", "LW", "AM", "RW", "ST"],
    "4-3-3": ["GK", "LB", "CB-L", "CB-R", "RB", "LCM", "DM", "RCM", "LW", "ST", "RW"],
    "4-1-2-3": ["GK", "LB", "CB-L", "CB-R", "RB", "DM", "L-DM", "R-DM", "LW", "ST", "RW"],
    "3-4-3": ["GK", "CB-L", "CB", "CB-R", "LB", "L-DM", "R-DM", "RB", "LW", "ST", "RW"],
  },
};

/** The club's usual shape for a format (4-2-3-1 in 11-a-side). */
export const defaultShape = (formatCode?: string | null): string | null => {
  const named = NAMED_SHAPES[getFormat(formatCode).code];
  return named ? Object.keys(named)[0] : null;
};

const namedShape = (formatCode: string | null | undefined, name?: string | null) =>
  name ? NAMED_SHAPES[getFormat(formatCode).code]?.[name] ?? null : null;

const countsOfSlots = (codes: string[], formatCode?: string | null) => {
  const c = { DF: 0, MF: 0, FW: 0 };
  codes.forEach(code => {
    const r = getSlot(code, formatCode)?.role;
    if (r && r !== "GK") c[r]++;
  });
  return c;
};

const shapeCounts = (name: string) => {
  const n = name.split("-").map(Number);
  return n.length === 2 ? { DF: n[0], MF: 0, FW: n[1] } : { DF: n[0], MF: n[1], FW: n[2] };
};

const roleSlots = (formatCode: string | null | undefined, role: RoleKey) =>
  getSlots(formatCode).filter(sl => sl.role === role).sort((a, b) => a.x - b.x || b.y - a.y);

/** Pick `n` slots of a line, spread evenly across the width (1 → most central). */
function spread(list: PositionSlot[], n: number): PositionSlot[] {
  if (n <= 0 || list.length === 0) return [];
  if (n === 1) return [[...list].sort((a, b) => Math.abs(a.x - 50) - Math.abs(b.x - 50) || b.y - a.y)[0]];
  if (n >= list.length) return [...list, ...Array(n - list.length).fill(list[list.length - 1])];
  const out: PositionSlot[] = [];
  for (let k = 0; k < n; k++) out.push(list[Math.round((k * (list.length - 1)) / (n - 1))]);
  return out;
}

/** Shapes playable in this format for a given number of outfield players. */
export function presetsFor(formatCode: string | null | undefined, outfield: number): FormationPreset[] {
  const f = getFormat(formatCode);
  const avail = { DF: roleSlots(formatCode, "DF").length, MF: roleSlots(formatCode, "MF").length, FW: roleSlots(formatCode, "FW").length };
  const named: FormationPreset[] = Object.entries(NAMED_SHAPES[f.code] ?? {})
    .filter(([, codes]) => codes.length - 1 === outfield)
    .map(([name, codes]) => ({ name, counts: countsOfSlots(codes, formatCode), slots: codes }));
  const counted = (f.sport === "soccer" ? SOCCER_SHAPES : FUTSAL_SHAPES)
    .map(name => ({ name, counts: shapeCounts(name) }))
    .filter(p => p.counts.DF + p.counts.MF + p.counts.FW === outfield && p.counts.DF <= avail.DF && p.counts.MF <= avail.MF && p.counts.FW <= avail.FW && p.counts.DF >= 1)
    .filter(p => !named.some(n => n.name === p.name));
  return [...named, ...counted];
}

/** Named shape's outfield slots in back-to-front, left-to-right order (matches the player order autoSlots uses). */
const orderedOutfield = (codes: string[], formatCode?: string | null) =>
  codes
    .map(c => getSlot(c, formatCode))
    .filter((sl): sl is PositionSlot => !!sl && sl.role !== "GK")
    .sort((a, b) => ROLE_RANK[a.role] - ROLE_RANK[b.role] || a.x - b.x || b.y - a.y);

const ROLE_RANK: Record<string, number> = { GK: 0, DF: 1, MF: 2, FW: 3 };
const idsIn = (raw: any): number[] => (raw == null ? [] : (Array.isArray(raw) ? raw : [raw]).map(Number).filter(n => !Number.isNaN(n)));

/**
 * Slot every on-pitch player of a lineup unit.
 * - `preset` given → that shape (players may change line: deepest players fill the back line).
 * - otherwise → the shape matching the unit's current role counts, keeping each player's role.
 * Existing `_slot` codes are ignored (call only when you want a fresh layout).
 */
export function autoSlots(unit: any, formatCode: string | null | undefined, preset?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!unit || typeof unit !== "object") return out;
  const byRole: Record<RoleKey, number[]> = { GK: idsIn(unit.GK ?? unit.gk), DF: idsIn(unit.DF ?? unit.df), MF: idsIn(unit.MF ?? unit.mf), FW: idsIn(unit.FW ?? unit.fw) };
  const gkSlot = roleSlots(formatCode, "GK")[0]?.code ?? "GK";
  byRole.GK.forEach(id => (out[String(id)] = gkSlot));

  // named shape asked for, or the club default when the lines fit it (4-2-3-1 for a 4/3/3 role split)
  let named = namedShape(formatCode, preset);
  if (!preset) {
    const def = namedShape(formatCode, defaultShape(formatCode));
    const dc = def ? countsOfSlots(def, formatCode) : null;
    if (def && dc && dc.DF === byRole.DF.length && dc.MF === byRole.MF.length && dc.FW === byRole.FW.length) named = def;
  }
  if (named) {
    const slotsInOrder = orderedOutfield(named, formatCode);
    [...byRole.DF, ...byRole.MF, ...byRole.FW].forEach((id, i) => {
      const t = slotsInOrder[i] ?? slotsInOrder[slotsInOrder.length - 1];
      if (t) out[String(id)] = t.code;
    });
    return out;
  }
  const counts = preset ? shapeCounts(preset) : { DF: byRole.DF.length, MF: byRole.MF.length, FW: byRole.FW.length };
  const targets: PositionSlot[] = [
    ...spread(roleSlots(formatCode, "DF"), counts.DF),
    ...spread(roleSlots(formatCode, "MF"), counts.MF),
    ...spread(roleSlots(formatCode, "FW"), counts.FW),
  ];
  // keep each line's left→right order of the target slots
  const outfield = [...byRole.DF, ...byRole.MF, ...byRole.FW];
  outfield.forEach((id, i) => {
    const t = targets[i] ?? targets[targets.length - 1];
    if (t) out[String(id)] = t.code;
  });
  return out;
}

/** Shape label ("2-2-1") for a slot map, by line. */
export function shapeOf(slotMap: Record<string, string>, formatCode?: string | null): string {
  const used = new Set(Object.values(slotMap));
  const named = Object.entries(NAMED_SHAPES[getFormat(formatCode).code] ?? {}).find(
    ([, codes]) => codes.filter(c => c !== "GK").every(c => used.has(c)) && [...used].filter(c => getSlot(c, formatCode)?.role !== "GK").length === codes.length - 1
  );
  if (named) return named[0];
  const c = { DF: 0, MF: 0, FW: 0 };
  Object.values(slotMap).forEach(code => {
    const r = getSlot(code, formatCode)?.role;
    if (r && r !== "GK") c[r]++;
  });
  return c.MF ? `${c.DF}-${c.MF}-${c.FW}` : `${c.DF}-${c.FW}`;
}

export const ROLE_ORDER_RANK = ROLE_RANK;

/**
 * Keep the detailed slots (`_slot`) of a lineup unit after its role arrays were edited:
 * a player keeps their slot only if they are still on the pitch in a role that matches it.
 * (Saving quarter scores/lineups used to rebuild the unit and silently drop every slot.)
 */
export function carrySlots(previousUnit: any, nextUnit: Record<string, number[]>, formatCode?: string | null): Record<string, any> {
  const prev = slotMapOf(previousUnit);
  const kept: Record<string, string> = {};
  (["GK", "DF", "MF", "FW"] as const).forEach(role => {
    (nextUnit[role] ?? []).forEach(id => {
      const code = prev[String(id)];
      if (code && (getSlot(code, formatCode)?.role ?? ALL_SLOTS[code]?.role) === role) kept[String(id)] = code;
    });
  });
  return Object.keys(kept).length ? { ...nextUnit, _slot: kept } : { ...nextUnit };
}

// ─────────────────────────────────────────────────────────────
// One-step lineup editing: the detailed slot decides the role
// ─────────────────────────────────────────────────────────────

/** Editable view of a lineup unit: who stands on which slot, who sits on the bench. */
export interface SlotLineup {
  slots: Record<string, string>; // playerId → slot code
  bench: number[];
}

/**
 * Read a stored unit as slot assignments. Players in a role without a stored slot get the
 * slot the formation layout would give them, so old lineups open already placed.
 * Only ids in `pool` are kept (removed roster players drop out).
 */
export function readSlotLineup(unit: any, formatCode: string | null | undefined, pool?: Set<number>): SlotLineup {
  const keep = (id: number) => !pool || pool.has(id);
  const stored = slotMapOf(unit);
  const auto = autoSlots(unit, formatCode);
  const fmtSlots = getSlots(formatCode);
  const slots: Record<string, string> = {};
  (["GK", "DF", "MF", "FW"] as const).forEach(role => {
    idsIn(unit?.[role] ?? unit?.[role.toLowerCase()]).filter(keep).forEach(id => {
      const k = String(id);
      const own = stored[k];
      const ownRole = own ? getSlot(own, formatCode)?.role : null;
      let code = own && ownRole === role ? own : auto[k] ?? fmtSlots.find(s => s.role === role)?.code ?? role;
      // two players on one spot (half-stored data) → next free spot of the same line
      if (Object.values(slots).includes(code)) code = fmtSlots.find(s => s.role === role && !Object.values(slots).includes(s.code))?.code ?? code;
      slots[k] = code;
    });
  });
  const bench = idsIn(unit?.Bench ?? unit?.bench).filter(id => keep(id) && !slots[String(id)]);
  return { slots: normalizeToDefaultShape(slots, formatCode), bench };
}

/** Write slot assignments back as a stored unit (role arrays + `_slot`), keeping other keys (e.g. `formation`). */
export function writeSlotLineup(base: any, lineup: SlotLineup, formatCode: string | null | undefined): Record<string, any> {
  const next: any = { ...(base && typeof base === "object" ? base : {}), GK: [], DF: [], MF: [], FW: [], Bench: [] as number[], _slot: {} as Record<string, string> };
  ["gk", "df", "mf", "fw", "bench"].forEach(k => delete next[k]);
  // stable order: back to front, then left to right
  const entries = Object.entries(lineup.slots)
    .map(([pid, code]) => ({ id: Number(pid), code, sl: getSlot(code, formatCode) }))
    .sort((a, b) => (ROLE_RANK[a.sl?.role ?? "MF"] - ROLE_RANK[b.sl?.role ?? "MF"]) || ((a.sl?.x ?? 50) - (b.sl?.x ?? 50)));
  entries.forEach(({ id, code, sl }) => {
    next[sl?.role ?? "MF"].push(id);
    next._slot[String(id)] = code;
  });
  next.Bench = lineup.bench.filter(id => !lineup.slots[String(id)]);
  if (!Object.keys(next._slot).length) delete next._slot;
  return next;
}

/**
 * Put a player on a slot (or the bench with `code = null`).
 * Whoever stood on that slot swaps into the moved player's old place (slot or bench).
 */
export function placePlayer(lineup: SlotLineup, playerId: number, code: string | null): SlotLineup {
  const k = String(playerId);
  const slots = { ...lineup.slots };
  let bench = lineup.bench.filter(id => id !== playerId);
  const prevCode = slots[k] ?? null;
  delete slots[k];
  if (code) {
    const occupant = Object.keys(slots).find(pid => slots[pid] === code);
    if (occupant) {
      delete slots[occupant];
      if (prevCode) slots[occupant] = prevCode;
      else bench = [...bench, Number(occupant)];
    }
    slots[k] = code;
  } else {
    bench = [...bench, playerId];
  }
  return { slots, bench };
}

/** Re-lay the on-pitch players into a formation preset (GK stays in goal). */
export function applyShape(lineup: SlotLineup, formatCode: string | null | undefined, preset: string): SlotLineup {
  const unit: any = { GK: [], DF: [], MF: [], FW: [] };
  Object.entries(lineup.slots)
    .map(([pid, code]) => ({ id: Number(pid), sl: getSlot(code, formatCode) }))
    .sort((a, b) => (ROLE_RANK[a.sl?.role ?? "MF"] - ROLE_RANK[b.sl?.role ?? "MF"]) || ((a.sl?.x ?? 50) - (b.sl?.x ?? 50)))
    .forEach(({ id, sl }) => unit[sl?.role ?? "MF"].push(id));
  return { slots: autoSlots(unit, formatCode, preset), bench: lineup.bench };
}

/** Slot codes a formation preset uses in this format (for highlighting the target spots). */
export function shapeSlotCodes(formatCode: string | null | undefined, preset: string): string[] {
  const named = namedShape(formatCode, preset);
  if (named) return named;
  const c = shapeCounts(preset);
  return [
    roleSlots(formatCode, "GK")[0]?.code ?? "GK",
    ...spread(roleSlots(formatCode, "DF"), c.DF).map(s => s.code),
    ...spread(roleSlots(formatCode, "MF"), c.MF).map(s => s.code),
    ...spread(roleSlots(formatCode, "FW"), c.FW).map(s => s.code),
  ];
}

/** Players on the pitch for a format ("futsal5" → 5, "s11" → 11). */
export const playersOnPitch = (formatCode?: string | null) => Number(getFormat(formatCode).code.replace(/\D/g, "")) || 5;

/**
 * The club plays a fixed shape per format (4-2-3-1 in 11-a-side). A stored layout with the same
 * role split but other spots (e.g. an old 4-3-3: L-DM/DM/R-DM or LCM/DM/RCM) is re-laid onto the
 * default shape, keeping each line's left-to-right order. Other layouts are returned unchanged.
 */
export function normalizeToDefaultShape(slotMap: Record<string, string>, formatCode?: string | null): Record<string, string> {
  const def = defaultShape(formatCode);
  const codes = def ? namedShape(formatCode, def) : null;
  if (!def || !codes) return slotMap;
  const entries = Object.entries(slotMap).map(([pid, code]) => ({ pid, code, sl: getSlot(code, formatCode) }));
  if (entries.some(e => !e.sl)) return slotMap;
  if (shapeOf(slotMap, formatCode) === def) return slotMap;
  const want = countsOfSlots(codes, formatCode);
  const have = countsOfSlots(entries.map(e => e.code), formatCode);
  const gk = entries.filter(e => e.sl!.role === "GK");
  if (gk.length !== 1 || want.DF !== have.DF || want.MF !== have.MF || want.FW !== have.FW) return slotMap;
  const players = entries.filter(e => e.sl!.role !== "GK").sort((a, b) => ROLE_RANK[a.sl!.role] - ROLE_RANK[b.sl!.role] || a.sl!.x - b.sl!.x);
  const targets = orderedOutfield(codes, formatCode);
  const out: Record<string, string> = { [gk[0].pid]: codes[0] };
  players.forEach((p, i) => { out[p.pid] = targets[i].code; });
  return out;
}

/** A unit's stored slots as the app shows them (11-a-side layouts snapped to the club's 4-2-3-1). */
export const effectiveSlotMap = (unit: any, formatCode?: string | null): Record<string, string> =>
  normalizeToDefaultShape(slotMapOf(unit), formatCode);
