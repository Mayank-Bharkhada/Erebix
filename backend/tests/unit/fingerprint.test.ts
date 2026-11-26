// UNIT TESTS — FingerprintService
// Feature: ai-web-agent-platform

import { describe, it, expect } from "vitest";
import FingerprintService from "@/services/browser/modules/fingerprint/domain/service.fingerprint";

const REQUIRED_FIELDS = [
  "userAgent",
  "viewport",
  "locale",
  "timezone",
  "platform",
  "canvasNoise",
  "webglVendor",
  "webglRenderer",
  "audioContextSeed",
] as const;

describe("FingerprintService", () => {
  // Property 15: all required fields present and valid for any domain
  it("returns a complete fingerprint with all required fields", () => {
    const fp = FingerprintService.generate("example.com");
    for (const field of REQUIRED_FIELDS) {
      expect(fp[field], `field '${field}' should be defined`).toBeDefined();
    }
  });

  it("viewport has width and height as positive numbers", () => {
    const { viewport } = FingerprintService.generate("test.com");
    expect(typeof viewport.width).toBe("number");
    expect(typeof viewport.height).toBe("number");
    expect(viewport.width).toBeGreaterThan(0);
    expect(viewport.height).toBeGreaterThan(0);
  });

  it("canvasNoise is a float strictly between 0 and 1", () => {
    for (let i = 0; i < 50; i++) {
      const { canvasNoise } = FingerprintService.generate("test.com");
      expect(canvasNoise).toBeGreaterThan(0);
      expect(canvasNoise).toBeLessThan(1);
    }
  });

  it("is stable for the same identity profile", () => {
    FingerprintService.clear();
    const first = FingerprintService.generate("org-1:user-1:example.com");
    const second = FingerprintService.generate("org-1:user-1:example.com");
    expect(second).toEqual(first);
  });

  it("gives different identities different profiles", () => {
    FingerprintService.clear();
    const first = FingerprintService.generate("org-1:user-1:example.com");
    const second = FingerprintService.generate("org-2:user-1:example.com");
    expect(REQUIRED_FIELDS.some((f) => JSON.stringify(first[f]) !== JSON.stringify(second[f]))).toBe(true);
  });

  it("userAgent is a non-empty string", () => {
    const { userAgent } = FingerprintService.generate("test.com");
    expect(typeof userAgent).toBe("string");
    expect(userAgent.length).toBeGreaterThan(0);
  });
});
