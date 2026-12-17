import { describe, expect, it } from "vitest";
import { lockName, luggageHighlights, wheelName } from "../features";

describe("luggage features", () => {
  it("names the known locks and wheels in both languages", () => {
    expect(lockName("Combination Lock", "ar")).toBe("قفل رقمي");
    expect(lockName("TSA Lock", "ar")).toBe("قفل رقمي TSA");
    expect(wheelName("Double 360° Spinner", "ar")).toBe("عجلات مزدوجة ٣٦٠ درجة");
    expect(wheelName("360° Spinner", "en")).toBe("360° wheels");
  });

  it("leaves a value it doesn't know as the admin typed it", () => {
    expect(lockName("معدن", "ar")).toBe("معدن");
    expect(wheelName("350", "ar")).toBe("350");
  });

  it("shows only what the product states, and nothing for a bag without 360° wheels", () => {
    const suitcase = { lock_type: "Combination Lock", wheel_type: "Double 360° Spinner", is_expandable: true };
    expect(luggageHighlights(suitcase, "ar").map((h) => h.label)).toEqual([
      "قفل رقمي", "سوستة توسيع", "عجلات مزدوجة ٣٦٠ درجة",
    ]);
    expect(luggageHighlights({ ...suitcase, lock_type: null, is_expandable: false }, "en").map((h) => h.key)).toEqual(["wheels"]);
    // The packing cubes carry "معدن" / "350" by mistake.
    expect(luggageHighlights({ lock_type: "معدن", wheel_type: "350", is_expandable: true }, "ar")).toEqual([]);
    expect(luggageHighlights({ lock_type: null, wheel_type: null, is_expandable: true }, "ar")).toEqual([]);
  });
});
