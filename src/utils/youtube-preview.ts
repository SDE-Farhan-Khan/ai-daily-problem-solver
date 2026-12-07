/**
 * Pure YouTube URL detection, video ID extraction, thumbnail URL builder,
 * and answer-text parser for rendering rich YouTube preview cards.
 *
 * Intentionally React-Native-free so it can be unit-tested directly in Node.
 */

export interface YouTubeVideoMatch {
  videoId: string;
  /** Original valid YouTube URL with query parameters preserved. */
  url: string;
  /** Genuine video title from Markdown link text or source metadata, if present. */
  title?: string;
  /** Standard YouTube hqdefault thumbnail URL (no API key required). */
  thumbnailUrl: string;
}

export interface ParsedAnswerYouTubeContent {
  hasYouTubeVideos: boolean;
  cleanedText: string;
  videos: YouTubeVideoMatch[];
}

const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
]);

const YOUTUBE_SHORT_HOSTS = new Set([
  'youtu.be',
  'www.youtu.be',
]);

/**
 * Builds YouTube's standard 16:9 thumbnail URL for a validated video ID.
 */
export function getYouTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

/**
 * Strips trailing sentence punctuation from a raw inline URL while preserving
 * balanced parentheses and all valid query parameters.
 */
function stripTrailingUrlPunctuation(raw: string): { url: string; trailing: string } {
  let url = raw.trim();
  let trailing = '';

  while (url.length > 0) {
    const lastChar = url[url.length - 1];
    if (lastChar === '.' || lastChar === ',' || lastChar === ';' || lastChar === ':' || lastChar === '!' || lastChar === '?') {
      trailing = lastChar + trailing;
      url = url.slice(0, -1);
      continue;
    }
    if (lastChar === ')') {
      const openCount = (url.match(/\(/g) || []).length;
      const closeCount = (url.match(/\)/g) || []).length;
      if (closeCount > openCount) {
        trailing = lastChar + trailing;
        url = url.slice(0, -1);
        continue;
      }
    }
    if (lastChar === ']') {
      const openCount = (url.match(/\[/g) || []).length;
      const closeCount = (url.match(/\]/g) || []).length;
      if (closeCount > openCount) {
        trailing = lastChar + trailing;
        url = url.slice(0, -1);
        continue;
      }
    }
    break;
  }

  return { url, trailing };
}

/**
 * Validates and extracts a YouTube video ID from a URL string.
 *
 * Supported formats:
 * - https://youtube.com/watch?v=VIDEO_ID
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://m.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://youtube.com/shorts/VIDEO_ID
 * - https://youtube.com/live/VIDEO_ID
 *
 * Rejects non-YouTube domains, search pages, channel URLs, playlists without a video ID,
 * and malformed video identifiers.
 */
export function extractYouTubeVideo(
  rawUrl: string,
  title?: string
): YouTubeVideoMatch | null {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split('/').filter(Boolean);
  let videoId: string | null = null;

  if (YOUTUBE_SHORT_HOSTS.has(hostname)) {
    // Only accept https://youtu.be/VIDEO_ID (single path segment)
    if (segments.length === 1 && YOUTUBE_VIDEO_ID_REGEX.test(segments[0])) {
      videoId = segments[0];
    }
  } else if (YOUTUBE_HOSTS.has(hostname)) {
    const first = segments[0]?.toLowerCase() ?? '';
    if (first === 'watch' && segments.length === 1) {
      const candidate = parsed.searchParams.get('v');
      if (candidate && YOUTUBE_VIDEO_ID_REGEX.test(candidate)) {
        videoId = candidate;
      }
    } else if ((first === 'shorts' || first === 'live') && segments.length === 2) {
      const candidate = segments[1];
      if (candidate && YOUTUBE_VIDEO_ID_REGEX.test(candidate)) {
        videoId = candidate;
      }
    }
  }

  if (!videoId) {
    return null;
  }

  const normalizedTitle = normalizeGenuineTitle(title);

  return {
    videoId,
    url: trimmed,
    ...(normalizedTitle ? { title: normalizedTitle } : {}),
    thumbnailUrl: getYouTubeThumbnailUrl(videoId),
  };
}

/**
 * Returns a clean video title only when genuinely provided (not empty and not a raw URL).
 */
function normalizeGenuineTitle(candidate?: string): string | undefined {
  if (!candidate || typeof candidate !== 'string') {
    return undefined;
  }
  const cleaned = candidate.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return undefined;
  }
  // If markdown link label is just the raw URL itself, fall back to "Watch on YouTube"
  if (/^(https?:\/\/|www\.)/i.test(cleaned)) {
    return undefined;
  }
  if (/^(youtu\.be\/|youtube\.com\/)/i.test(cleaned)) {
    return undefined;
  }
  return cleaned;
}

