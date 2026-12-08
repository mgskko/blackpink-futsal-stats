import { describe, expect, it } from "vitest";
import { decideNavKind } from "./navMotion";

describe("decideNavKind", () => {
  it("drills down with a push", () => {
    expect(decideNavKind("/", "/match/3", "PUSH")).toBe("push");
    expect(decideNavKind("/player/2", "/player/5", "PUSH")).toBe("push");
  });
  it("cross-fades between tab roots, whichever way you get there", () => {
    expect(decideNavKind("/", "/stats", "PUSH")).toBe("tab");
    expect(decideNavKind("/player/2", "/stats", "PUSH")).toBe("tab");
    expect(decideNavKind("/stats", "/players", "POP")).toBe("tab");
  });
  it("pops back, but pushes on browser forward", () => {
    expect(decideNavKind("/match/3", "/", "POP")).toBe("pop");
    expect(decideNavKind("/", "/match/3", "POP", { forward: true })).toBe("push");
  });
  it("never double-animates Safari's own swipe-back, redirects or no-ops", () => {
    expect(decideNavKind("/match/3", "/", "POP", { nativeGesture: true })).toBe("none");
    expect(decideNavKind("/clubhouse", "/guide", "REPLACE")).toBe("none");
    expect(decideNavKind("/stats", "/stats", "PUSH")).toBe("none");
  });
});
