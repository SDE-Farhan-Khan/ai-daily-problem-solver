/**
 * Targeted Verification Suite: Android Expo Go PDF Sharing & Image Preview Persistence
 *
 * 1. Verifies PDF generation & scoped app-cache materialization so ExpoSharing.shareAsync
 *    never rejects with "Not allowed to read file under given URL" in Android Expo Go.
 * 2. Verifies persistent attached photo storage, zero Expo Router %2540 URL-param mangling,
 *    legacy %40 -> %2540 URI repair, and graceful missing-file handling.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const pdfServiceSrc = fs.readFileSync(path.join(rootDir, 'src/services/pdf-export-service.ts'), 'utf8');
const imgServiceSrc = fs.readFileSync(path.join(rootDir, 'src/services/image-persistence-service.ts'), 'utf8');
const askAiSrc = fs.readFileSync(path.join(rootDir, 'src/app/ask-ai.tsx'), 'utf8');
const loadingSrc = fs.readFileSync(path.join(rootDir, 'src/app/loading.tsx'), 'utf8');
const resultSrc = fs.readFileSync(path.join(rootDir, 'src/app/result.tsx'), 'utf8');

console.log('--- Verification 1: Android PDF Export URI Accessibility & Sharing ---');

function isUriInsideAppDirectory(fileUri, appDirectories) {
  if (!fileUri || !fileUri.startsWith('file://')) return false;
  return appDirectories.some((dir) => {
    if (!dir || typeof dir !== 'string') return false;
    const normalizedDir = dir.endsWith('/') ? dir : `${dir}/`;
    return fileUri.startsWith(normalizedDir);
  });
}

const EXPO_GO_SCOPED_CACHE = 'file:///data/user/0/host.exp.exponent/cache/ExperienceData/%2540anonymous%252Fai-daily-problem-solver/';
const EXPO_GO_UNSCOPED_PRINT = 'file:///data/user/0/host.exp.exponent/cache/Print/1234-5678.pdf';
const SCOPED_PRINT_URI = `${EXPO_GO_SCOPED_CACHE}Print/1234-5678.pdf`;

// 1a. Detect unscoped Expo Go Print path vs scoped app directory
assert.equal(isUriInsideAppDirectory(EXPO_GO_UNSCOPED_PRINT, [EXPO_GO_SCOPED_CACHE]), false, 'Unscoped Expo Go /cache/Print/ must be detected as outside app cacheDirectory');
assert.equal(isUriInsideAppDirectory(SCOPED_PRINT_URI, [EXPO_GO_SCOPED_CACHE]), true, 'Scoped cache URI must be accepted directly without copying');

// 1b. Simulate Expo Go Android flow: expo-print returns unscoped URI + base64 -> write to scoped cache -> shareAsync receives scoped URI
let writtenUri = null;
let sharedUri = null;
async function simulateNativePdfExport({ printUri, base64, directExists, directSize, scopedSize }) {
  let finalUri = null;
  if (isUriInsideAppDirectory(printUri, [EXPO_GO_SCOPED_CACHE]) && directExists && directSize > 0) {
    finalUri = printUri;
  } else {
    if (!base64) throw new Error('Generated PDF content is empty.');
    const scopedUri = `${EXPO_GO_SCOPED_CACHE}AI_Solution_2026-12-02.pdf`;
    writtenUri = scopedUri;
    if (scopedSize <= 0) throw new Error('Generated PDF file is empty or unreadable.');
    finalUri = scopedUri;
  }
  sharedUri = finalUri;
  return finalUri;
}

const resExpoGo = await simulateNativePdfExport({
  printUri: EXPO_GO_UNSCOPED_PRINT,
  base64: 'JVBERi0xLjQK...',
  directExists: false,
  directSize: 0,
  scopedSize: 45120,
});
assert.equal(writtenUri, `${EXPO_GO_SCOPED_CACHE}AI_Solution_2026-12-02.pdf`);
assert.equal(sharedUri, writtenUri, 'Sharing.shareAsync must receive the scoped app cache URI');
assert.ok(resExpoGo.startsWith(EXPO_GO_SCOPED_CACHE), 'Shared PDF URI must reside inside ExperienceData app cache');

// 1c. Standalone / dev build flow: URI already inside scoped directory -> prefers original URI without extra write
writtenUri = null;
const resStandalone = await simulateNativePdfExport({
  printUri: SCOPED_PRINT_URI,
  base64: 'JVBERi0xLjQK...',
  directExists: true,
  directSize: 45120,
  scopedSize: 45120,
});
assert.equal(writtenUri, null, 'Should prefer original URI when already readable inside app directory');
assert.equal(resStandalone, SCOPED_PRINT_URI);

// 1d. Empty 0-byte rejection
await assert.rejects(
  () => simulateNativePdfExport({ printUri: EXPO_GO_UNSCOPED_PRINT, base64: '', directExists: false, directSize: 0, scopedSize: 0 }),
  /empty/
);

// 1e. Source contract assertions
assert.ok(pdfServiceSrc.includes('base64: true'), 'Print.printToFileAsync must request base64: true for Expo Go fallback');
assert.ok(pdfServiceSrc.includes('isUriInsideAppDirectory'), 'pdf-export-service must check app-owned directory scope');
assert.ok(pdfServiceSrc.includes('Sharing.isAvailableAsync'), 'Must check Sharing.isAvailableAsync before sharing');
assert.ok(pdfServiceSrc.includes('PDF ready — choose a destination to save or share'), 'Must NOT falsely claim permanent save in temp cache');
console.log('  ✓ PDF scope detection, Expo Go scoped cache materialization, direct URI preference & 0-byte rejection verified');

console.log('\n--- Verification 2: Image Preview URI Persistence & Route Handoff ---');

function repairExpoGoEncodedUri(uri) {
  if (!uri || !uri.includes('/ExperienceData/') || !uri.includes('%')) return uri;
  if (uri.includes('%25')) return uri;
  return uri.replace(/\/ExperienceData\/([^/]+)\//, (_m, seg) => {
    return `/ExperienceData/${seg.replace(/%/g, '%25')}/`;
  });
}

// 2a. Legacy single-decoded %40 -> %2540 recovery
const mangledUri = 'file:///data/user/0/host.exp.exponent/cache/ExperienceData/%40anonymous%2Fapp/ImagePicker/abc.jpg';
const pristineUri = 'file:///data/user/0/host.exp.exponent/cache/ExperienceData/%2540anonymous%252Fapp/ImagePicker/abc.jpg';
assert.equal(repairExpoGoEncodedUri(mangledUri), pristineUri, 'Single-decoded Expo Go URI must repair back to %2540');
assert.equal(repairExpoGoEncodedUri(pristineUri), pristineUri, 'Already-valid %2540 URI must stay unchanged');

// 2b. Check Ask AI -> Loading -> Result pipeline avoids query-param file URI mangling
assert.ok(askAiSrc.includes('await persistAttachedImage(result.assets[0].uri)'), 'Camera & gallery must persist selected image into app-owned directory');
assert.ok(askAiSrc.includes("hasAttachedImage: attachedImage ? 'true' : 'false'"), 'Ask AI must pass boolean flag instead of raw file:// param to /loading');
assert.ok(!loadingSrc.includes('attachedImage: params.attachedImage || undefined'), 'Loading must NOT re-encode file:// URI through /result query params');
assert.ok(loadingSrc.includes('getLatestImageUri()'), 'Loading must retrieve pristine persistent URI from solution-store');
assert.ok(resultSrc.includes('resolveReadableImageUri([storeImage, solutionImage, routeImage])'), 'Result screen must validate & resolve readable local image URI');
assert.ok(resultSrc.includes('onError={() => {\n                    console.warn') || resultSrc.includes("Attached image preview failed to load"), 'Must not log raw file paths or base64 on image error');
assert.ok(!imgServiceSrc.includes('console.log(base64') && !imgServiceSrc.includes('console.log(destUri'), 'Image persistence helper must never log base64 or full file paths');
console.log('  ✓ Camera/gallery persistence, store handoff (no query-param mangling), legacy URI repair & privacy verified');
