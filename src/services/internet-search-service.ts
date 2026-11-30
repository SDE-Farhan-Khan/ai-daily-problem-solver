/**
 * Internet Search Client Service
 *
 * Connects the mobile/web Expo app to the deployed Cloudflare Worker gateway:
 * https://ai-daily-problem-solver-search.gfarhanullah.workers.dev/api/search
 *
 * Features:
 * - Obtains fresh Firebase ID token from authenticated user session.
 * - Sends HTTPS POST with Bearer authentication.
 * - Handles all status codes (401, 429, 503, timeout, network failure).
 * - Sanitizes results for consumption by Gemini and UI presentation.
 * - NEVER exposes or requires Tavily API key on the client.
 */

import { ensureGuestAuthenticated, getCurrentUser } from './auth';

export const WORKER_SEARCH_ENDPOINT =
  'https://ai-daily-problem-solver-search.gfarhanullah.workers.dev/api/search';

export interface WebSourceItem {
  title: string;
  url: string;
  content?: string;
  score?: number;
}

export interface InternetSearchResponse {
  query: string;
  answer?: string;
  results: WebSourceItem[];
  cached?: boolean;
}

export class InternetSearchError extends Error {
  public status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = 'InternetSearchError';
    this.status = status;
  }
}

/**
 * Executes a live web search through our Cloudflare Worker proxy.
 */
export async function performInternetSearch(
  queryText: string
): Promise<InternetSearchResponse> {
  const trimmedQuery = queryText.trim();
  if (trimmedQuery.length < 3) {
    throw new InternetSearchError('Search query must be at least 3 characters long.', 400);
  }

  // 1. Ensure user is authenticated and obtain fresh Firebase ID token
  let idToken: string | null = null;
  try {
    await ensureGuestAuthenticated();
    const user = getCurrentUser();
    if (!user) {
      throw new Error('User session not found');
    }
    idToken = await user.getIdToken();
  } catch (authErr: any) {
    console.warn('[InternetSearch] Failed to obtain Firebase ID token:', authErr?.message);
    throw new InternetSearchError(
      'Authentication failed. Please check your network connection and try again.',
      401
    );
  }

  // 2. Perform HTTPS request to Cloudflare Worker with 12s timeout
  let response: Response;
  try {
    response = await fetch(WORKER_SEARCH_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        query: trimmedQuery,
        maxResults: 5,
      }),
      signal: AbortSignal.timeout(12000), // 12-second timeout for mobile resilience
    });
  } catch (netErr: any) {
    if (netErr?.name === 'TimeoutError' || netErr?.name === 'AbortError') {
      throw new InternetSearchError(
        'Internet search request timed out. Current web information could not be retrieved.',
        504
      );
    }
    throw new InternetSearchError(
      'Unable to connect to live search service. Please check your internet connection.',
      502
    );
  }

  // 3. Handle HTTP status codes
  if (!response.ok) {
    let errorDetail = '';
    try {
      const errData = await response.json();
      errorDetail = errData?.error || '';
    } catch {
      // Ignore JSON parse failure on non-200 responses
    }

    if (response.status === 401) {
      throw new InternetSearchError(
        'Search authorization expired or invalid. Please try again.',
        401
      );
    }
    if (response.status === 429) {
      throw new InternetSearchError(
        errorDetail || 'Monthly live search quota reached. Please try again later or turn off Web Search.',
        429
      );
    }
    if (response.status === 503) {
      throw new InternetSearchError(
        errorDetail || 'Search service is temporarily unavailable. Please try again in a few moments.',
        503
      );
    }

    throw new InternetSearchError(
      errorDetail || `Search service returned an error (HTTP ${response.status}).`,
      response.status
    );
  }

  // 4. Parse search response
  let data: any;
  try {
    data = await response.json();
  } catch {
    throw new InternetSearchError('Invalid response received from search service.', 502);
  }

  const results: WebSourceItem[] = Array.isArray(data?.results)
    ? data.results
        .filter((item: any) => item && typeof item.url === 'string' && item.url.startsWith('http'))
        .map((item: any) => ({
          title: String(item.title || 'Untitled Source').trim(),
          url: String(item.url).trim(),
          content: typeof item.content === 'string' ? item.content.slice(0, 1000) : undefined,
          score: typeof item.score === 'number' ? item.score : undefined,
        }))
    : [];

  return {
    query: data.query || trimmedQuery,
    answer: typeof data.answer === 'string' ? data.answer.trim() : undefined,
    results,
    cached: Boolean(data.cached),
  };
}
