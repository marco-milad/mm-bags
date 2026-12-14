import { afterEach, describe, expect, it, vi } from "vitest";
import { isLocalTraffic } from "@/lib/analytics/local";

afterEach(() => vi.unstubAllEnvs());

describe("isLocalTraffic", () => {
  it("spots a local run and nothing else", () => {
    expect(isLocalTraffic("localhost:3000")).toBe(true);
    expect(isLocalTraffic("127.0.0.1:3100")).toBe(true);
    expect(isLocalTraffic("mm-bags.vercel.app")).toBe(false);
    expect(isLocalTraffic("localhost.example.com")).toBe(false);
    expect(isLocalTraffic(null)).toBe(false);
  });
  it("can be switched off for the e2e suite", () => {
    vi.stubEnv("ANALYTICS_ALLOW_LOCAL", "1");
    expect(isLocalTraffic("localhost:3000")).toBe(false);
  });
});
