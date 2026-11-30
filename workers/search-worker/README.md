# ai-daily-problem-solver-search (Cloudflare Worker)

Secure, edge-native backend gateway connecting the **AI Daily Problem Solver** Expo mobile application to the **Tavily Search API**.

---

## 1. Why a Cloudflare Worker?

1. **Strict Secret Protection**:
   The `TAVILY_API_KEY` is securely stored inside Cloudflare Worker secrets. It is never shipped in Expo JavaScript bundles, never visible in client code, and never exposed in client-facing HTTP responses or server error logs.

2. **Server-Side Firebase Authentication**:
   Before a search request is forwarded to Tavily, the Worker cryptographically verifies the caller's Firebase ID token (RS256 signature against Google's public JWKS certificates) using standard Web Crypto (`crypto.subtle`). Unauthenticated requests are rejected at the edge with HTTP 401.

3. **Free Tier Compatibility**:
   - Cloudflare Workers Free Tier: 100,000 requests/day.
   - Cloudflare KV Free Tier: 100,000 reads/day, 1,000 writes/day.
   - Tavily Free Tier: 1,000 basic search credits/month (`search_depth: "basic"` consumes exactly 1 credit per search).

---

## 2. Security & Credit Protection Architecture

### A. Edge Rate Limiter & Multi-Location Behavior
The Worker uses Cloudflare's native rate limiting binding (`env.RATE_LIMITER`):
- **Per-IP Rate Limiting**: Enforces strict burst limits per client IP (10 requests/minute). Even if an abusive client creates multiple anonymous Firebase accounts, they share the same physical IP and are throttled.
- **Per-UID Rate Limiting**: Enforces limits per authenticated user UID.
- **Cross-Location (PoP) Behavior**: Cloudflare Workers execute across 300+ edge Points of Presence (PoPs). Native rate-limit counters are synchronized at the edge cluster/data center level to provide sub-millisecond response times without global distributed locking overhead. While a sophisticated attacker rotating proxy IPs across distinct global continents could encounter separate PoP counters, this is fully mitigated by our Edge Cache and KV Budget Guard.

### B. Cloudflare Edge Response Caching (caches.default)
- Practical problem-solving queries ("unclog sink", "car battery corrosion", "dishwasher white residue") heavily overlap among users.
- Successful searches are canonicalized (lowercased, whitespace-collapsed) and stored in Cloudflare's Edge Cache for 24 hours (`CACHE_TTL_SECONDS: 86400`).
- Repeat queries return directly from the edge cache (`X-Cache: HIT`) in <20ms and consume **ZERO Tavily credits**.

### C. Monthly Tavily Credit Safeguard (Circuit Breaker via KV)
- The Worker tracks live Tavily calls under the monthly key `tavily_usage:YYYY-MM`.
- **Circuit Breaker Cap**: Once recorded usage reaches the configured cap (`MONTHLY_CREDIT_BUDGET: "900"` out of Tavily's 1,000 free credits), the Worker refuses further live Tavily API calls and returns HTTP 429.
- **Fail-Closed Protection**: If Cloudflare KV is unavailable or an error occurs during budget verification, the request is immediately rejected with HTTP 503. Upstream Tavily is NEVER called when quota status cannot be confirmed.
- **Realistic Consistency Boundary (Not an Atomic Strict Limit)**:
  - Cloudflare KV is **eventually consistent** across edge locations (propagation takes ~60 seconds) and read-modify-write operations are subject to concurrency race conditions.
  - Therefore, KV counters are an early-warning circuit breaker buffer, not a guaranteed strict atomic limit down to the single digit.
  - Setting the cap at 900 (a 100-credit safety margin) protects against concurrent edge overages.
  - The **ultimate hard credit limit** must be enforced by the Tavily account's free-tier settings (free accounts without auto-recharge simply return HTTP 429 when 1,000 credits are exhausted, preventing overdraft charges).
- **KV Write Limits**: Cloudflare KV allows 1,000 writes/day on the free tier. Over a 30-day billing cycle, 900 total search writes average ~30 writes/day—well below the 1,000 writes/day free quota.

---

## 3. Worker Project Structure

```
workers/search-worker/
├── package.json               # Worker dependencies & scripts
├── tsconfig.json              # TypeScript config with Cloudflare Worker types
├── wrangler.jsonc             # Cloudflare Worker & rate limiter configuration
├── .dev.vars.example          # Local environment variables template
├── .gitignore                 # Ignores .dev.vars, node_modules, .wrangler
├── README.md                  # Complete documentation and setup guide
└── src/
    ├── index.ts               # Worker entry point: CORS, routes, orchestration
    ├── types.ts               # TypeScript interfaces for Env, requests, payloads
    ├── auth.ts                # Web Crypto RS256 Firebase ID token verifier
    ├── rate-limiter.ts        # Cloudflare native rate limiting service
    ├── budget-guard.ts        # Edge caching & KV monthly usage tracker
    └── tavily.ts              # Upstream Tavily search client & input validator
```

---

## 4. Local Development & Testing

### 1. Install Dependencies
Inside `workers/search-worker/`:
```bash
npm install
```

### 2. Configure Local Secrets
Create `.dev.vars` from `.dev.vars.example`:
```bash
cp .dev.vars.example .dev.vars
```
Add your local development Tavily API key to `.dev.vars`:
```ini
TAVILY_API_KEY="tvly-your-test-key-here"
FIREBASE_PROJECT_ID="ai-daily-problem-solver-dev"
MONTHLY_CREDIT_BUDGET="900"
CACHE_TTL_SECONDS="86400"
```

### 3. Start Local Development Server
```bash
npm run dev
```
Wrangler will launch the local worker at `http://127.0.0.1:8787`.

### 4. Test Endpoints

#### Health Check:
```bash
curl -X GET http://127.0.0.1:8787/health
```
Response:
```json
{
  "status": "ok",
  "service": "ai-daily-problem-solver-search",
  "timestamp": "2026-11-29T23:00:00.000Z"
}
```

#### Search Endpoint (Requires Firebase ID Token):
```bash
curl -X POST http://127.0.0.1:8787/api/search \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR_FIREBASE_ID_TOKEN>" \
  -d '{"query": "how to clean tarnished copper pot", "maxResults": 3}'
```
Response:
```json
{
  "query": "how to clean tarnished copper pot",
  "answer": "To clean tarnished copper, use a mixture of lemon juice and salt or vinegar and flour paste...",
  "results": [
    {
      "title": "Natural Ways to Clean Copper",
      "url": "https://example.com/clean-copper",
      "content": "Apply lemon and salt directly to the copper surface...",
      "score": 0.8921
    }
  ],
  "cached": false
}
```

---

## 5. Production Deployment Guide (For Reference)

> **Important**: Do not deploy until final user review and approval.

### Step 1: Ensure Production Secret is Set
If not already set via Cloudflare Dashboard or Wrangler:
```bash
npx wrangler secret put TAVILY_API_KEY
```
*(Enter your production Tavily API key when prompted).*

### Step 2 (Optional): Create Cloudflare KV Namespace for Budget Tracking
```bash
npx wrangler kv namespace create SEARCH_BUDGET_KV
```
Add the returned namespace ID to `wrangler.jsonc`:
```jsonc
"kv_namespaces": [
  {
    "binding": "SEARCH_BUDGET_KV",
    "id": "<NAMESPACE_ID>"
  }
]
```

### Step 3: Deploy to Cloudflare Workers
```bash
npm run deploy
```
Wrangler will compile the TypeScript code and publish the worker to:
`https://ai-daily-problem-solver-search.<your-subdomain>.workers.dev`
