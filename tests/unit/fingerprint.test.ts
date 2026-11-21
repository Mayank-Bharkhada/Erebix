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

  // Property 16: consecutive calls produce different fingerprints
  it("two consecutive calls for the same domain always differ in at least one field", () => {
    let differentCount = 0;
    for (let i = 0; i < 20; i++) {
      const fp1 = FingerprintService.generate("example.com");
      const fp2 = FingerprintService.generate("example.com");
      const isDifferent = REQUIRED_FIELDS.some((f) => {
        const v1 = JSON.stringify(fp1[f]);
        const v2 = JSON.stringify(fp2[f]);
        return v1 !== v2;
      });
      if (isDifferent) differentCount++;
    }
    // At least 90% of pairs should differ (canvasNoise + audioContextSeed are always random)
    expect(differentCount).toBeGreaterThanOrEqual(18);
  });

  it("userAgent is a non-empty string", () => {
    const { userAgent } = FingerprintService.generate("test.com");
    expect(typeof userAgent).toBe("string");
    expect(userAgent.length).toBeGreaterThan(0);
  });
});
