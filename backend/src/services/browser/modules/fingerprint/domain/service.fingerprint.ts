// FINGERPRINT SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BROWSER TYPES
import { BrowserFingerprint } from "@/services/browser/shared/types/types.browser";

/*----------------------------------
- CONSTANTS
----------------------------------*/

const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
];

const VIEWPORTS = [
  { width: 1920, height: 1080 },
  { width: 1366, height: 768 },
  { width: 1536, height: 864 },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
];

const LOCALES = ["en-US", "en-GB", "en-AU", "en-CA", "de-DE", "fr-FR", "es-ES"];
const TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Tokyo",
];
const PLATFORMS = ["Win32", "MacIntel", "Linux x86_64"];

const WEBGL_VENDORS = ["Google Inc. (NVIDIA)", "Google Inc. (Intel)", "Google Inc. (AMD)"];
const WEBGL_RENDERERS = [
  "ANGLE (NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)",
  "ANGLE (Intel(R) UHD Graphics 770 Direct3D11 vs_5_0 ps_5_0)",
  "ANGLE (AMD Radeon RX 6700 XT Direct3D11 vs_5_0 ps_5_0)",
];

/*----------------------------------
- HELPERS
----------------------------------*/

const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const randomFloat = (min: number, max: number): number =>
  Math.random() * (max - min) + min;

/*----------------------------------
- SERVICE
----------------------------------*/

// Generates a unique BrowserFingerprint for each session
class FingerprintService {
  // Stable per identity profile (org+user+domain): reuse across steps keeps one
  // identity instead of rotating random values on every acquire.
  private profiles = new Map<string, BrowserFingerprint>();

  generate(identityKey: string): BrowserFingerprint {
    const existing = this.profiles.get(identityKey);
    if (existing) return existing;

    let hash = 2166136261;
    for (let i = 0; i < identityKey.length; i++) {
      hash ^= identityKey.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const pickFor = <T>(arr: T[], salt: number): T => {
      const index = Math.abs((hash + salt * 2654435761) >>> 0) % arr.length;
      return arr[index];
    };

    const fingerprint: BrowserFingerprint = {
      userAgent: pickFor(USER_AGENTS, 1),
      viewport: pickFor(VIEWPORTS, 2),
      locale: pickFor(LOCALES, 3),
      timezone: pickFor(TIMEZONES, 4),
      platform: pickFor(PLATFORMS, 5),
      canvasNoise: randomFloat(0.0001, 0.9999),
      webglVendor: pickFor(WEBGL_VENDORS, 6),
      webglRenderer: pickFor(WEBGL_RENDERERS, 7),
      audioContextSeed: Math.floor(Math.random() * 1000000),
    };
    this.profiles.set(identityKey, fingerprint);
    return fingerprint;
  }

  clear(): void {
    this.profiles.clear();
  }
}

export default new FingerprintService();
