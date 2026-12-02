import { describe, expect, it } from "vitest";
import { applyShape, autoSlots, carrySlots, defaultShape, placePlayer, presetsFor, readSlotLineup, shapeOf, shapeSlotCodes, writeSlotLineup } from "./positions";

describe("carrySlots", () => {
  it("keeps slots for players still in a matching role and drops the rest", () => {
    const prev = { GK: [1], DF: [2], MF: [3], FW: [4], _slot: { "1": "GK", "2": "FIXO", "3": "L-ALA", "4": "PIVO" } };
    const next = { GK: [1], DF: [2], MF: [], FW: [3, 4], Bench: [] };
    expect(carrySlots(prev, next, "futsal6")._slot).toEqual({ "1": "GK", "2": "FIXO", "4": "PIVO" });
  });
});

describe("formation presets", () => {
  it("lists playable futsal 6v6 shapes for 5 outfield players", () => {
    const names = presetsFor("futsal6", 5).map(p => p.name);
    expect(names).toContain("1-2-2");
    expect(names).toContain("2-2-1");
  });

  it("offers the classic 5v5 shapes", () => {
    const names = presetsFor("futsal5", 4).map(p => p.name);
    expect(names).toEqual(expect.arrayContaining(["1-2-1", "2-2", "3-1"]));
  });

  it("spreads a line across distinct slots instead of stacking", () => {
    const slots = autoSlots({ GK: [1], DF: [2, 3], MF: [4, 5], FW: [6] }, "futsal6");
    expect(new Set(Object.values(slots)).size).toBe(6);
    expect(shapeOf(slots, "futsal6")).toBe("2-2-1");
  });

  it("re-slots into a requested football shape", () => {
    const unit = { GK: [1], DF: [2, 3, 4], MF: [5, 6, 7, 8], FW: [9, 10, 11] };
    const slots = autoSlots(unit, "s11", "4-3-3");
    expect(shapeOf(slots, "s11")).toBe("4-3-3");
  });
});

describe("one-step slot lineup", () => {
  it("reads legacy role-only lineups as placed slots and round-trips", () => {
    const unit = { GK: [1], DF: [2, 3], MF: [4], FW: [5], Bench: [6] };
    const l = readSlotLineup(unit, "futsal6");
    expect(Object.keys(l.slots).length).toBe(5);
    expect(l.slots["1"]).toBe("GK");
    expect(new Set(Object.values(l.slots)).size).toBe(5);
    expect(l.bench).toEqual([6]);
    const out = writeSlotLineup(unit, l, "futsal6");
    expect(out.GK).toEqual([1]);
    expect(out.DF.sort()).toEqual([2, 3]);
    expect(out.Bench).toEqual([6]);
    expect(Object.keys(out._slot).length).toBe(5);
  });

  it("the slot decides the role and occupied slots swap", () => {
    let l = readSlotLineup({ GK: [1], DF: [2], FW: [3], Bench: [4], _slot: { 1: "GK", 2: "FIXO", 3: "PIVO" } }, "futsal5");
    l = placePlayer(l, 4, "PIVO"); // bench player takes PIVO → 3 goes to bench
    expect(l.slots["4"]).toBe("PIVO");
    expect(l.bench).toEqual([3]);
    l = placePlayer(l, 2, "PIVO"); // swap 2 (FIXO) with 4 (PIVO)
    expect(l.slots["2"]).toBe("PIVO");
    expect(l.slots["4"]).toBe("FIXO");
    const out = writeSlotLineup({ formation: "x" }, l, "futsal5");
    expect(out.FW).toEqual([2]);
    expect(out.DF).toEqual([4]);
    expect(out.formation).toBe("x");
    l = placePlayer(l, 2, null);
    expect(l.bench).toContain(2);
  });

  it("drops players outside the pool and applies a shape", () => {
    const l = readSlotLineup({ GK: [1], DF: [2, 3], MF: [4], FW: [5, 9] }, "futsal6", new Set([1, 2, 3, 4, 5]));
    expect(l.slots["9"]).toBeUndefined();
    const s = applyShape(l, "futsal6", "1-2-1");
    expect(shapeOf(s.slots, "futsal6")).toBe("1-2-1");
    expect(s.slots["1"]).toBe("GK");
  });
});

describe("4-2-3-1 default (11-a-side)", () => {
  const unit = { GK: [1], DF: [2, 3, 4, 5], MF: [6, 7, 8], FW: [9, 10, 11] };
  it("is the default and the first preset", () => {
    expect(defaultShape("s11")).toBe("4-2-3-1");
    expect(presetsFor("s11", 10)[0].name).toBe("4-2-3-1");
    expect(defaultShape("futsal5")).toBeNull();
  });
  it("lays a 4/3/3 role split out as 4-2-3-1 and names it", () => {
    const slots = autoSlots(unit, "s11");
    expect(new Set(Object.values(slots)).size).toBe(11);
    expect(Object.values(slots)).toEqual(expect.arrayContaining(["L-DM", "R-DM", "AM", "LW", "RW", "ST"]));
    expect(shapeOf(slots, "s11")).toBe("4-2-3-1");
  });
  it("tells 4-3-3 apart from 4-2-3-1", () => {
    const slots = autoSlots(unit, "s11", "4-3-3");
    expect(shapeOf(slots, "s11")).toBe("4-3-3");
    expect(shapeSlotCodes("s11", "4-3-3")).toContain("LCM");
  });
});

describe("fixed 4-2-3-1", () => {
  it("re-lays an old 11-a-side 4-3-3 layout onto 4-2-3-1", async () => {
    const { normalizeToDefaultShape } = await import("./positions");
    const old = { 1: "GK", 2: "LB", 3: "CB-L", 4: "CB-R", 5: "RB", 6: "L-DM", 7: "DM", 8: "R-DM", 9: "LW", 10: "ST", 11: "RW" };
    const n = normalizeToDefaultShape(old, "s11");
    expect(shapeOf(n, "s11")).toBe("4-2-3-1");
    expect(n[6]).toBe("L-DM");
    expect(n[7]).toBe("AM");
    expect(n[8]).toBe("R-DM");
    expect(n[10]).toBe("ST");
  });
  it("leaves other role splits and futsal alone", async () => {
    const { normalizeToDefaultShape } = await import("./positions");
    const threeBack = { 1: "GK", 2: "CB-L", 3: "CB", 4: "CB-R", 5: "L-DM", 6: "R-DM", 7: "LB", 8: "RB", 9: "LW", 10: "ST", 11: "RW" };
    expect(normalizeToDefaultShape(threeBack, "s11")).toEqual(threeBack);
    const fut = { 1: "GK", 2: "FIXO", 3: "L-ALA", 4: "R-ALA", 5: "PIVO" };
    expect(normalizeToDefaultShape(fut, "futsal5")).toEqual(fut);
  });
  it("opens old lineups in the editor as 4-2-3-1", () => {
    const unit = { GK: [1], DF: [2, 3, 4, 5], MF: [6, 7, 8], FW: [9, 10, 11], _slot: { 1: "GK", 2: "LB", 3: "CB-L", 4: "CB-R", 5: "RB", 6: "LCM", 7: "DM", 8: "RCM", 9: "LW", 10: "ST", 11: "RW" } };
    expect(shapeOf(readSlotLineup(unit, "s11").slots, "s11")).toBe("4-2-3-1");
  });
});
