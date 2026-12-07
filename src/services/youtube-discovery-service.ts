/**
 * Real YouTube Video Discovery & oEmbed Validation Service
 *
 * Discovers genuine, playable YouTube tutorial videos for a user's question:
 * 1. First inspects the existing AI answer & webSources for valid YouTube video URLs (0 search credits).
 * 2. Only when Web Search is enabled (or user explicitly taps "Find Real Videos"), runs ONE
 *    authorized search through the existing Cloudflare Worker / Tavily gateway using a
 *    YouTube watch-targeted query (preserving auth, rate limits, Edge Cache, and KV budget).
 * 3. Validates candidate video IDs via YouTube's public oEmbed endpoint (no API key required)
 *    to obtain real titles/channels and reject private, deleted, or unavailable videos.
 * 4. Caches results in session memory and deduplicates concurrent requests.
 */

import { performInternetSearch } from '@/services/internet-search-service';
import type { SolutionResponse } from '@/services/solution-service';
import {
  extractYouTubeVideo,
  getYouTubeThumbnailUrl,
  parseAnswerTextWithYouTube,
  type YouTubeVideoMatch,
} from '@/utils/youtube-preview';

export interface DiscoveredYouTubeVideo extends YouTubeVideoMatch {
  authorName?: string;
  /** True only when YouTube oEmbed returned HTTP 200 confirming a playable video. */
  oEmbedVerified: boolean;
}

export type VideoDiscoveryStatus =
  | 'found'
  | 'needs_permission'
  | 'none_found'
  | 'error';

export interface VideoDiscoveryResult {
  videos: DiscoveredYouTubeVideo[];
  status: VideoDiscoveryStatus;
  source: 'answer_data' | 'web_search' | 'none';
  errorMessage?: string;
}

export interface YouTubeOEmbedResult {
  status: 'valid' | 'unavailable' | 'network_error';
  title?: string;
  authorName?: string;
  thumbnailUrl?: string;
}

export interface DiscoverYouTubeVideosOptions {
  cacheKey: string;
  problemPrompt: string;
  solution: SolutionResponse | null;
  /** Must be true ONLY when Web Search was already enabled or the user explicitly tapped "Find Real Videos". */
  allowLiveSearch: boolean;
  maxVideos?: number;
}

const MAX_DEFAULT_VIDEOS = 3;
const OEMBED_TIMEOUT_MS = 5000;

// Session-memory caches to prevent duplicate Worker searches and oEmbed lookups
const discoveryCache = new Map<string, VideoDiscoveryResult>();
const inFlightDiscovery = new Map<string, Promise<VideoDiscoveryResult>>();
const oEmbedCache = new Map<string, YouTubeOEmbedResult>();

/**
 * Cleans a raw user prompt into a concise topic string suitable for video discovery.
 */
export function cleanTopicForVideoDiscovery(rawPrompt: string): string {
  let cleaned = (rawPrompt || '').trim();
  cleaned = cleaned.replace(
    /^(how to|how do i|how can i|what is the best way to|ways to|guide to|please help me with|help me with|help me|how can we|can you tell me how to)\s+/i,
    ''
  );
  cleaned = cleaned.replace(/[?.!]+$/, '').replace(/\s+/g, ' ').trim();
  return cleaned;
}

/**
 * Builds a single concise YouTube-watch-targeted query within the Cloudflare Worker's
 * 3-to-200 character query limit (no Worker modification required).
 */
export function buildYouTubeDiscoveryQuery(
  problemPrompt: string,
  likelyCauseTitle?: string
): string {
  const cleanTopic = cleanTopicForVideoDiscovery(problemPrompt);
  const baseTopic = cleanTopic || likelyCauseTitle?.trim() || problemPrompt.trim();
  if (!baseTopic) return '';

  // Keep under Worker's 200-char max query length with room for the site operator
  const prefix = 'site:youtube.com/watch ';
  const suffix = ' tutorial';
  const maxTopicLength = 160 - prefix.length - suffix.length;
  const trimmedTopic =
    baseTopic.length > maxTopicLength
      ? baseTopic.slice(0, maxTopicLength).trim()
      : baseTopic;

  const hasTutorialWord = /\b(tutorial|guide|how to|fix|repair|recipe|walkthrough)\b/i.test(
    trimmedTopic
  );

  return `${prefix}${trimmedTopic}${hasTutorialWord ? '' : suffix}`.trim();
}

/**
 * Extracts any genuine YouTube video links already present in the AI answer or webSources.
 * Consumes zero network or search credits.
 */
