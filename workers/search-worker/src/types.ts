/**
 * Type definitions for ai-daily-problem-solver-search Cloudflare Worker
 */

export interface WorkerKVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

export interface Env {
  // Production secret: Tavily API key
  TAVILY_API_KEY: string;

  // Environment variables
  FIREBASE_PROJECT_ID: string;
  MONTHLY_CREDIT_BUDGET?: string; // Default: 900
  CACHE_TTL_SECONDS?: string;      // Default: 86400 (24 hours)

  // Cloudflare native Rate Limiting binding (optional in dev, active in prod)
  RATE_LIMITER?: {
    limit: (options: { key: string }) => Promise<{ success: boolean }>;
  };

  // Optional: Cloudflare KV namespace for global monthly budget tracking
  SEARCH_BUDGET_KV?: WorkerKVNamespace;
}

export interface SearchRequestBody {
  query: string;
  maxResults?: number;
}

export interface SearchResultItem {
  title: string;
  url: string;
  content: string;
  score: number;
}

export interface SearchResponse {
  query: string;
  answer?: string;
  results: SearchResultItem[];
  cached?: boolean;
}

export interface FirebaseTokenPayload {
  iss: string;
  aud: string;
  sub: string;
  user_id: string;
  exp: number;
  iat: number;
  auth_time: number;
  firebase?: {
    sign_in_provider?: string;
    identities?: Record<string, string[]>;
  };
}

export interface VerificationResult {
  valid: boolean;
  uid?: string;
  error?: string;
  status: number;
}
