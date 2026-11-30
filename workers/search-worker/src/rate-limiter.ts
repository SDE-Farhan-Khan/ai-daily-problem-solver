/**
 * Cloudflare Native Rate Limiting Service
 *
 * Uses Cloudflare's official Workers Rate Limiting binding (env.RATE_LIMITER).
 * Does not rely on ephemeral JavaScript runtime memory.
 *
 * BEHAVIOR ACROSS CLOUDFLARE LOCATIONS:
 * -------------------------------------
 * Cloudflare Workers execute across 300+ global Points of Presence (PoPs).
 * Cloudflare's native rate limiting binding enforces limits at the regional edge level:
 * - Counters are synchronized across servers within each edge cluster/region.
 * - This delivers sub-millisecond latency without global distributed locking bottlenecks.
 * - Single-origin bursts and automated scripts from a given IP or region are strictly rate-limited.
 * - Because edge counters are localized per region, a distributed proxy network spanning
 *   multiple distant global PoPs would have separate regional counters.
 * - Therefore, this edge rate limiting is deliberately paired with the Budget Guard
 *   (Edge Caching + Monthly KV Cap) to guarantee Tavily credit protection.
 */

import { Env } from './types';

export interface RateLimitResult {
  allowed: boolean;
  limitType?: 'ip' | 'uid';
  status: number;
  message?: string;
}

/**
 * Checks rate limits for both physical Client IP and Authenticated UID
 * using Cloudflare's native rate limiting binding.
 */
export async function checkRateLimit(
  env: Env,
  clientIp: string,
  uid: string
): Promise<RateLimitResult> {
  // Fail-closed: If the native Cloudflare binding is unavailable, reject to protect upstream service
  if (!env.RATE_LIMITER || typeof env.RATE_LIMITER.limit !== 'function') {
    return {
      allowed: false,
      status: 503,
      message: 'Rate limiting service is unavailable. Request rejected to protect upstream service limits.',
    };
  }

  try {
    // 1. IP-level rate limit (Crucial against users creating multiple anonymous accounts)
    if (clientIp) {
      const ipResult = await env.RATE_LIMITER.limit({ key: `ip:${clientIp}` });
      if (!ipResult.success) {
        return {
          allowed: false,
          limitType: 'ip',
          status: 429,
          message: 'Too many search requests from this IP. Please wait a moment before trying again.',
        };
      }
    }

    // 2. UID-level rate limit (Protects against single-session high-frequency spam)
    if (uid) {
      const uidResult = await env.RATE_LIMITER.limit({ key: `uid:${uid}` });
      if (!uidResult.success) {
        return {
          allowed: false,
          limitType: 'uid',
          status: 429,
          message: 'Search rate limit exceeded for your account. Please wait a moment.',
        };
      }
    }

    return { allowed: true, status: 200 };
  } catch (err) {
    console.error('[RateLimiter] Native binding call failed (fail-closed):', err);
    // Fail-closed: reject request rather than allowing unmetered traffic to Tavily
    return {
      allowed: false,
      status: 503,
      message: 'Rate limiting service encountered an error. Request rejected to protect upstream service limits.',
    };
  }
}
