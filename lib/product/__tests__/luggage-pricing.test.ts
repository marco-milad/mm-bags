import { describe, expect, it } from "vitest";
import { BS_SET_CUT, BS_SINGLE_CUTS, singlePrices, tidyPrice } from "../luggage-pricing";

describe("tidyPrice", () => {
  it("keeps the store's price endings", () => {
    for (const x of [849, 3099, 4349, 3325, 2825, 1050, 900]) expect(tidyPrice(x)).toBe(x);
  });

  it("moves odd amounts to the nearest 25", () => {
    expect(tidyPrice(3874 - BS_SET_CUT)).toBe(3675);
    expect(tidyPrice(1399 - 75)).toBe(1325);
    expect(tidyPrice(1349 - 75)).toBe(1275);
    expect(tidyPrice(1199 - 75)).toBe(1125);
  });
});

describe("BS cuts", () => {
  it("leaves the three singles 200 under in total, like the set", () => {
    expect(BS_SINGLE_CUTS.reduce((a, b) => a + b, 0)).toBe(BS_SET_CUT);
  });
});

describe("singlePrices", () => {
  it("reproduces the AirPlane / ET singles from a 3,750 set", () => {
    expect(singlePrices(3750)).toEqual([1100, 1575, 1900]);
  });

  it("keeps the set cheaper than its three cases bought alone", () => {
    for (const set of [2699, 2949, 3550, 3650]) {
      const sum = singlePrices(set).reduce((a, b) => a + b, 0);
      expect(sum).toBeGreaterThan(set);
    }
  });
});
