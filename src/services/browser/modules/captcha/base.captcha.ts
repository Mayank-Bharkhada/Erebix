// BASE CAPTCHA SOLVER

/*----------------------------------
- IMPORTS
----------------------------------*/

// TYPES
import { CaptchaChallenge } from "./types.captcha";

/*----------------------------------
- CLASS
----------------------------------*/

// Abstract base — all concrete CAPTCHA solvers must implement solve/reportSuccess/reportFailure
abstract class BaseCaptchaSolver {
  abstract solve(challenge: CaptchaChallenge): Promise<string>;
  abstract reportSuccess(challengeId: string): Promise<void>;
  abstract reportFailure(challengeId: string): Promise<void>;
}

export default BaseCaptchaSolver;
