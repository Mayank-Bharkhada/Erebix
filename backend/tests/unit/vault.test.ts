// UNIT TESTS — VaultModule (AES-256-GCM)
// Feature: ai-web-agent-platform

import { describe, it, expect } from "vitest";
import VaultModule from "@/services/credentials/modules/vault/domain/service.vault";

describe("VaultModule", () => {
  // Property 6: encrypt/decrypt round-trip
  it("decrypts back to original plaintext for any input", () => {
    const cases = ["hello", "p@ssw0rd!", "a", "x".repeat(1000), "日本語テスト"];
    for (const plaintext of cases) {
      const encrypted = VaultModule.encrypt(plaintext);
      const decrypted = VaultModule.decrypt(encrypted);
      expect(decrypted).toBe(plaintext);
    }
  });

  // Property 6: two encryptions of the same value produce different IVs
  it("produces a unique IV on every encryption call", () => {
    const { iv: iv1 } = VaultModule.encrypt("same-value");
    const { iv: iv2 } = VaultModule.encrypt("same-value");
    expect(iv1).not.toBe(iv2);
  });

  // Property 7: tampered authTag always throws
  it("throws on tampered authTag (never silently decrypts)", () => {
    const payload = VaultModule.encrypt("sensitive-data");
    const tampered = { ...payload, authTag: "00".repeat(16) };
    expect(() => VaultModule.decrypt(tampered)).toThrow();
  });

  // Property 7: tampered encryptedValue always throws
  it("throws on tampered encryptedValue", () => {
    const payload = VaultModule.encrypt("sensitive-data");
    // Flip the last byte of the ciphertext to guarantee a change
    const lastChar = payload.encryptedValue.slice(-1);
    const flippedChar = lastChar === "0" ? "1" : "0";
    const tampered = { ...payload, encryptedValue: payload.encryptedValue.slice(0, -1) + flippedChar };
    expect(() => VaultModule.decrypt(tampered)).toThrow();
  });

  it("encrypted payload never contains the plaintext value", () => {
    const plaintext = "super-secret-password";
    const { encryptedValue, iv, authTag } = VaultModule.encrypt(plaintext);
    expect(encryptedValue).not.toContain(plaintext);
    expect(iv).not.toContain(plaintext);
    expect(authTag).not.toContain(plaintext);
  });
});
