/**
 * Server-Side Firebase Authentication ID Token Verifier
 *
 * Uses native Web Crypto API (crypto.subtle) available in Cloudflare Workers.
 * Verifies RS256 signature against Google's public JWKS certificates.
 * Zero external dependencies.
 */

import { FirebaseTokenPayload, VerificationResult } from './types';

const GOOGLE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

interface JWKKey {
  kty: string;
  alg: string;
  use: string;
  kid: string;
  n: string;
  e: string;
}

interface JWKSResponse {
  keys: JWKKey[];
}

// In-memory cache for Google public JWKS keys
let cachedKeys: JWKKey[] | null = null;
let cacheExpiry = 0;

/**
 * Base64URL to Uint8Array decoder
 */
function base64UrlDecode(str: string): Uint8Array {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4 !== 0) {
    base64 += '=';
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Fetches and caches Google's public JWKS keys.
 */
async function getGooglePublicKeys(): Promise<JWKKey[]> {
  const now = Date.now();
  if (cachedKeys && now < cacheExpiry) {
    return cachedKeys;
  }

  const response = await fetch(GOOGLE_JWKS_URL, {
    headers: { 'User-Agent': 'Cloudflare-Worker-Firebase-Verifier' },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch Google public keys: ${response.status}`);
  }

  // Read Cache-Control header if present (default to 1 hour)
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSeconds = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : 3600;

  const data = (await response.json()) as JWKSResponse;
  cachedKeys = data.keys;
  cacheExpiry = now + maxAgeSeconds * 1000;

  return cachedKeys;
}

/**
 * Verifies a Firebase Authentication ID token.
 */
export async function verifyFirebaseIdToken(
  token: string,
  expectedProjectId: string
): Promise<VerificationResult> {
  if (!token || typeof token !== 'string') {
    return { valid: false, error: 'Missing or malformed Authorization token.', status: 401 };
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return { valid: false, error: 'Malformed JWT: must contain 3 segments.', status: 401 };
  }

  const [headerB64, payloadB64, signatureB64] = parts;

  // 1. Decode and validate header
  let header: { alg?: string; kid?: string };
  try {
    const headerJson = new TextDecoder().decode(base64UrlDecode(headerB64));
    header = JSON.parse(headerJson);
  } catch {
    return { valid: false, error: 'Invalid JWT header format.', status: 401 };
  }

  if (header.alg !== 'RS256') {
    return { valid: false, error: `Invalid algorithm: expected RS256, got ${header.alg}.`, status: 401 };
  }

  if (!header.kid) {
    return { valid: false, error: 'JWT header missing "kid" property.', status: 401 };
  }

  // 2. Decode and validate claims (payload)
  let payload: FirebaseTokenPayload;
  try {
    const payloadJson = new TextDecoder().decode(base64UrlDecode(payloadB64));
    payload = JSON.parse(payloadJson);
  } catch {
    return { valid: false, error: 'Invalid JWT payload format.', status: 401 };
  }

  const nowSeconds = Math.floor(Date.now() / 1000);

  // Expiration check
  if (!payload.exp || payload.exp < nowSeconds) {
    return { valid: false, error: 'Firebase ID token has expired.', status: 401 };
  }

  // Auth time check
  if (!payload.auth_time || payload.auth_time > nowSeconds + 300) {
    return { valid: false, error: 'Invalid token: auth_time is in the future.', status: 401 };
  }

  // Audience check (must equal Firebase project ID)
  if (payload.aud !== expectedProjectId) {
    return {
      valid: false,
      error: `Invalid audience: token intended for ${payload.aud}, expected ${expectedProjectId}.`,
      status: 401,
    };
  }

  // Issuer check
  const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;
  if (payload.iss !== expectedIssuer) {
    return {
      valid: false,
      error: `Invalid issuer: expected ${expectedIssuer}, got ${payload.iss}.`,
      status: 401,
    };
  }

  // Subject (UID) check
  if (!payload.sub || typeof payload.sub !== 'string') {
    return { valid: false, error: 'Invalid token subject (missing UID).', status: 401 };
  }

  // 3. Cryptographic signature verification using Web Crypto
  try {
    const keys = await getGooglePublicKeys();
    const matchingKey = keys.find((k) => k.kid === header.kid);

    if (!matchingKey) {
      return { valid: false, error: `No matching public key found for kid "${header.kid}".`, status: 401 };
    }

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      matchingKey,
      {
        name: 'RSASSA-PKCS1-v1_5',
        hash: 'SHA-256',
      },
      false,
      ['verify']
    );

    const signedData = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const signature = base64UrlDecode(signatureB64);

    const isValid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signature as unknown as BufferSource,
      signedData as unknown as BufferSource
    );

    if (!isValid) {
      return { valid: false, error: 'Invalid token cryptographic signature.', status: 401 };
    }

    return { valid: true, uid: payload.sub, status: 200 };
  } catch (cryptoErr: any) {
    return {
      valid: false,
      error: `Token signature verification failed: ${cryptoErr?.message || cryptoErr}`,
      status: 401,
    };
  }
}
