/**
 * Cloudflare Worker: ai-daily-problem-solver-search
 *
 * Secure internet search gateway connecting Expo client to Tavily Search API.
 * - Server-side Firebase Authentication verification via native Web Crypto.
 * - Cloudflare native rate limiting (IP & UID) across edge locations.
 * - 24-hour Cloudflare Edge Caching (caches.default) to eliminate duplicate searches.
 * - Monthly KV budget circuit breaker to protect Tavily 1,000 free credit tier.
 * - Strictly keeps TAVILY_API_KEY secret and sanitizes all errors.
 */

import { Env, SearchRequestBody, SearchResponse, WorkerExecutionContext } from './types';
import { verifyFirebaseIdToken } from './auth';
import { checkRateLimit } from './rate-limiter';
import {
  canonicalizeQuery,
  getCachedSearch,
  setCachedSearch,
  checkMonthlyBudget,
  incrementMonthlyUsage,
} from './budget-guard';
import { executeTavilySearch, validateSearchQuery, TavilyError } from './tavily';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

/**
 * Creates a JSON HTTP Response with standard CORS headers.
 */
function jsonResponse(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

/**
 * Handles CORS Preflight (OPTIONS) requests.
 */
function handleOptions(): Response {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

export default {
  async fetch(request: Request, env: Env, ctx: WorkerExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // 1. Handle CORS Preflight
    if (request.method === 'OPTIONS') {
      return handleOptions();
    }

    // 2. Health check endpoint (GET / or GET /health)
    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return jsonResponse({
        status: 'ok',
        service: 'ai-daily-problem-solver-search',
        timestamp: new Date().toISOString(),
      });
    }

    // 3. Search API endpoint (POST /api/search or POST /search)
    if (request.method === 'POST' && (url.pathname === '/api/search' || url.pathname === '/search')) {
      try {
        // --- STEP A: Authenticate Firebase ID Token ---
        const authHeader = request.headers.get('Authorization') || '';
        const match = authHeader.match(/^Bearer\s+(.+)$/i);

        if (!match) {
          return jsonResponse(
            { error: 'Unauthorized: Missing or invalid Bearer token in Authorization header.' },
            401
          );
        }

        const idToken = match[1];
        const projectId = env.FIREBASE_PROJECT_ID || 'ai-daily-problem-solver-dev';
        const authResult = await verifyFirebaseIdToken(idToken, projectId);

        if (!authResult.valid || !authResult.uid) {
          return jsonResponse(
            { error: `Unauthorized: ${authResult.error || 'Invalid token.'}` },
            authResult.status || 401
          );
        }

        const uid = authResult.uid;
        const clientIp = request.headers.get('cf-connecting-ip') || '';

        // --- STEP B: Cloudflare Native Rate Limiting ---
        const rateLimitResult = await checkRateLimit(env, clientIp, uid);
        if (!rateLimitResult.allowed) {
          return jsonResponse(
            {
              error: rateLimitResult.message || 'Rate limit exceeded. Please wait a moment.',
              type: rateLimitResult.limitType,
            },
            rateLimitResult.status
          );
        }

        // --- STEP C: Parse and Validate Request Body ---
        let body: SearchRequestBody;
        try {
          body = (await request.json()) as SearchRequestBody;
        } catch {
          return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
        }

        const validation = validateSearchQuery(body?.query);
        if (!validation.valid) {
          return jsonResponse({ error: validation.error }, 400);
        }

        const cleanQuery = validation.query;
        const canonical = canonicalizeQuery(cleanQuery);
        const maxResults = typeof body.maxResults === 'number' ? body.maxResults : 5;

        // --- STEP D: Check Cloudflare Edge Response Cache ---
        const cached = await getCachedSearch(canonical, request.url);
        if (cached) {
          return jsonResponse(cached, 200, {
            'X-Cache': 'HIT',
          });
        }

        // --- STEP E: Monthly Tavily Credit Budget Safeguard ---
        const budget = await checkMonthlyBudget(env);
        if (!budget.allowed) {
          return jsonResponse(
            {
              error:
                budget.error ||
                'Monthly search quota safeguard reached. Search is temporarily disabled to prevent unexpected costs.',
              currentUsage: budget.currentUsage,
              budgetCap: budget.budgetCap,
            },
            budget.status || 429
          );
        }

        // --- STEP F: Execute Tavily Search API Call ---
        const searchResult = await executeTavilySearch(env.TAVILY_API_KEY, cleanQuery, maxResults);

        // --- STEP G: Background Non-Blocking Post-Processing ---
        // 1. Record live search count in KV budget
        ctx.waitUntil(incrementMonthlyUsage(env));

        // 2. Cache result in Cloudflare Edge Cache for 24 hours (or configured TTL)
        const ttl = parseInt(env.CACHE_TTL_SECONDS || '86400', 10);
        ctx.waitUntil(setCachedSearch(canonical, request.url, searchResult, ttl));

        // --- STEP H: Return Response ---
        return jsonResponse(searchResult, 200, {
          'X-Cache': 'MISS',
        });
      } catch (err: any) {
        if (err instanceof TavilyError) {
          return jsonResponse({ error: err.message }, err.status);
        }

        console.error('[Worker] Unexpected error in search handler:', err);
        return jsonResponse(
          { error: 'An unexpected error occurred while processing the search request.' },
          500
        );
      }
    }

    // 4. Fallback: 404 Not Found
    return jsonResponse(
      {
        error: 'Not Found',
        message: `Endpoint ${request.method} ${url.pathname} does not exist. Use POST /api/search.`,
      },
      404
    );
  },
};
