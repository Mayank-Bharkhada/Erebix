// SEARCH SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// CONFIGS
import { axiosConfig } from "@/configs/axios.config";

// SHARED AI TYPES
import { SearchResult } from "@/services/ai/shared/types/types.ai";

/*----------------------------------
- SERVICE
----------------------------------*/

// SearchService — independent HTTP call, no browser engine dependency
class SearchService {
  // Query a search engine and return results — provider pluggable via config
  async query(query: string, maxResults: number = 10): Promise<SearchResult[]> {
    try {
      // Uses DuckDuckGo's HTML endpoint (no API key required)
      const client = axiosConfig({
        baseURL: "https://html.duckduckgo.com",
        headers: { "Content-Type": "application/x-www-form-urlencoded" } as any,
      });

      const response = await client.post("/html", `q=${encodeURIComponent(query)}`);

      // Parse the HTML response to extract results
      const results = this.parseDuckDuckGoHtml(response.data as string, maxResults);

      return results;
    } catch (error) {
      throw new Error(`SearchService: query failed: ${error}`);
    }
  }

  // Parse DuckDuckGo HTML response to extract search results
  private parseDuckDuckGoHtml(html: string, maxResults: number): SearchResult[] {
    const results: SearchResult[] = [];
    const linkRegex = /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([^<]+)<\/a>/g;
    const snippetRegex = /<a[^>]+class="result__snippet"[^>]*>([^<]+)<\/a>/g;

    const links: { url: string; title: string }[] = [];
    let match: RegExpExecArray | null;

    while ((match = linkRegex.exec(html)) !== null && links.length < maxResults) {
      links.push({
        url: match[1],
        title: match[2].trim(),
      });
    }

    const snippets: string[] = [];
    while ((match = snippetRegex.exec(html)) !== null && snippets.length < maxResults) {
      snippets.push(match[1].trim());
    }

    for (let i = 0; i < links.length; i++) {
      results.push({
        url: links[i].url,
        title: links[i].title,
        snippet: snippets[i] ?? "",
      });
    }

    return results;
  }
}

export default new SearchService();
