import { describe, expect, it } from "vitest";
import { isForceEmptyDataEnabled } from "../empty-data-hook";

describe("FORCE_EMPTY_DATA hook safety (Phase 13 Part 1.2 & Phase 17)", () => {
  it("enables only in local development/test with no deployed host env", () => {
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

  it("never activates in production or on Netlify/Vercel preview or production", () => {
    expect(
      isForceEmptyDataEnabled({ NODE_ENV: "production", FORCE_EMPTY_DATA: "1" })
    ).toBe(false);
    expect(
      isForceEmptyDataEnabled({
        NODE_ENV: "development",
        NETLIFY: "true",
        FORCE_EMPTY_DATA: "1",
      })
    ).toBe(false);
    expect(
      isForceEmptyDataEnabled({
        NODE_ENV: "development",
        CONTEXT: "deploy-preview",
        FORCE_EMPTY_DATA: "1",
      })
    ).toBe(false);
    expect(
      isForceEmptyDataEnabled({
        NODE_ENV: "development",
        CONTEXT: "production",
        FORCE_EMPTY_DATA: "1",
      })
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
