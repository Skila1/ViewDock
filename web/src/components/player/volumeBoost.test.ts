import { describe, expect, it } from "vitest";
import { clampPartyVolume, partyGain } from "./volumeBoost";

describe("party volume", () => {
  it("rounds to 50% steps within plus or minus 500%", () => {
    expect(clampPartyVolume(120)).toBe(100);
    expect(clampPartyVolume(130)).toBe(150);
    expect(clampPartyVolume(-130)).toBe(-150);
    expect(clampPartyVolume(900)).toBe(500);
    expect(clampPartyVolume(-900)).toBe(-500);
    expect(clampPartyVolume(0)).toBe(0);
  });

  it("raises by the percentage and lowers by its inverse", () => {
    expect(partyGain(0)).toBe(1);
    expect(partyGain(100)).toBe(2);
    expect(partyGain(500)).toBe(6);
    expect(partyGain(-100)).toBe(0.5);
    expect(partyGain(-500)).toBeCloseTo(1 / 6);
  });
});
