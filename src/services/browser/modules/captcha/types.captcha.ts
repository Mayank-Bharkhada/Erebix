// CAPTCHA SOLVER TYPES

/*----------------------------------
- TYPES
----------------------------------*/

export type ChallengeType =
  | "recaptcha_v2"
  | "recaptcha_v3"
  | "hcaptcha"
  | "turnstile"
  | "image";

export type CaptchaChallenge = {
  type: ChallengeType;
  siteKey?: string;
  pageUrl: string;
  imageBase64?: string;
};
