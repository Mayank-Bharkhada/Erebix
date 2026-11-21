// CAPTCHA SOLVER REGISTRY

/*----------------------------------
- IMPORTS
----------------------------------*/

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// BASE
import BaseCaptchaSolver from "./base.captcha";

/*----------------------------------
- REGISTRY
----------------------------------*/

class CaptchaSolverRegistry {
  private solvers: Map<string, BaseCaptchaSolver> = new Map();

  public register(name: string, solver: BaseCaptchaSolver): void {
    this.solvers.set(name, solver);
    Logger.info(`CAPTCHA solver registered: ${name}`);
  }

  public resolve(name: string): BaseCaptchaSolver {
    const solver = this.solvers.get(name);
    if (!solver) {
      throw new Error(`CAPTCHA solver '${name}' is not registered. Did you forget to call register()?`);
    }
    return solver;
  }

  public has(name: string): boolean {
    return this.solvers.has(name);
  }
}

export default new CaptchaSolverRegistry();
