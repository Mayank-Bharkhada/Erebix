// CHALLENGE DETECTION (Phase 5)
// Shared by browser and authenticated-login flows. Never treated as success.

import { BaseBrowserContext } from "@/services/browser/modules/engines/contract/base.engine";

const CHALLENGE_MARKERS = [
  "captcha", "verify you are human", "unusual traffic", "access denied", "are you a robot",
];

export const detectChallenge = async (context: BaseBrowserContext): Promise<boolean> => {
  const text = await context.evaluate(() => (document.body?.textContent ?? "").toLowerCase());
  return CHALLENGE_MARKERS.some((marker) => text.includes(marker));
};

export class AccessChallengeError extends Error {
  constructor() {
    super("ACCESS_CHALLENGE: access challenge detected");
    this.name = "AccessChallengeError";
  }
}