/**
 * Matches either:
 * 1. Markdown link: [label](https://...)
 * 2. Bare HTTP/HTTPS URL: https://...
 */
const LINK_OR_URL_REGEX = /\[([^\]\r\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>()]+(?:\([^\s<>()]*\)[^\s<>()]*)*)/gi;

/**
 * Scans an AI answer text block for valid YouTube video URLs (plain or Markdown),
 * extracts unique YouTube preview items, and cleans redundant YouTube URLs from
 * the prose while preserving all surrounding explanations and non-YouTube links.
 */
export function parseAnswerTextWithYouTube(text: string): ParsedAnswerYouTubeContent {
  if (!text || typeof text !== 'string') {
    return { hasYouTubeVideos: false, cleanedText: text || '', videos: [] };
  }

  // O(n) fast path: skip regex & URL parsing completely when no YouTube host exists
  const lower = text.toLowerCase();
  if (!lower.includes('youtube.com') && !lower.includes('youtu.be')) {
    return { hasYouTubeVideos: false, cleanedText: text, videos: [] };
  }

  const videosById = new Map<string, YouTubeVideoMatch>();
  const videoOrder: string[] = [];

  const registerVideo = (match: YouTubeVideoMatch) => {
    const existing = videosById.get(match.videoId);
    if (!existing) {
      videosById.set(match.videoId, match);
      videoOrder.push(match.videoId);
    } else if (!existing.title && match.title) {
      videosById.set(match.videoId, { ...existing, title: match.title });
    }
  };

  // Process line-by-line so standalone link lines can be removed cleanly without
  // breaking surrounding sentences or unrelated paragraphs.
  const lines = text.split('\n');
  const cleanedLines: string[] = [];

  for (const line of lines) {
    const lineLower = line.toLowerCase();
    if (!lineLower.includes('youtube.com') && !lineLower.includes('youtu.be')) {
      cleanedLines.push(line);
      continue;
    }

    let lineHadYouTubeVideo = false;
    const replacedLine = line.replace(
      LINK_OR_URL_REGEX,
      (fullMatch, mdLabel: string | undefined, mdUrl: string | undefined, bareUrl: string | undefined) => {
        if (mdUrl) {
          const yt = extractYouTubeVideo(mdUrl, mdLabel);
          if (!yt) {
            return fullMatch;
          }
          lineHadYouTubeVideo = true;
          registerVideo(yt);

          // If the entire line (ignoring bullet prefix) is just this Markdown link, drop it
          // so the video title is not duplicated right above the preview card.
          const lineWithoutLink = line.replace(fullMatch, '').replace(/^[\s\-*•\d.)]+/, '').trim();
          if (lineWithoutLink.length === 0) {
            return '';
          }
          // Otherwise preserve readable prose label without keeping a duplicate clickable URL
          return yt.title ? yt.title : '';
        }

        if (bareUrl) {
          const { url: candidateUrl, trailing } = stripTrailingUrlPunctuation(bareUrl);
          const yt = extractYouTubeVideo(candidateUrl);
          if (!yt) {
            return fullMatch;
          }
          lineHadYouTubeVideo = true;
          registerVideo(yt);
          // Keep trailing sentence punctuation only if non-empty text precedes it
          return trailing && trailing !== ':' ? trailing : '';
        }

        return fullMatch;
      }
    );

    if (!lineHadYouTubeVideo) {
      cleanedLines.push(line);
      continue;
    }

    const tidied = replacedLine
      .replace(/\(\s*\)/g, '')
      .replace(/\[\s*\]/g, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+([,.;!?])/g, '$1')
      .replace(/:\s*$/, '')
      .trim();

    // Drop lines that only held a bullet marker or punctuation after removing the URL
    if (!tidied || /^[-*•–—:;.,()[\]]+$/.test(tidied)) {
      continue;
    }

    cleanedLines.push(tidied);
  }

  if (videoOrder.length === 0) {
    return { hasYouTubeVideos: false, cleanedText: text, videos: [] };
  }

  const cleanedText = cleanedLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const videos = videoOrder
    .map((id) => videosById.get(id))
    .filter((v): v is YouTubeVideoMatch => Boolean(v));

  return {
    hasYouTubeVideos: videos.length > 0,
    cleanedText,
    videos,
  };
}
