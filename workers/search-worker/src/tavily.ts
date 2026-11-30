/**
 * Tavily Search API Client
 *
 * Calls Tavily's basic search API to retrieve current web information and source URLs.
 * Keeps TAVILY_API_KEY strictly secret and handles errors safely.
 */

import { SearchResponse, SearchResultItem } from './types';

const TAVILY_API_ENDPOINT = 'https://api.tavily.com/search';

export class TavilyError extends Error {
  public status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = 'TavilyError';
    this.status = status;
  }
}

/**
 * Validates search query input.
 * Ensures query is between 3 and 200 characters and non-empty.
 */
export function validateSearchQuery(query: unknown): { valid: boolean; error?: string; query: string } {
  if (typeof query !== 'string') {
    return { valid: false, error: 'Query must be a string.', query: '' };
  }

  const trimmed = query.trim();
  if (trimmed.length < 3) {
    return { valid: false, error: 'Query is too short. Minimum 3 characters required.', query: '' };
  }

  if (trimmed.length > 200) {
    return { valid: false, error: 'Query is too long. Maximum 200 characters allowed.', query: '' };
  }

  return { valid: true, query: trimmed };
}

/**
 * Executes a basic search via Tavily Search API.
 * Uses search_depth: "basic" to consume exactly 1 credit per live search.
 * Never logs or exposes the Tavily API key in output or errors.
 */
export async function executeTavilySearch(
  apiKey: string,
  query: string,
  maxResults = 5
): Promise<SearchResponse> {
  if (!apiKey || typeof apiKey !== 'string' || apiKey.trim() === '') {
    throw new TavilyError('Tavily API key is not configured on the server.', 500);
  }

  // Constrain max results between 1 and 5 to save bandwidth and stay compact
  const clampedResults = Math.min(Math.max(1, maxResults || 5), 5);

  const requestBody = {
    api_key: apiKey,
    query: query,
    search_depth: 'basic',
    include_answer: true,
    max_results: clampedResults,
  };

  let response: Response;
  try {
    response = await fetch(TAVILY_API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(8000), // 8-second timeout for mobile responsiveness
    });
  } catch (netErr: any) {
    if (netErr?.name === 'TimeoutError' || netErr?.name === 'AbortError') {
      throw new TavilyError('Search service request timed out after 8 seconds.', 504);
    }
    // Sanitize network errors: do not expose headers or body
    throw new TavilyError(
      `Failed to reach Tavily search service: ${netErr?.message || 'Network error'}`,
      502
    );
  }

  if (!response.ok) {
    let errorMessage = `Tavily API error (HTTP ${response.status})`;
    try {
      const errData = (await response.json()) as { error?: string; detail?: string };
      if (errData?.error) {
        errorMessage = `Tavily API: ${errData.error}`;
      } else if (errData?.detail) {
        errorMessage = `Tavily API: ${errData.detail}`;
      }
    } catch {
      // Ignore JSON parse error on non-200 responses
    }

    if (response.status === 429) {
      throw new TavilyError('Upstream search provider rate limit reached.', 429);
    }
    if (response.status === 401 || response.status === 403) {
      // Never expose actual key validity specifics to client
      throw new TavilyError('Upstream search authentication failed.', 502);
    }

    throw new TavilyError(errorMessage, response.status >= 500 ? 502 : response.status);
  }

  interface TavilyRawResult {
    title?: string;
    url?: string;
    content?: string;
    score?: number;
  }

  interface TavilyRawResponse {
    query?: string;
    answer?: string;
    results?: TavilyRawResult[];
  }

  let data: TavilyRawResponse;
  try {
    data = (await response.json()) as TavilyRawResponse;
  } catch {
    throw new TavilyError('Invalid JSON response received from search provider.', 502);
  }

  const results: SearchResultItem[] = (data.results || []).map((item) => ({
    title: item.title || 'Untitled',
    url: item.url || '',
    content: (item.content || '').slice(0, 1000), // Safety truncation to prevent payload bloat
    score: typeof item.score === 'number' ? Number(item.score.toFixed(4)) : 0,
  }));

  return {
    query,
    answer: data.answer || undefined,
    results,
    cached: false,
  };
}