export function extractExistingSolutionYouTubeVideos(
  solution: SolutionResponse | null,
  maxVideos = MAX_DEFAULT_VIDEOS
): YouTubeVideoMatch[] {
  if (!solution) return [];

  const found: YouTubeVideoMatch[] = [];
  const seenIds = new Set<string>();

  const addCandidate = (candidate: YouTubeVideoMatch | null) => {
    if (!candidate) return;
    if (seenIds.has(candidate.videoId)) return;
    if (found.length >= maxVideos) return;
    seenIds.add(candidate.videoId);
    found.push(candidate);
  };

  // 1. Check webSources first (they carry genuine result titles from Tavily)
  if (Array.isArray(solution.webSources)) {
    for (const src of solution.webSources) {
      if (found.length >= maxVideos) break;
      if (src?.url) {
        addCandidate(extractYouTubeVideo(src.url, src.title));
      }
    }
  }

  // 2. Check structured AI answer text fields
  const textFields: string[] = [];
  if (solution.directAnswer) textFields.push(solution.directAnswer);
  if (solution.solutionSummary) textFields.push(solution.solutionSummary);
  if (solution.likelyCause?.explanation) textFields.push(solution.likelyCause.explanation);
  if (Array.isArray(solution.keyPoints)) {
    textFields.push(...solution.keyPoints);
  }
  if (Array.isArray(solution.steps)) {
    for (const step of solution.steps) {
      if (step?.detail) textFields.push(step.detail);
    }
  }
  if (Array.isArray(solution.troubleshooting)) {
    for (const item of solution.troubleshooting) {
      if (item?.answer) textFields.push(item.answer);
    }
  }

  for (const field of textFields) {
    if (found.length >= maxVideos) break;
    const parsed = parseAnswerTextWithYouTube(field);
    for (const video of parsed.videos) {
      addCandidate(video);
    }
  }

  return found;
}

/**
 * Validates a YouTube video ID via YouTube's public oEmbed endpoint (no API key required).
 * - HTTP 200 -> valid playable video with real title, author_name, and thumbnail_url
 * - HTTP 401 / 403 / 404 -> private, deleted, or unavailable video
 * - Network / timeout error -> inconclusive (does not falsely claim verification)
 */
