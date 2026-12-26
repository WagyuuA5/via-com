import { describe, expect, it } from "vitest";
import {
  isDeployedHostRuntime,
  isProductionRuntime,
} from "../runtime-env";
import {
  assertAdminHostInProduction,
  isProductionRequiringAdminHost,
} from "../surface";

describe("host-agnostic runtime detection (Phase 17 — Netlify & any host)", () => {
  it("detects production on Netlify (CONTEXT=production), APP_ENV=production, Vercel, and generic Node", () => {
    expect(isProductionRuntime({ CONTEXT: "production" })).toBe(true);
    expect(isProductionRuntime({ APP_ENV: "production" })).toBe(true);
    expect(isProductionRuntime({ VERCEL_ENV: "production" })).toBe(true);
    expect(isProductionRuntime({ NODE_ENV: "production" })).toBe(true);
  });

  it("treats Netlify deploy-preview / branch-deploy and local dev as non-production", () => {
    expect(
      isProductionRuntime({ NODE_ENV: "production", CONTEXT: "deploy-preview" })
    ).toBe(false);
    expect(
      isProductionRuntime({ NODE_ENV: "production", CONTEXT: "branch-deploy" })
    ).toBe(false);
    expect(
      isProductionRuntime({ NODE_ENV: "production", APP_ENV: "preview" })
    ).toBe(false);
    expect(isProductionRuntime({ NODE_ENV: "development" })).toBe(false);
  });

  it("marks Netlify, Vercel, and production as deployed hosts (blocking local-only test hooks)", () => {
    expect(isDeployedHostRuntime({ NETLIFY: "true", NODE_ENV: "development" })).toBe(true);
    expect(isDeployedHostRuntime({ CONTEXT: "deploy-preview" })).toBe(true);
    expect(isDeployedHostRuntime({ VERCEL: "1" })).toBe(true);
    expect(isDeployedHostRuntime({ NODE_ENV: "production" })).toBe(true);
    expect(isDeployedHostRuntime({ NODE_ENV: "development" })).toBe(false);
  });

  it("enforces ADMIN_HOST requirement on Netlify production unless explicitly overridden", () => {
    expect(
      isProductionRequiringAdminHost({ CONTEXT: "production" })
    ).toBe(true);
    expect(() =>
      assertAdminHostInProduction({ CONTEXT: "production" })
    ).toThrow(/ADMIN_HOST/);
    expect(() =>
      assertAdminHostInProduction({
        CONTEXT: "production",
        ADMIN_HOST: "admin-viacomputer.netlify.app",
      })
    ).not.toThrow();
  });
});
