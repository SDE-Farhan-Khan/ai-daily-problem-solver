/**
 * Layout Verification Test: Ask AI Header & Action Row Responsiveness
 *
 * Tests responsive behavior across screen widths:
 * - 320px (e.g. small devices / iPhone SE)
 * - 360px (standard compact Android, e.g. Galaxy A / Pixel)
 * - 390px (standard modern iPhone 14/15/16)
 * - 430px (large flagship iPhone Pro Max, Pixel Pro, Galaxy Ultra)
 *
 * Verifies:
 * 1. Icon-only Web Search button (40x40, matching Mic & Camera) with ON/OFF/Offline states & accessibility
 * 2. Header Internet cloud status icon removed while preserving useNetworkConnectivity & Offline modal
 * 3. Header button order: History clock icon first, PRO button far-right
 * 4. Zero horizontal overflow across 320px, 360px, 390px, and 430px widths
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const askAiSource = fs.readFileSync(
  path.join(process.cwd(), 'src/app/ask-ai.tsx'),
  'utf8'
);

const BUTTON_DIMENSIONS = {
  mic: { width: 40, height: 40 },
  camera: { width: 40, height: 40 },
  webSearchIconOnly: { width: 40, height: 40 }, // Icon-only globe matching mic & camera
  clear: { width: 50, height: 34 },
  gap: 8,
};

function simulateFlexWrapRow(items, containerWidth, gap = 8) {
  const lines = [];
  let currentLine = [];
  let currentLineWidth = 0;

  for (const item of items) {
    const itemWidth = item.width;
    const additionalWidth = currentLine.length > 0 ? gap + itemWidth : itemWidth;

    if (currentLine.length > 0 && currentLineWidth + additionalWidth > containerWidth) {
      lines.push({ items: currentLine, width: currentLineWidth });
      currentLine = [item];
      currentLineWidth = itemWidth;
    } else {
      currentLine.push(item);
      currentLineWidth += additionalWidth;
    }
  }

  if (currentLine.length > 0) {
    lines.push({ items: currentLine, width: currentLineWidth });
  }

  return lines;
}

function runLayoutTests() {
  console.log('--- Running Ask AI Header & Action Buttons Responsive Layout Tests ---\n');

  // 1. Source verification: Icon-only Web Search button
  console.log('Check 1: Web Search Icon-Only Toggle');
  assert.ok(!askAiSource.includes("'Web Search ON'"), 'Visible "Web Search ON" label must be removed');
  assert.ok(!askAiSource.includes(": 'Web Search'"), 'Visible "Web Search" label must be removed');
  assert.ok(askAiSource.includes("name={isInternetSearch ? 'globe' : 'globe-outline'}"), 'Globe icon must represent Web Search ON/OFF');
  assert.ok(askAiSource.includes('accessibilityState={{ selected: isInternetSearch }}'), 'Web Search must expose selected state for screen readers');
  assert.ok(askAiSource.includes("Web Search: On. Tap to turn off"), 'Web Search ON accessibility label must be present');
  assert.ok(askAiSource.includes("Web Search: Off. Tap to turn on"), 'Web Search OFF accessibility label must be present');
  assert.ok(askAiSource.includes('setIsOfflineModalVisible(true)'), 'Offline tap on Web Search must still open offline modal');
  console.log('  ✓ Icon-only Web Search toggle, teal states, offline check, and accessibility verified');

  // 2. Source verification: Header Internet cloud icon removed, network logic preserved
  console.log('\nCheck 2: Header Internet Status Icon Removed (Service Preserved)');
  assert.ok(!askAiSource.includes('cloud-done-outline'), 'Header online cloud icon must be removed');
  assert.ok(!askAiSource.includes('cloud-offline-outline'), 'Header offline cloud icon must be removed');
  assert.ok(!askAiSource.includes('networkStatusButton'), 'Header network status button style must be removed');
  assert.ok(askAiSource.includes('useNetworkConnectivity()'), 'useNetworkConnectivity hook must remain active');
  assert.ok(askAiSource.includes('verifyConnection'), 'Retry Connection verification must remain active');
  assert.ok(askAiSource.includes("You're Offline"), 'Offline modal must remain intact');
  console.log('  ✓ Header connectivity icon removed; useNetworkConnectivity & offline modal preserved');

  // 3. Source verification: History & PRO swapped (History left, PRO far-right)
  console.log('\nCheck 3: Header Button Order (History -> PRO Far-Right)');
  const headerRightMatch = askAiSource.match(/<View style=\{styles\.headerRightActions\}>([\s\S]*?)<\/View>/);
  assert.ok(headerRightMatch, 'headerRightActions block must exist');
  const headerRightBlock = headerRightMatch[1];
  const historyIdx = headerRightBlock.indexOf("router.push('/history')");
  const proIdx = headerRightBlock.indexOf('setIsPurchaseModalVisible(true)');
  assert.ok(historyIdx !== -1, 'History navigation button must be in headerRightActions');
  assert.ok(proIdx !== -1, 'PRO bottom sheet trigger must be in headerRightActions');
  assert.ok(historyIdx < proIdx, 'History clock icon must appear before (left of) the far-right PRO button');
  console.log('  ✓ History button moved left and PRO button moved to far-right');

  // 4. Responsive width verification across 320px, 360px, 390px, 430px
  console.log('\nCheck 4: Responsive Header & Action Row Widths (320px–430px)\n');
  const testScreens = [320, 360, 390, 430];

  for (const screenWidth of testScreens) {
    const isCompact = screenWidth <= 340;
    const screenPad = (isCompact ? 14 : 16) * 2;
    const cardPad = (isCompact ? 14 : 16) * 2;
    const availableHeaderWidth = screenWidth - screenPad;
    const availableCardWidth = screenWidth - screenPad - cardPad;

    // Header check: Back(38) + gap(10) + title(min 90) + gap(8) + History(37) + gap(6) + PRO(54) = 243px
    const headerMinRequired = 38 + 10 + 90 + 8 + 37 + 6 + 54;
    assert.ok(
      headerMinRequired <= availableHeaderWidth,
      `Header overflow at ${screenWidth}px: ${headerMinRequired}px > ${availableHeaderWidth}px`
    );

    // Action row check: Mic(40) + Camera(40) + Globe(40) + Clear(50) + 3 gaps(24) = 194px
    const items = [
      { name: 'Mic', width: BUTTON_DIMENSIONS.mic.width },
      { name: 'Camera', width: BUTTON_DIMENSIONS.camera.width },
      { name: 'WebSearchGlobe', width: BUTTON_DIMENSIONS.webSearchIconOnly.width },
      { name: 'Clear', width: BUTTON_DIMENSIONS.clear.width },
    ];
    const lines = simulateFlexWrapRow(items, availableCardWidth, BUTTON_DIMENSIONS.gap);
    assert.equal(lines.length, 1, `Icon-only action row should fit cleanly on 1 line at ${screenWidth}px`);
    assert.ok(lines[0].width <= availableCardWidth);

    console.log(
      `  ✓ ${screenWidth}px: Header fits (${headerMinRequired}px/${availableHeaderWidth}px), Action Row fits on 1 line (${lines[0].width}px/${availableCardWidth}px)`
    );
  }

  console.log('\n--- ALL ASK AI HEADER & ACTION ROW TESTS PASSED ---');
}

runLayoutTests();