export async function fetchYouTubeOEmbed(
  videoId: string,
  fetchImpl: typeof fetch = fetch
): Promise<YouTubeOEmbedResult> {
  const cached = oEmbedCache.get(videoId);
  if (cached) {
    return cached;
  }

  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const oEmbedEndpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), OEMBED_TIMEOUT_MS)
    : null;

  try {
    const response = await fetchImpl(oEmbedEndpoint, {
      method: 'GET',
      ...(controller ? { signal: controller.signal } : {}),
    });

    if (response.status === 401 || response.status === 403 || response.status === 404) {
      const unavailableResult: YouTubeOEmbedResult = { status: 'unavailable' };
      oEmbedCache.set(videoId, unavailableResult);
      return unavailableResult;
    }

    if (!response.ok) {
      return { status: 'network_error' };
    }

    const data: any = await response.json();
    const title = typeof data?.title === 'string' && data.title.trim() ? data.title.trim() : undefined;
    const authorName =
      typeof data?.author_name === 'string' && data.author_name.trim()
        ? data.author_name.trim()
        : undefined;
    const thumbnailUrl =
      typeof data?.thumbnail_url === 'string' && data.thumbnail_url.startsWith('https://')
        ? data.thumbnail_url.trim()
        : getYouTubeThumbnailUrl(videoId);

    const validResult: YouTubeOEmbedResult = {
      status: 'valid',
      title,
      authorName,
      thumbnailUrl,
    };
    oEmbedCache.set(videoId, validResult);
    return validResult;
  } catch {
    return { status: 'network_error' };
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

/**
 * Validates and enriches candidate YouTube videos via oEmbed.
 * Rejects unavailable/private/deleted videos and preserves genuine metadata.
 */
export async function validateYouTubeCandidates(
  candidates: YouTubeVideoMatch[],
  maxVideos = MAX_DEFAULT_VIDEOS,
  oEmbedFetcher: (videoId: string) => Promise<YouTubeOEmbedResult> = fetchYouTubeOEmbed
): Promise<DiscoveredYouTubeVideo[]> {
  if (!candidates || candidates.length === 0) {
    return [];
  }

  // Deduplicate candidates before hitting oEmbed (cap inspection at 5)
  const uniqueCandidates: YouTubeVideoMatch[] = [];
  const seenIds = new Set<string>();
  for (const item of candidates) {
    if (!item?.videoId || seenIds.has(item.videoId)) continue;
    seenIds.add(item.videoId);
    uniqueCandidates.push(item);
    if (uniqueCandidates.length >= 5) break;
  }

  const settled = await Promise.all(
    uniqueCandidates.map(async (candidate): Promise<DiscoveredYouTubeVideo | null> => {
      const oembed = await oEmbedFetcher(candidate.videoId);

      if (oembed.status === 'unavailable') {
        // Private, deleted, or invalid video — drop it cleanly
        return null;
      }

      if (oembed.status === 'valid') {
        return {
          ...candidate,
          title: oembed.title || candidate.title,
          authorName: oembed.authorName,
          thumbnailUrl: oembed.thumbnailUrl || candidate.thumbnailUrl,
          oEmbedVerified: true,
        };
      }

      // Transient network error on oEmbed: keep candidate without claiming oEmbed verification
      return {
        ...candidate,
        oEmbedVerified: false,
      };
    })
  );

  return settled
    .filter((item): item is DiscoveredYouTubeVideo => item !== null)
    .slice(0, maxVideos);
}

/**
 * Returns a cached discovery result synchronously if already resolved for this solution.
 */
export function getCachedDiscoveredVideos(cacheKey: string): VideoDiscoveryResult | null {
  return discoveryCache.get(cacheKey) ?? null;
}

/**
 * Clears session video discovery caches (useful for testing).
 */
export function clearVideoDiscoveryCache(): void {
  discoveryCache.clear();
  inFlightDiscovery.clear();
  oEmbedCache.clear();
}

/**
 * Discovers real, validated YouTube tutorial videos asynchronously without blocking the AI answer.
 *
 * - Always checks existing answer & webSources first (0 extra search calls).
 * - Never performs a hidden internet search when `allowLiveSearch` is false.
 * - Uses at most ONE authorized Cloudflare Worker / Tavily search call per solution.
 * - Validates returned video candidates via YouTube oEmbed and caches in session memory.
 */
export async function discoverRealYouTubeVideos({
  cacheKey,
  problemPrompt,
  solution,
  allowLiveSearch,
  maxVideos = MAX_DEFAULT_VIDEOS,
}: DiscoverYouTubeVideosOptions): Promise<VideoDiscoveryResult> {
  const normalizedKey = (cacheKey || problemPrompt || '').trim();
  if (!normalizedKey) {
    return { videos: [], status: 'none_found', source: 'none' };
  }

  // Serve from session cache unless user is now explicitly authorizing search after needs_permission
  const cached = discoveryCache.get(normalizedKey);
  if (cached) {
    if (cached.status !== 'needs_permission' || !allowLiveSearch) {
      return cached;
    }
  }

  // Deduplicate concurrent calls for the same solution & permission mode
  const flightKey = `${normalizedKey}::${allowLiveSearch ? 'live' : 'local'}`;
  const existingFlight = inFlightDiscovery.get(flightKey);
  if (existingFlight) {
    return existingFlight;
  }

  const runPromise = (async (): Promise<VideoDiscoveryResult> => {
    try {
      // Step 1: Check existing answer text & webSources first (zero extra Worker calls)
      const existingCandidates = extractExistingSolutionYouTubeVideos(solution, 5);
      if (existingCandidates.length > 0) {
        const validated = await validateYouTubeCandidates(existingCandidates, maxVideos);
        if (validated.length > 0) {
          const result: VideoDiscoveryResult = {
            videos: validated,
            status: 'found',
            source: 'answer_data',
          };
          discoveryCache.set(normalizedKey, result);
          return result;
        }
      }

      // Step 2: Respect Web Search setting — never silently invoke internet search when off
      if (!allowLiveSearch) {
        const permissionResult: VideoDiscoveryResult = {
          videos: [],
          status: 'needs_permission',
          source: 'none',
        };
        discoveryCache.set(normalizedKey, permissionResult);
        return permissionResult;
      }

      // Step 3: Execute ONE authorized YouTube-targeted search through existing Cloudflare Worker
      const searchQuery = buildYouTubeDiscoveryQuery(
        problemPrompt,
        solution?.likelyCause?.title
      );
      if (searchQuery.length < 3) {
        const emptyResult: VideoDiscoveryResult = {
          videos: [],
          status: 'none_found',
          source: 'web_search',
        };
        discoveryCache.set(normalizedKey, emptyResult);
        return emptyResult;
      }

      const searchResponse = await performInternetSearch(searchQuery);
      const searchCandidates: YouTubeVideoMatch[] = [];
      const seenIds = new Set<string>();

      for (const item of searchResponse.results || []) {
        if (!item?.url) continue;
        // Clean trailing " - YouTube" suffix commonly returned by search titles
        const cleanTitle = item.title
          ? item.title.replace(/\s*-\s*YouTube\s*$/i, '').trim()
          : undefined;
        const parsedVideo = extractYouTubeVideo(item.url, cleanTitle);
        if (parsedVideo && !seenIds.has(parsedVideo.videoId)) {
          seenIds.add(parsedVideo.videoId);
          searchCandidates.push(parsedVideo);
        }
      }

      const validatedVideos = await validateYouTubeCandidates(searchCandidates, maxVideos);
      const result: VideoDiscoveryResult = {
        videos: validatedVideos,
        status: validatedVideos.length > 0 ? 'found' : 'none_found',
        source: 'web_search',
      };
      discoveryCache.set(normalizedKey, result);
      return result;
    } catch (err: any) {
      const errorMessage =
        typeof err?.message === 'string' && err.message.trim()
          ? err.message.trim()
          : 'Could not load video tutorials right now.';
      console.warn('[YouTubeDiscovery] Video discovery notice:', errorMessage);
      return {
        videos: [],
        status: 'error',
        source: 'web_search',
        errorMessage,
      };
    } finally {
      inFlightDiscovery.delete(flightKey);
    }
  })();

  inFlightDiscovery.set(flightKey, runPromise);
  return runPromise;
}
