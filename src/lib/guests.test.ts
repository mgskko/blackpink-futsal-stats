import { describe, expect, it } from "vitest";
import { isGuestPlayer, withoutGuests } from "./guests";

describe("guests", () => {
  it("matches every 용병 account and the is_guest flag", () => {
    ["용병", "용병1", "용병2", "용병3", "용병 12", " 용병4 "].forEach(name => expect(isGuestPlayer({ name })).toBe(true));
    expect(isGuestPlayer({ name: "고명석", is_guest: true })).toBe(true);
    expect(isGuestPlayer({ name: "용병왕" })).toBe(false);
    expect(withoutGuests([{ name: "용병3" }, { name: "이래현" }]).map(p => p.name)).toEqual(["이래현"]);
  });
});
