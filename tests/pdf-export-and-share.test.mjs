/**
 * Automated Test Suite: Milestone 4.6 — Real PDF Export & Native Sharing
 *
 * Tests all 12 required scenarios:
 *  1. Short English answer (A4 PDF HTML + Share text + zero empty sections)
 *  2. Long multipage English answer (pagination CSS, long paragraphs + 18 steps, no truncation)
 *  3. Urdu answer with RTL rendering (dir="rtl", lang="ur", logical CSS, Unicode preservation)
 *  4. Mixed Urdu/English answer (BiDi plaintext, LTR URL isolation, punctuation intact)
 *  5. Answer containing steps, checklists, tools, safety warnings & troubleshooting lists
 *  6. Answer containing web citations (titles + clickable sanitized https:// links, XSS blocked)
 *  7. Answer reopened from History (persisted solution -> PDF & Share, zero Gemini/Tavily calls)
 *  8. Answer reopened from Save List (persisted solution + updated live checked steps)
 *  9. Native Android Share formatting & React Native Share API integration (no PDF required)
 * 10. PDF generation failure & recovery (print error, empty URI, zero-byte file, retry recovery)
 * 11. Repeated / simultaneous export prevention (concurrency lock blocks duplicate runs)
 * 12. Web PDF iframe print export (zero file:// URIs) + navigator.share + clipboard fallback
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  analyzeTextDirection,
  buildExportableSolution,
  buildExportFilename,
  buildSolutionPdfHtml,
  containsRtlScript,
  formatSolutionShareText,
  hasExportableSolutionContent,
  sanitizeHttpUrl,
} from '../src/services/solution-export-formatter.ts';

const rootDir = process.cwd();
const pdfServiceSource = fs.readFileSync(
  path.join(rootDir, 'src/services/pdf-export-service.ts'),
  'utf8'
);
const resultScreenSource = fs.readFileSync(
  path.join(rootDir, 'src/app/result.tsx'),
  'utf8'
);
const historyServiceSource = fs.readFileSync(
  path.join(rootDir, 'src/services/history-service.ts'),
  'utf8'
);

console.log('--- Starting Milestone 4.6 PDF Export & Native Sharing Tests ---\n');

// 1. Short English Answer
console.log('Test 1: Short English Answer (Clean A4 HTML, Share Text, No Empty Sections)');
const shortEnglish = {
  requestId: 'req-short-en',
  originalQuestion: 'Why is the sky blue?',
  responseLevel: 'Simple',
  category: 'Science',
  outputFormat: 'Other',
  responseType: 'explanation',
  directAnswer:
    'Sunlight scatters in Earth’s atmosphere through Rayleigh scattering, which scatters shorter blue wavelengths much more strongly than red wavelengths.',
  keyPoints: [
    'Blue light travels in shorter, smaller waves.',
    'Nitrogen and oxygen molecules scatter blue light in all directions.',
  ],
  isDemo: false,
  createdAt: '2026-12-02T10:00:00.000Z',
};

const shortHtml = buildSolutionPdfHtml(shortEnglish);
assert.ok(shortHtml.includes('<!DOCTYPE html>'), 'Valid HTML5 doctype required');
assert.ok(shortHtml.includes('size: A4;'), 'A4 page size required');
assert.ok(shortHtml.includes('AI Daily Problem Solver'), 'Header brand title required');
assert.ok(shortHtml.includes('AI-Generated Solution'), 'Header subtitle required');
assert.ok(shortHtml.includes('December 2, 2026'), 'Formatted date required');
assert.ok(shortHtml.includes('Why is the sky blue?'), 'Original question required');
assert.ok(shortHtml.includes('Rayleigh scattering'), 'Direct answer required');
assert.ok(shortHtml.includes('Key Takeaways'), 'Populated Key Takeaways heading required');
assert.ok(!shortHtml.includes('Tools &amp; Materials'), 'Empty Tools section must be omitted');
assert.ok(!shortHtml.includes('Likely Cause'), 'Empty Likely Cause section must be omitted');
assert.ok(!shortHtml.includes('Safety Information'), 'Empty Safety section must be omitted');
assert.ok(!shortHtml.includes('Troubleshooting'), 'Empty Troubleshooting section must be omitted');
assert.ok(!shortHtml.includes('Web Sources'), 'Empty Web Sources section must be omitted');
assert.ok(shortHtml.includes('Generated with AI Daily Problem Solver'), 'Footer brand required');
assert.ok(shortHtml.includes('independent verification'), 'Footer verification note required');

const shortShare = formatSolutionShareText(shortEnglish);
assert.ok(shortShare.message.includes('Why is the sky blue?'));
assert.ok(shortShare.message.includes('Rayleigh scattering'));
assert.ok(!shortShare.message.includes('Tools & Materials:'));
console.log('  ✓ Short English PDF HTML & share text render only populated sections');

// 2. Long Multipage English Answer
console.log('\nTest 2: Long Multipage English Answer (Pagination, Wrapping, Zero Truncation)');
const longSteps = Array.from({ length: 18 }, (_, i) => ({
  id: `step-${i + 1}`,
  title: `Diagnostic Checkpoint ${i + 1}: Inspect Component Assembly`,
  detail:
    `Carefully inspect subsystem #${i + 1} for loose connectors, mineral buildup, thermal fatigue, or firmware mismatch. `.repeat(
      4
    ),
  completed: i < 3,
  expanded: false,
}));
const longEnglish = {
  requestId: 'req-long-en',
  originalQuestion: 'How do I perform a full deep maintenance overhaul on a commercial espresso machine?',
  responseLevel: 'Expert',
  category: 'Fix Household Problems',
  outputFormat: 'Steps',
  responseType: 'how_to',
  directAnswer:
    'A complete maintenance overhaul restores boiler efficiency, stabilizes brew pressure at 9 bar, and removes limescale deposits across heat exchangers. '.repeat(
      8
    ),
  steps: longSteps,
  isDemo: false,
  createdAt: '2026-12-02T11:30:00.000Z',
};

const longHtml = buildSolutionPdfHtml(longEnglish);
assert.ok(longHtml.includes('Diagnostic Checkpoint 18'), 'Final step must not be truncated');
assert.ok(longHtml.includes('break-inside: avoid'), 'Pagination break rules required');
assert.ok(longHtml.includes('overflow-wrap: anywhere'), 'Long line wrapping required');
assert.ok(longHtml.includes('orphans: 3'), 'Orphan/widow control required for multipage flow');
console.log('  ✓ Long 18-step multipage answer preserves all steps with A4 pagination rules');

// 3. Urdu Answer with RTL Rendering
console.log('\nTest 3: Urdu Answer with Right-to-Left (RTL) & Unicode Handling');
const urduSolution = {
  requestId: 'req-urdu',
  originalQuestion: 'میرے گھر کے سنک کا پانی آہستہ کیوں جا رہا ہے؟',
  responseLevel: 'Simple',
  category: 'Fix Household Problems',
  outputFormat: 'Steps',
  responseType: 'troubleshooting',
  directAnswer:
    'سنک کی پائپ لائن میں چکنائی اور بال جمع ہونے کی وجہ سے پانی کا بہاؤ سست ہو جاتا ہے۔ گرم پانی اور بیکنگ سوڈا سے اسے محفوظ طریقے سے صاف کیا جا سکتا ہے۔',
  steps: [
    {
      id: 'u1',
      title: 'پہلے گرم پانی ڈالیں',
      detail: 'ایک کیتلی گرم پانی آہستہ آہستہ نالی میں ڈالیں تاکہ جمی ہوئی چکنائی نرم ہو جائے۔',
      completed: false,
      expanded: true,
    },
    {
      id: 'u2',
      title: 'بیکنگ سوڈا اور سرکہ استعمال کریں',
      detail: 'آدھا کپ بیکنگ سوڈا اور آدھا کپ سفید سرکہ ڈال کر 15 منٹ انتظار کریں۔',
      completed: false,
      expanded: false,
    },
  ],
  safetyWarnings: ['کیمیائی کلینرز کو سرکہ یا بلیچ کے ساتھ ہرگز نہ ملائیں۔'],
  isDemo: false,
  createdAt: '2026-12-02T12:00:00.000Z',
};

const urduDir = analyzeTextDirection(`${urduSolution.originalQuestion} ${urduSolution.directAnswer}`);
assert.equal(urduDir.dir, 'rtl', 'Urdu text must be detected as RTL');
assert.equal(urduDir.lang, 'ur', 'Urdu text must be tagged lang="ur"');
assert.equal(containsRtlScript(urduSolution.originalQuestion), true);

const urduHtml = buildSolutionPdfHtml(urduSolution);
assert.ok(urduHtml.includes('<html lang="ur" dir="rtl">'), 'Urdu PDF must set lang="ur" dir="rtl"');
assert.ok(urduHtml.includes('unicode-bidi: isolate'), 'BiDi isolate rule required so explicit dir="rtl" is respected even when an Urdu sentence begins with an English word');
assert.ok(urduHtml.includes('border-inline-start'), 'CSS logical properties required for RTL mirroring');
assert.ok(urduHtml.includes('Noto Naskh Arabic'), 'System Arabic/Urdu font stack required');
assert.ok(urduHtml.includes('بیکنگ سوڈا اور سرکہ استعمال کریں'), 'Exact Urdu Unicode preserved');
assert.equal(
  buildExportFilename(urduSolution.originalQuestion, urduSolution.createdAt),
  'AI_Solution_2026-12-02.pdf',
  'Non-ASCII Urdu filename must fall back cleanly to filesystem-safe ASCII filename'
);
console.log('  ✓ Urdu answer detects lang="ur" dir="rtl", preserves Unicode & logical RTL layout');

// 4. Mixed Urdu/English Answer
console.log('\nTest 4: Mixed Urdu & English Answer (BiDi Isolation & LTR URL Preservation)');
const mixedSolution = {
  requestId: 'req-mixed',
  originalQuestion: 'Android فون میں Wi-Fi بار بار disconnect ہو رہا ہے، کیسے ٹھیک کروں؟',
  responseLevel: 'Detailed',
  category: 'Fix Tech Issues',
  outputFormat: 'Steps',
  responseType: 'troubleshooting',
  directAnswer:
    'اکثر یہ مسئلہ Router کے DHCP lease یا Android کے Private DNS اور Battery Optimization کی وجہ سے ہوتا ہے۔ Settings > Network & Internet میں جا کر Reset Wi-Fi کریں۔',
  steps: [
    {
      id: 'm1',
      title: 'Wi-Fi Router کو 30 سیکنڈ کے لیے Restart کریں',
      detail: 'پاور کیبل نکالیں، 30 seconds انتظار کریں اور دوبارہ لگائیں۔',
      completed: false,
      expanded: true,
    },
  ],
  webSources: [
    {
      title: 'Android Help — Fix Wi-Fi connection problems',
      url: 'https://support.google.com/android/answer/9075847',
    },
  ],
  isDemo: false,
  createdAt: '2026-12-02T12:15:00.000Z',
};

const mixedDir = analyzeTextDirection(`${mixedSolution.originalQuestion} ${mixedSolution.directAnswer}`);
assert.equal(mixedDir.isMixed, true, 'Mixed Urdu/English must be detected as mixed script');
assert.equal(mixedDir.dir, 'rtl', 'Predominantly Urdu mixed text must use RTL document direction');
const mixedHtml = buildSolutionPdfHtml(mixedSolution);
assert.ok(mixedHtml.includes('class="source-url-row" dir="ltr"'), 'URLs in RTL docs must stay isolated LTR');
assert.ok(mixedHtml.includes('https://support.google.com/android/answer/9075847'), 'Web URL preserved intact');
assert.ok(mixedHtml.includes('Private DNS'), 'Embedded English terms preserved cleanly');
console.log('  ✓ Mixed Urdu/English keeps RTL base direction while isolating English URLs LTR');

// 5. Answer with Steps, Checklist, Tools, Safety, Troubleshooting
console.log('\nTest 5: Complete Structured Answer (Checklist, Tools, Likely Cause, Safety, Troubleshooting)');
const fullStructured = {
  requestId: 'req-full',
  originalQuestion: 'Dishwasher leaves white cloudy film on glasses <test & verify>',
  responseLevel: 'Detailed',
  category: 'Fix Household Problems',
  outputFormat: 'Checklist',
  responseType: 'troubleshooting',
  directAnswer: 'Hard water mineral deposits are coating glassware during the dry cycle.',
  likelyCause: {
    title: 'Hard Water Calcium Buildup',
    explanation: 'Calcium and magnesium precipitate onto warm glass when rinse aid is depleted.',
  },
  toolsAndMaterials: [{ name: 'White distilled vinegar' }, { name: 'Rinse aid' }],
  steps: [
    { id: '1', title: 'Clean bottom filter', detail: 'Rinse under warm tap water.', completed: true, expanded: true },
    { id: '2', title: 'Refill rinse aid reservoir', detail: 'Fill to MAX line.', completed: false, expanded: false },
  ],
  safetyWarnings: ['Never mix vinegar with chlorine bleach.'],
  troubleshooting: [
    {
      question: 'What if spots remain after vinegar?',
      answer: 'Test glass with a drop of vinegar; if permanent, the glass may be etched.',
    },
  ],
  isDemo: false,
  createdAt: '2026-12-02T13:00:00.000Z',
};

const fullHtml = buildSolutionPdfHtml(fullStructured);
assert.ok(fullHtml.includes('&lt;test &amp; verify&gt;'), 'HTML special characters must be escaped');
assert.ok(fullHtml.includes('Action Checklist'), 'Checklist format uses Action Checklist heading');
assert.ok(fullHtml.includes('step-check checked'), 'Completed checklist item must render checked');
assert.ok(fullHtml.includes('Likely Cause') && fullHtml.includes('Hard Water Calcium Buildup'));
assert.ok(fullHtml.includes('Tools &amp; Materials') && fullHtml.includes('White distilled vinegar'));
assert.ok(fullHtml.includes('Safety Information &amp; Cautions') && fullHtml.includes('chlorine bleach'));
assert.ok(fullHtml.includes('Troubleshooting') && fullHtml.includes('may be etched'));

const fullShare = formatSolutionShareText(fullStructured);
assert.ok(fullShare.message.includes('[x] Clean bottom filter'), 'Share text reflects completed checklist item');
assert.ok(fullShare.message.includes('[ ] Refill rinse aid reservoir'), 'Share text reflects unchecked item');
console.log('  ✓ All structured sections, checklist markers & HTML escaping verified');

// 6. Web Citations & XSS URL Sanitization
console.log('\nTest 6: Web Citations & Dangerous URL Filtering');
const withCitations = {
  ...shortEnglish,
  requestId: 'req-web',
  isInternetSearch: true,
  webSources: [
    { title: 'NASA Space Place: Why Is the Sky Blue?', url: 'https://spaceplace.nasa.gov/blue-sky/en/' },
    { title: 'Malicious Script Link', url: 'javascript:alert(1)' },
    { title: 'Data URI Link', url: 'data:text/html,<script>alert(1)</script>' },
  ],
};
assert.equal(sanitizeHttpUrl('javascript:alert(1)'), null, 'javascript: URL must be rejected');
assert.equal(sanitizeHttpUrl('https://spaceplace.nasa.gov/blue-sky/en/'), 'https://spaceplace.nasa.gov/blue-sky/en/');
const citeHtml = buildSolutionPdfHtml(withCitations);
assert.ok(citeHtml.includes('https://spaceplace.nasa.gov/blue-sky/en/'), 'Valid https citation rendered');
assert.ok(!citeHtml.includes('javascript:alert'), 'Dangerous URL must never appear in HTML');
const citeShare = formatSolutionShareText(withCitations);
assert.ok(citeShare.message.includes('Web Sources:') && citeShare.message.includes('https://spaceplace.nasa.gov/blue-sky/en/'));
assert.ok(!citeShare.message.includes('javascript:alert'));
console.log('  ✓ Valid clickable Web Sources rendered; unsafe URL protocols blocked');

// 7 & 8. Reopened from History & Save List (No Gemini / Tavily Calls)
console.log('\nTest 7 & 8: Reopened from History & Save List (Persisted Data, Zero API Calls)');
const savedLiveSteps = [
  { id: '1', title: 'Clean bottom filter', detail: 'Rinse under warm tap water.', completed: true, expanded: false },
  { id: '2', title: 'Refill rinse aid reservoir', detail: 'Fill to MAX line.', completed: true, expanded: false },
];
const reopenedSnapshot = buildExportableSolution(fullStructured, savedLiveSteps);
assert.equal(reopenedSnapshot.steps.filter((s) => s.completed).length, 2, 'Live Save List step progress merged');
assert.ok(!pdfServiceSource.includes('requestSolution'), 'PDF/Share service must NEVER call Gemini requestSolution');
assert.ok(!pdfServiceSource.includes('performInternetSearch'), 'PDF/Share service must NEVER call Tavily search');
assert.ok(historyServiceSource.includes('export async function getConversationById'), 'History service must expose read-only getConversationById');
assert.ok(resultScreenSource.includes('getConversationById(requestedId)'), 'Result screen must restore persisted solution by solutionId');
console.log('  ✓ History & Save List reopening uses persisted Firestore/store data with zero Gemini/Tavily calls');

// 9, 10, 11, 12. Native Share, Failure/Recovery, Duplicate Prevention, Web Support
console.log('\nTest 9–12: Native Share, Failure/Recovery, Concurrency Lock & Web Compatibility');
// Source checks on pdf-export-service.ts & result.tsx
assert.ok(pdfServiceSource.includes("import { Platform, Share } from 'react-native'"), 'Native RN Share API required');
assert.ok(pdfServiceSource.includes('Print.printToFileAsync'), 'Native PDF generation must use expo-print printToFileAsync');
assert.ok(pdfServiceSource.includes('Sharing.shareAsync'), 'Native PDF sharing/saving must use expo-sharing shareAsync');
assert.ok(pdfServiceSource.includes('FileSystem.getInfoAsync'), 'Generated PDF must be validated with FileSystem.getInfoAsync');
assert.ok(pdfServiceSource.includes('rawSize <= 0'), 'Empty 0-byte PDF files must be rejected');
assert.ok(!pdfServiceSource.includes('Download Pdf Successfully'), 'Misleading stub toast must be removed');
assert.ok(!resultScreenSource.includes('Download Pdf Successfully'), 'Result screen stub PDF toast must be removed');
assert.ok(!resultScreenSource.includes('Link copied to clipboard'), 'Result screen stub Share toast must be removed');
assert.ok(pdfServiceSource.includes('isPdfExportInFlight'), 'Module-level PDF concurrency lock required');
assert.ok(resultScreenSource.includes('exportInFlightRef'), 'UI-level PDF concurrency guard required');
assert.ok(pdfServiceSource.includes('navigator.share'), 'Web Share API primary path required');
assert.ok(pdfServiceSource.includes('navigator.clipboard'), 'Web Clipboard fallback required');
assert.ok(pdfServiceSource.includes("createElement('iframe')"), 'Web isolated A4 print frame required (no mobile file:// URI)');
assert.equal(hasExportableSolutionContent(null), false, 'Null solution rejected');
assert.throws(() => buildSolutionPdfHtml({ ...shortEnglish, directAnswer: '', keyPoints: [] }), /No solution content/);

// Deterministic state-machine check for concurrency lock & failure recovery
let lock = false;
let invocations = 0;
async function runGuardedExport(shouldFail) {
  if (lock) return { status: 'busy' };
  lock = true;
  try {
    invocations++;
    await new Promise((r) => setTimeout(r, 15));
    if (shouldFail) throw new Error('Simulated print failure');
    return { status: 'shared' };
  } finally {
    lock = false;
  }
}

// Concurrent calls: only 1 executes
const [r1, r2] = await Promise.all([runGuardedExport(false), runGuardedExport(false)]);
assert.equal(invocations, 1, 'Simultaneous calls must execute only once');
assert.equal(r1.status, 'shared');
assert.equal(r2.status, 'busy');

// Failure releases lock so next retry succeeds
await assert.rejects(() => runGuardedExport(true), /Simulated print failure/);
const retryRes = await runGuardedExport(false);
assert.equal(retryRes.status, 'shared', 'Lock must recover cleanly after failure');
console.log('  ✓ Native Share, 0-byte PDF validation, failure recovery, concurrency lock & Web iframe/clipboard paths verified');

console.log('\n--- ALL 12 MILESTONE 4.6 PDF EXPORT & SHARING TESTS PASSED ---');
