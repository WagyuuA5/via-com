import { describe, expect, it } from "vitest";
import { isForceEmptyDataEnabled } from "../empty-data-hook";

describe("FORCE_EMPTY_DATA hook safety (Phase 13 Part 1.2)", () => {
  it("enables only when NODE_ENV !== production and VERCEL_ENV is unset", () => {
    expect(
      isForceEmptyDataEnabled({ NODE_ENV: "development", FORCE_EMPTY_DATA: "1" })
    ).toBe(true);
    expect(
      isForceEmptyDataEnabled({ NODE_ENV: "test", FORCE_EMPTY_DATA: "1" })
    ).toBe(true);
    expect(
      isForceEmptyDataEnabled({ NODE_ENV: "development", FORCE_EMPTY_DATA: "0" })
    ).toBe(false);
  });

  it("never activates in production or when VERCEL_ENV is set", () => {
    expect(
      isForceEmptyDataEnabled({ NODE_ENV: "production", FORCE_EMPTY_DATA: "1" })
    ).toBe(false);
    expect(
      isForceEmptyDataEnabled({
        NODE_ENV: "development",
        VERCEL_ENV: "preview",
        FORCE_EMPTY_DATA: "1",
      })
    ).toBe(false);
    expect(
      isForceEmptyDataEnabled({
        NODE_ENV: "development",
        VERCEL_ENV: "production",
        FORCE_EMPTY_DATA: "1",
      })
    ).toBe(false);
  });
});
