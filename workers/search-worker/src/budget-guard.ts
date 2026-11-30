/**
 * Tavily Credit Protection & Budget Guard
 *
 * REALISTIC MONTHLY CREDIT PROTECTION STRATEGY:
 * ---------------------------------------------
 * Tavily's free tier provides 1,000 basic search credits per calendar month.
 * Because Firebase anonymous authentication allows unauthenticated clients to spawn
 * new UIDs, per-user rate limits cannot guarantee global quota protection on their own.
 *
 * This service implements a multi-layer protection strategy:
 *
 * 1. CLOUDFLARE EDGE RESPONSE CACHE (Global, 100% Free):
 *    - Standard problem-solving queries ("dishwasher white spots", "sink unclog") overlap heavily.
 *    - Normalized queries are cached at the Cloudflare Edge (caches.default) for 24 hours.
 *    - Cached searches consume ZERO Tavily credits, completely neutralizing query-replay abuse.
 *
 * 2. EARLY CIRCUIT BREAKER VIA CLOUDFLARE KV (Free Tier Compatible):
 *    - The Worker tracks monthly API consumption under key: `tavily_usage:YYYY-MM`.
 *    - When usage reaches the safety threshold (default: 900 credits out of 1,000), a circuit
 *      breaker trips, refusing to make upstream calls to Tavily.
 *    - KV write limits on Free Tier: Cloudflare KV permits 1,000 writes/day. Storing 1 write per live
 *      Tavily search over an entire month will never exceed 1,000 writes in 30 days.
 *
 * 3. REALISTIC CONSISTENCY BOUNDARY (NOT A GUARANTEED STRICT ATOMIC LIMIT):
 *    - Cloudflare KV is EVENTUALLY CONSISTENT across global edge locations (updates propagate in ~60s)
 *      and is subject to read-modify-write concurrency race conditions.
 *    - KV counters must NOT be described as a guaranteed strict limit down to the single digit.
 *    - The 900-credit budget cap provides a 100-credit safety margin to absorb eventual consistency
 *      under concurrent traffic.
 *    - The ULTIMATE hard credit cap must be enforced by the Tavily account's free-tier restrictions
 *      (free accounts without auto-recharge simply return HTTP 429 when 1,000 credits are spent).
 *
 * 4. FAIL-CLOSED ENFORCEMENT:
 *    - If Cloudflare KV is unavailable or an error occurs during budget verification, requests are
 *      rejected with HTTP 503 rather than failing open. Upstream Tavily is NEVER called when quota
 *      status cannot be confirmed.
 */

import { Env, SearchResponse } from './types';

/**
 * Normalizes query string for deduplication and canonical cache matching.
 */
export function canonicalizeQuery(rawQuery: string): string {
  return rawQuery
    .trim()
    .toLowerCase()
    .replace(/[?!.,;:]+$/g, '')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Checks Cloudflare's Edge Cache for existing search results.
 */
export async function getCachedSearch(
  canonicalQuery: string,
  requestUrl: string
): Promise<SearchResponse | null> {
  try {
    const cache = (caches as any).default;
    const cacheUrl = new URL(requestUrl);
    cacheUrl.pathname = '/_internal_cache/search';
    cacheUrl.search = `?q=${encodeURIComponent(canonicalQuery)}`;

    const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });
    const cachedResponse = await cache.match(cacheKey);

    if (cachedResponse) {
      const data = (await cachedResponse.json()) as SearchResponse;
      return { ...data, cached: true };
    }
  } catch (err) {
    console.warn('[BudgetGuard] Edge cache read notice:', err);
  }
  return null;
}

/**
 * Stores successful search results in Cloudflare Edge Cache.
 */
export async function setCachedSearch(
  canonicalQuery: string,
  requestUrl: string,
  data: SearchResponse,
  ttlSeconds = 86400
): Promise<void> {
  try {
    const cache = (caches as any).default;
    const cacheUrl = new URL(requestUrl);
    cacheUrl.pathname = '/_internal_cache/search';
    cacheUrl.search = `?q=${encodeURIComponent(canonicalQuery)}`;

    const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });
    const responseToCache = new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `public, max-age=${ttlSeconds}`,
      },
    });

    await cache.put(cacheKey, responseToCache);
  } catch (err) {
    console.warn('[BudgetGuard] Edge cache write notice:', err);
  }
}

/**
 * Retrieves the current month's key: tavily_usage:YYYY-MM
 */
function getMonthlyUsageKey(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `tavily_usage:${year}-${month}`;
}

/**
 * Checks if the monthly credit safeguard cap has been reached.
 */
export interface BudgetCheckResult {
  allowed: boolean;
  currentUsage: number;
  budgetCap: number;
  error?: string;
  status?: number;
}

/**
 * Checks if the monthly credit safeguard cap has been reached.
 * Implements a fail-closed policy: if KV is unavailable or throws,
 * the request is rejected with HTTP 503 to ensure Tavily credits are never drained.
 */
export async function checkMonthlyBudget(
  env: Env
): Promise<BudgetCheckResult> {
  const budgetCap = parseInt(env.MONTHLY_CREDIT_BUDGET || '900', 10);

  // Fail-closed: If KV is not configured, reject upstream calls to protect limits
  if (!env.SEARCH_BUDGET_KV || typeof env.SEARCH_BUDGET_KV.get !== 'function') {
    return {
      allowed: false,
      currentUsage: 0,
      budgetCap,
      status: 503,
      error: 'Budget tracking service is unavailable. Request rejected to protect upstream credit limits.',
    };
  }

  try {
    const key = getMonthlyUsageKey();
    const rawVal = await env.SEARCH_BUDGET_KV.get(key);
    const currentUsage = rawVal ? parseInt(rawVal, 10) : 0;

    if (currentUsage >= budgetCap) {
      return {
        allowed: false,
        currentUsage,
        budgetCap,
        status: 429,
        error: 'Monthly search quota safeguard reached. Search is temporarily disabled to prevent unexpected costs.',
      };
    }

    return { allowed: true, currentUsage, budgetCap, status: 200 };
  } catch (err) {
    console.error('[BudgetGuard] KV budget read error (fail-closed):', err);
    // Fail-closed: reject request rather than allowing unmetered upstream calls
    return {
      allowed: false,
      currentUsage: 0,
      budgetCap,
      status: 503,
      error: 'Budget tracking service encountered an error. Request rejected to protect upstream credit limits.',
    };
  }
}

/**
 * Increments the monthly search usage counter in Cloudflare KV.
 */
export async function incrementMonthlyUsage(env: Env): Promise<void> {
  if (!env.SEARCH_BUDGET_KV) return;

  try {
    const key = getMonthlyUsageKey();
    const rawVal = await env.SEARCH_BUDGET_KV.get(key);
    const currentUsage = rawVal ? parseInt(rawVal, 10) : 0;

    // 60-day retention TTL
    await env.SEARCH_BUDGET_KV.put(key, String(currentUsage + 1), {
      expirationTtl: 60 * 86400,
    });
  } catch (err) {
    console.warn('[BudgetGuard] KV budget increment notice:', err);
  }
}
