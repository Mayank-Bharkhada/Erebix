// BROWSER ENGINE FACTORY

/*----------------------------------
- IMPORTS
----------------------------------*/

// CONFIGS
import envConfig from "@/configs/env.config";

// ENGINES
import FirefoxEngine from "../implementations/firefox.engine";
import ChromiumEngine from "../implementations/chromium.engine";

// BASE
import BaseBrowserEngine from "./base.engine";

/*----------------------------------
- FACTORY
----------------------------------*/

// Returns the correct BaseBrowserEngine implementation based on envConfig.browser.engine
export function getBrowserEngine(): BaseBrowserEngine {
  switch (envConfig.browser.engine) {
    case "firefox":
      return new FirefoxEngine();
    case "chromium":
      return new ChromiumEngine();
    default:
      throw new Error(
        `Unknown browser engine '${envConfig.browser.engine}'. Supported: 'firefox', 'chromium'`,
      );
  }
}
