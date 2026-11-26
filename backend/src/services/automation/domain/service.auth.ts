// AUTHENTICATED AUTOMATION COMPONENT (Phase 4)
// Decrypts just in time, injects into a scoped browser context, verifies login.
// Credential plaintext never enters AgentState, logs, evidence, or results.

import { BaseBrowserContext } from "@/services/browser/modules/engines/contract/base.engine";
import CredentialsService from "@/services/credentials/domain/service.credentials";
import { LoginConfig } from "@/services/automation/shared/types/types.automation";
import {
  AccessChallengeError, detectChallenge,
} from "@/services/browser/modules/challenge/domain/service.challenge";

export { AccessChallengeError };
export { detectChallenge };

export class LoginVerificationError extends Error {
  constructor(reason: string) {
    super(`LOGIN_VERIFICATION_FAILED: ${reason}`);
    this.name = "LoginVerificationError";
  }
}

export const validateLoginConfig = (config: LoginConfig): void => {
  if (!config.website || !config.loginUrl) throw new Error("LoginConfigInvalid: website and loginUrl are required");
  if (!config.credentialRef) throw new Error("LoginConfigInvalid: credentialRef is required");
  if (!config.usernameSelector || !config.passwordSelector || !config.submitSelector) {
    throw new Error("LoginConfigInvalid: username, password and submit selectors are required");
  }

  const host = (value: string): string => {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return url.hostname.toLowerCase();
  };
  const websiteHost = host(config.website);
  const loginHost = host(config.loginUrl);
  if (loginHost !== websiteHost && !loginHost.endsWith(`.${websiteHost}`)) {
    throw new Error("LoginConfigInvalid: loginUrl is not on the configured website domain");
  }
};

export default class AuthFlowService {
  private credentials = new CredentialsService();

  /**
   * Performs user-configured login on an already acquired, run-scoped context.
   * Returns only a boolean — no credential material is ever returned.
   */
  async login(
    context: BaseBrowserContext,
    config: LoginConfig,
    orgId: string,
    userId: string,
    taskId: string,
  ): Promise<{ verified: true }> {
    validateLoginConfig(config);
    await context.navigate(config.loginUrl);
    if (await detectChallenge(context)) throw new AccessChallengeError();

    // Just-in-time decryption. The audit entry is written at this point.
    let credential = await this.credentials.getCredentialForLogin(
      config.credentialRef!, orgId, userId, taskId,
    );

    const redact = (error: unknown): Error => {
      const raw = error instanceof Error ? error.message : String(error);
      let scrubbed = raw.split(credential.value).join("[redacted]");
      if (credential.username) scrubbed = scrubbed.split(credential.username).join("[redacted]");
      return new Error(`LoginStepFailed: ${scrubbed}`);
    };

    try {
      await context.fill(config.usernameSelector!, credential.username);
      await context.fill(config.passwordSelector!, credential.value);
      for (const step of config.extraSteps ?? []) {
        if (step.action === "fill" && step.selector) {
          await context.fill(step.selector, step.value ?? "");
        } else if (step.action === "click" && step.selector) {
          await context.click(step.selector);
        }
      }
      await context.click(config.submitSelector!);
    } catch (error) {
      throw redact(error);
    } finally {
      credential = { username: "", value: "" };
    }

    if (await detectChallenge(context)) throw new AccessChallengeError();
    if (!config.postLoginSelector) {
      throw new LoginVerificationError("no post-login verification selector configured");
    }

    let verified = false;
    try {
      verified = await context.evaluate(
        (selector: string) => Boolean(document.querySelector(selector)),
        config.postLoginSelector,
      );
    } catch (error) {
      throw redact(error);
    }
    if (!verified) throw new LoginVerificationError("post-login selector not found");
    return { verified: true };
  }
}
