// SCRAPER SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BASE
import { BaseBrowserContext } from "@/services/browser/modules/engines/contract/base.engine";

/*----------------------------------
- SERVICE
----------------------------------*/

// ScraperService — extracts text, links, and structured data from a browser context
class ScraperService {
  // Extract all visible text from the current page
  async extractText(context: BaseBrowserContext): Promise<string> {
    return await context.evaluate(() => document.body.innerText);
  }

  // Extract all links (href + text) from the current page
  async extractLinks(context: BaseBrowserContext): Promise<{ href: string; text: string }[]> {
    return await context.evaluate(() =>
      Array.from(document.querySelectorAll("a[href]")).map((a) => ({
        href: (a as HTMLAnchorElement).href,
        text: (a as HTMLAnchorElement).textContent?.trim() ?? "",
      })),
    );
  }

  // Extract structured data using a custom selector + attribute map
  async extractStructured<T>(
    context: BaseBrowserContext,
    selector: string,
    extractFn: () => T,
  ): Promise<T> {
    return await context.evaluate(extractFn);
  }

  // Handle pagination — click 'next' selector and extract data from each page
  async handlePagination(
    context: BaseBrowserContext,
    nextSelector: string,
    maxPages: number,
    extractFn: () => any[],
  ): Promise<any[]> {
    const results: any[] = [];

    for (let i = 0; i < maxPages; i++) {
      const pageResults = await context.evaluate(extractFn);
      results.push(...pageResults);

      // Try to click the next button — if it fails, we've reached the last page
      try {
        await context.click(nextSelector);
        // Wait for page to load
        await new Promise((resolve) => setTimeout(resolve, 2000));
      } catch {
        break;
      }
    }

    return results;
  }
}

export default new ScraperService();
