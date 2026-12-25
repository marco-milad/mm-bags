import { describe, it, expect } from "vitest";
import { bucketForMaterial } from "@/lib/material-buckets";
import { materialName } from "@/lib/materials-config";

// Owner, 2026-12-17: every suitcase is PP silicone or ABS, said exactly.
describe("luggage materials", () => {
  it("files PP silicone and ABS under their own buckets", () => {
    expect(bucketForMaterial("PP Silicone")).toMatchObject({ id: "pp-silicone", ar: "PP سيليكون" });
    expect(bucketForMaterial("Polypropylene").id).toBe("pp-silicone");
    expect(bucketForMaterial("ABS").id).toBe("abs");
  });

  it("names them per locale", () => {
    expect(materialName("PP Silicone", "ar")).toBe("PP سيليكون");
    expect(materialName("PP Silicone", "en")).toBe("PP Silicone");
    expect(materialName("ABS", "ar")).toBe("ABS فايبر");
    expect(materialName("ABS", "en")).toBe("ABS");
  });

  it("calls unnamed fabric «قماش» in the filter and on the product page", () => {
    expect(bucketForMaterial("Fabric")).toMatchObject({ id: "fabric", ar: "قماش" });
    expect(materialName("Fabric", "ar")).toBe("قماش");
    expect(materialName("Fabric", "en")).toBe("Fabric");
    // A named fibre keeps its own family.
    expect(bucketForMaterial("Polyester Fabric").id).toBe("nylon");
    expect(bucketForMaterial("Canvas").id).toBe("canvas");
  });

  it("does not read PP into other words", () => {
    expect(bucketForMaterial("Ripstop Nylon").id).toBe("nylon");
    expect(materialName("Polyester", "ar")).toBe("نايلون / بوليستر");
  });
});
