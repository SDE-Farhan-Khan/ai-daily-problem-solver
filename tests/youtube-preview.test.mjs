/**
 * Automated Test Suite: YouTube Preview URL Detection, Parsing & Fallback Verification
 *
 * Imports and tests the actual src/utils/youtube-preview.ts module across all 8 required scenarios:
 * 1. Standard YouTube URLs (youtube.com, www., m., query param preservation)
 * 2. Short youtu.be links
 * 3. YouTube Shorts & Live URLs
 * 4. Markdown links (inline sentence, standalone bullet, raw URL label)
 * 5. Multiple YouTube videos in one answer (ordering, deduplication, surrounding prose)
 * 6. Invalid YouTube URLs (search, channels, playlists, bad IDs, lookalike domains)
 * 7. Non-YouTube links (preserved intact)
 * 8. Thumbnail URL generation & YouTubePreviewCard fallback contract
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const projectRoot = process.cwd();
const parserSourcePath = path.join(projectRoot, 'src', 'utils', 'youtube-preview.ts');
const discoverySourcePath = path.join(projectRoot, 'src', 'services', 'youtube-discovery-service.ts');
const cardSourcePath = path.join(projectRoot, 'src', 'components', 'youtube-preview-card.tsx');
const resultSourcePath = path.join(projectRoot, 'src', 'app', 'result.tsx');

function loadTsModule(filePath, mockRequire = {}) {
  const src = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;

  const mod = { exports: {} };
  const localRequire = (specifier) => {
    if (Object.prototype.hasOwnProperty.call(mockRequire, specifier)) {
      return mockRequire[specifier];
    }
    throw new Error(`Unexpected require in test: ${specifier}`);
  };
  const evaluator = new Function('exports', 'module', 'require', transpiled);
  evaluator(mod.exports, mod, localRequire);
  return mod.exports;
}

const parserMod = loadTsModule(parserSourcePath);
const {
  extractYouTubeVideo,
  getYouTubeThumbnailUrl,
  parseAnswerTextWithYouTube,
} = parserMod;

let mockSearchCalls = [];
let mockSearchResults = [];
const discoveryMod = loadTsModule(discoverySourcePath, {
  '@/utils/youtube-preview': parserMod,
  '@/services/internet-search-service': {
    performInternetSearch: async (query) => {
      mockSearchCalls.push(query);
      return { query, results: mockSearchResults, cached: false };
    },
  },
});

const {
  buildYouTubeDiscoveryQuery,
  extractExistingSolutionYouTubeVideos,
  validateYouTubeCandidates,
  discoverRealYouTubeVideos,
  clearVideoDiscoveryCache,
} = discoveryMod;

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

// 1. Standard YouTube URLs
test('1. Standard YouTube URLs (youtube.com, www., m., query params preserved)', () => {
  const std = extractYouTubeVideo('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=45s&feature=share');
  assert.ok(std);
  assert.equal(std.videoId, 'dQw4w9WgXcQ');
  assert.equal(std.url, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=45s&feature=share');
  assert.equal(std.thumbnailUrl, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  assert.equal(std.title, undefined);

  const bareHost = extractYouTubeVideo('https://youtube.com/watch?v=AbCdEf_12-3');
  assert.ok(bareHost);
  assert.equal(bareHost.videoId, 'AbCdEf_12-3');

  const mobile = extractYouTubeVideo('https://m.youtube.com/watch?v=9bZkp7q19f0&t=12');
  assert.ok(mobile);
  assert.equal(mobile.videoId, '9bZkp7q19f0');
  assert.equal(mobile.url, 'https://m.youtube.com/watch?v=9bZkp7q19f0&t=12');
});

// 2. Short youtu.be links
test('2. Short youtu.be links with query params', () => {
  const shortLink = extractYouTubeVideo('https://youtu.be/dQw4w9WgXcQ?si=abc123&t=30');
  assert.ok(shortLink);
  assert.equal(shortLink.videoId, 'dQw4w9WgXcQ');
  assert.equal(shortLink.url, 'https://youtu.be/dQw4w9WgXcQ?si=abc123&t=30');
  assert.equal(shortLink.thumbnailUrl, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
});

// 3. YouTube Shorts & Live
test('3. YouTube Shorts and Live links', () => {
  const shorts = extractYouTubeVideo('https://www.youtube.com/shorts/aBcDeFgHiJk?feature=share');
  assert.ok(shorts);
  assert.equal(shorts.videoId, 'aBcDeFgHiJk');
  assert.equal(shorts.thumbnailUrl, 'https://i.ytimg.com/vi/aBcDeFgHiJk/hqdefault.jpg');

  const live = extractYouTubeVideo('https://youtube.com/live/ZyXwVuTsRqP?t=120');
  assert.ok(live);
  assert.equal(live.videoId, 'ZyXwVuTsRqP');
  assert.equal(live.url, 'https://youtube.com/live/ZyXwVuTsRqP?t=120');
});

// 4. Markdown links
test('4. Markdown links (standalone, inline prose, raw URL label)', () => {
  const standalone = parseAnswerTextWithYouTube(
    'Clean the spray arm thoroughly.\n- [Dishwasher Cleaning Tutorial](https://www.youtube.com/watch?v=dQw4w9WgXcQ)'
  );
  assert.equal(standalone.hasYouTubeVideos, true);
  assert.equal(standalone.videos.length, 1);
  assert.equal(standalone.videos[0].videoId, 'dQw4w9WgXcQ');
  assert.equal(standalone.videos[0].title, 'Dishwasher Cleaning Tutorial');
  assert.equal(standalone.cleanedText, 'Clean the spray arm thoroughly.');

  const inline = parseAnswerTextWithYouTube(
    'Watch [this quick repair walkthrough](https://youtu.be/9bZkp7q19f0) before disassembling the pump.'
  );
  assert.equal(inline.hasYouTubeVideos, true);
  assert.equal(inline.videos[0].title, 'this quick repair walkthrough');
  assert.equal(
    inline.cleanedText,
    'Watch this quick repair walkthrough before disassembling the pump.'
  );

  const rawLabel = parseAnswerTextWithYouTube(
    '[https://youtu.be/9bZkp7q19f0](https://youtu.be/9bZkp7q19f0)'
  );
  assert.equal(rawLabel.hasYouTubeVideos, true);
  assert.equal(rawLabel.videos[0].title, undefined);
  assert.equal(rawLabel.cleanedText, '');
});

// 5. Multiple YouTube videos in one answer
test('5. Multiple YouTube videos in one answer (ordered, deduplicated, prose preserved)', () => {
  const answer = [
    'Start by checking the inlet valve:',
    'https://www.youtube.com/watch?v=11111111111.',
    'Then follow [Filter Replacement Guide](https://youtu.be/22222222222?t=15).',
    'Duplicate reference: https://m.youtube.com/watch?v=11111111111',
    'And a quick short: https://youtube.com/shorts/33333333333',
  ].join('\n');

  const parsed = parseAnswerTextWithYouTube(answer);
  assert.equal(parsed.hasYouTubeVideos, true);
  assert.equal(parsed.videos.length, 3);
  assert.deepEqual(
    parsed.videos.map((v) => v.videoId),
    ['11111111111', '22222222222', '33333333333']
  );
  assert.equal(parsed.videos[1].title, 'Filter Replacement Guide');
  assert.equal(parsed.videos[1].url, 'https://youtu.be/22222222222?t=15');
  assert.ok(parsed.cleanedText.includes('Start by checking the inlet valve'));
  assert.ok(!parsed.cleanedText.includes('youtube.com'));
  assert.ok(!parsed.cleanedText.includes('youtu.be'));
});

// 6. Invalid YouTube URLs
test('6. Invalid YouTube URLs rejected (search, channel, playlist, bad ID, spoofed domains)', () => {
  const invalidUrls = [
    'https://www.youtube.com/results?search_query=dishwasher+spots',
    'https://www.youtube.com/@FixItChannel',
    'https://www.youtube.com/channel/UC1234567890123456789012',
    'https://www.youtube.com/playlist?list=PL1234567890',
    'https://www.youtube.com/watch?v=short',
    'https://www.youtube.com/watch?v=waytoolongvideoid12345',
    'https://www.youtube.com/watch',
    'https://youtu.be/',
    'https://youtu.be/bad/extra',
    'https://fakeyoutube.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ',
    'https://example.com/?url=https://youtube.com/watch?v=dQw4w9WgXcQ',
    'javascript:alert(1)',
  ];

  for (const url of invalidUrls) {
    assert.equal(extractYouTubeVideo(url), null, `Expected null for ${url}`);
  }

  const proseWithSearch =
    'Try searching here: https://www.youtube.com/results?search_query=fix+sink';
  const parsedSearch = parseAnswerTextWithYouTube(proseWithSearch);
  assert.equal(parsedSearch.hasYouTubeVideos, false);
  assert.equal(parsedSearch.videos.length, 0);
  assert.equal(parsedSearch.cleanedText, proseWithSearch);
});

// 7. Non-YouTube links
test('7. Non-YouTube links preserved untouched', () => {
  const text =
    'Read [RepairClinic](https://www.repairclinic.com/dishwasher-help) or visit https://www.consumerreports.org/appliances for details.';
  const parsed = parseAnswerTextWithYouTube(text);
  assert.equal(parsed.hasYouTubeVideos, false);
  assert.equal(parsed.videos.length, 0);
  assert.equal(parsed.cleanedText, text);

  // Mixed non-YouTube + valid YouTube keeps non-YouTube intact
  const mixed =
    'See https://www.repairclinic.com/guide and watch https://youtu.be/dQw4w9WgXcQ for steps.';
  const parsedMixed = parseAnswerTextWithYouTube(mixed);
  assert.equal(parsedMixed.hasYouTubeVideos, true);
  assert.equal(parsedMixed.videos.length, 1);
  assert.ok(parsedMixed.cleanedText.includes('https://www.repairclinic.com/guide'));
  assert.ok(!parsedMixed.cleanedText.includes('youtu.be'));
});

// 8. Thumbnail URL format & fallback card contract
test('8. Thumbnail URL builder & fallback state on load error', () => {
  assert.equal(
    getYouTubeThumbnailUrl('dQw4w9WgXcQ'),
    'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
  );

  const cardSource = fs.readFileSync(cardSourcePath, 'utf8');
  assert.ok(cardSource.includes('aspectRatio: 16 / 9'), '16:9 thumbnail container required');
  assert.ok(cardSource.includes('onError={handleImageError}'), 'Image error handler required');
  assert.ok(cardSource.includes('if (thumbnailFailed)'), 'Clean fallback card required');
  assert.ok(cardSource.includes("'Watch on YouTube'"), 'Watch on YouTube fallback label required');
  assert.ok(cardSource.includes('Linking.openURL(url)'), 'External Linking.openURL required');
  assert.ok(cardSource.includes('cooldownMs={600}'), 'Duplicate-tap cooldown required');
});

// 9. Discovery query builder respects Worker 3-200 char bounds
test('9. YouTube discovery query targets youtube.com/watch within Worker limits', () => {
  const q = buildYouTubeDiscoveryQuery('How to remove white spots from dishwasher glasses?');
  assert.ok(q.startsWith('site:youtube.com/watch '));
  assert.ok(q.length >= 3 && q.length <= 200);

  const longPrompt = 'How to fix ' + 'dishwasher '.repeat(40);
  const longQ = buildYouTubeDiscoveryQuery(longPrompt);
  assert.ok(longQ.length <= 200);
});

// 10. Existing solution video extraction (0 search credits)
test('10. Existing answer/webSources YouTube extraction skips search', () => {
  const existing = extractExistingSolutionYouTubeVideos({
    requestId: 'req-1',
    originalQuestion: 'Fix sink',
    responseLevel: 'Simple',
    responseType: 'how_to',
    directAnswer: 'Watch https://youtu.be/11111111111 for steps.',
    webSources: [
      { title: 'Sink Unclog Guide - YouTube', url: 'https://www.youtube.com/watch?v=22222222222' },
      { title: 'Channel Page', url: 'https://www.youtube.com/@PlumbingPro' },
      { title: 'Blog', url: 'https://example.com/sink' },
    ],
    isDemo: false,
    createdAt: '',
  });
  assert.deepEqual(
    existing.map((v) => v.videoId),
    ['22222222222', '11111111111']
  );
});

// 11. oEmbed validation filters unavailable/private videos & preserves honest verification flag
test('11. oEmbed validation filters unavailable videos and enriches valid metadata', async () => {
  const candidates = [
    extractYouTubeVideo('https://www.youtube.com/watch?v=validVideo1', 'Fallback 1'),
    extractYouTubeVideo('https://www.youtube.com/watch?v=deletedVid2', 'Deleted'),
    extractYouTubeVideo('https://www.youtube.com/watch?v=netErrVid03', 'Fallback 3'),
  ];

  const validated = await validateYouTubeCandidates(candidates, 3, async (videoId) => {
    if (videoId === 'validVideo1') {
      return {
        status: 'valid',
        title: 'Real oEmbed Title',
        authorName: 'FixIt Channel',
        thumbnailUrl: 'https://i.ytimg.com/vi/validVideo1/hqdefault.jpg',
      };
    }
    if (videoId === 'deletedVid2') {
      return { status: 'unavailable' };
    }
    return { status: 'network_error' };
  });

  assert.equal(validated.length, 2);
  assert.equal(validated[0].videoId, 'validVideo1');
  assert.equal(validated[0].title, 'Real oEmbed Title');
  assert.equal(validated[0].authorName, 'FixIt Channel');
  assert.equal(validated[0].oEmbedVerified, true);
  assert.equal(validated[1].videoId, 'netErrVid03');
  assert.equal(validated[1].oEmbedVerified, false);
});

// 12. Web Search disabled never invokes internet search silently
test('12. Web Search disabled returns needs_permission with 0 search calls', async () => {
  clearVideoDiscoveryCache();
  mockSearchCalls = [];
  mockSearchResults = [];

  const result = await discoverRealYouTubeVideos({
    cacheKey: 'sol-no-web',
    problemPrompt: 'How to unclog bathroom sink?',
    solution: null,
    allowLiveSearch: false,
  });

  assert.equal(result.status, 'needs_permission');
  assert.equal(result.videos.length, 0);
  assert.equal(mockSearchCalls.length, 0);
});

// 13. Web Search enabled discovers real videos once and caches across revisits
test('13. Authorized search discovers real videos, filters non-videos, and caches result', async () => {
  clearVideoDiscoveryCache();
  mockSearchCalls = [];
  mockSearchResults = [
    { title: 'Search page', url: 'https://www.youtube.com/results?search_query=sink' },
    { title: 'Fix Slow Sink Drain - YouTube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
    { title: 'Duplicate Sink Video - YouTube', url: 'https://youtu.be/dQw4w9WgXcQ?t=10' },
    { title: 'Playlist Only', url: 'https://www.youtube.com/playlist?list=PL12345' },
  ];

  // Override global fetch briefly so oEmbed test is deterministic and offline-safe
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      title: 'How to Fix a Slow Bathroom Sink Drain',
      author_name: 'HomeRepairTutor',
      thumbnail_url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    }),
  });

  try {
    const first = await discoverRealYouTubeVideos({
      cacheKey: 'sol-web-enabled',
      problemPrompt: 'How to fix slow sink drain?',
      solution: null,
      allowLiveSearch: true,
    });
    assert.equal(first.status, 'found');
    assert.equal(first.videos.length, 1);
    assert.equal(first.videos[0].videoId, 'dQw4w9WgXcQ');
    assert.equal(first.videos[0].title, 'How to Fix a Slow Bathroom Sink Drain');
    assert.equal(first.videos[0].authorName, 'HomeRepairTutor');
    assert.equal(first.videos[0].oEmbedVerified, true);
    assert.equal(mockSearchCalls.length, 1);

    // Second call with same key must hit session cache (0 additional Worker calls)
    const second = await discoverRealYouTubeVideos({
      cacheKey: 'sol-web-enabled',
      problemPrompt: 'How to fix slow sink drain?',
      solution: null,
      allowLiveSearch: true,
    });
    assert.equal(second.videos.length, 1);
    assert.equal(mockSearchCalls.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// 14. Result screen matches strict Figma 3-column Related Guides layout & hides section when no videos exist
test('14. Result screen hides Related Guides when no videos exist and has no Find Videos fallback card', () => {
  const resultSrc = fs.readFileSync(resultSourcePath, 'utf8');
  const cardSrc = fs.readFileSync(cardSourcePath, 'utf8');
  assert.ok(resultSrc.includes('Related Guides (YouTube Links)'), 'Exact Figma heading required');
  assert.ok(resultSrc.includes('variant="compact"'), 'Compact Figma card variant required');
  assert.ok(resultSrc.includes('styles.relatedGuidesRow'), '3-column responsive flex row required');
  assert.ok(resultSrc.includes('styles.relatedGuideSpacer'), 'Equal-width slot spacers for 1-2 videos required');
  assert.ok(
    resultSrc.includes('showRelatedVideos && (discoveredVideos.length > 0 || isDiscoveringVideos)'),
    'Section must hide completely when no videos exist and discovery is not running'
  );
  assert.ok(!resultSrc.includes('Find Videos'), 'Find Videos button must be permanently removed');
  assert.ok(!resultSrc.includes('Open YouTube Search'), 'Open YouTube Search fallback link must be permanently removed');
  assert.ok(!resultSrc.includes('relatedGuidesFallbackCard'), 'Fallback card must be permanently removed');
  assert.ok(!resultSrc.includes('Web Search was off for this answer'), 'Web Search off fallback copy must be removed');
  assert.ok(!resultSrc.includes('Watch Related Videos'), 'Old Watch Related Videos heading should be replaced');
  assert.ok(!resultSrc.includes('styles.videoScroll'), 'Clipped horizontal videoScroll should be removed');
  assert.ok(!resultSrc.includes('generateVideoSearches'), 'Synthetic colored search cards should be removed');
  assert.ok(cardSrc.includes("textAlign: 'center'"), 'Compact title must be centered');
  assert.ok(cardSrc.includes('numberOfLines={2}'), 'Compact title must cap at 2 lines');
});

let passed = 0;
for (const t of tests) {
  await t.fn();
  passed += 1;
  console.log(`PASS: ${t.name}`);
}

console.log(`\nAll ${passed} YouTube preview & discovery tests passed!`);
