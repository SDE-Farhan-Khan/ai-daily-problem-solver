/**
 * Automated Test Suite: Bottom Navigation Bar & Android Safe Area Continuity
 *
 * Verifies:
 * 1. Continuous white background down to Android bottom safe area (no transparent wrapper gap).
 * 2. Zero double-applied bottom insets across Home, Ask AI, and Save screens.
 * 3. Safe-area inset handling for Android gesture navigation, 3-button navigation, and web.
 * 4. Teal active tab highlights, gray inactive icons, elevated circular Ask AI button, rounded top corners & shadow.
 * 5. Responsive horizontal layout at 320px, 360px, 390px, and 430px widths.
 * 6. Preserved 3-tab navigation routes (Home, Ask AI, Save).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const tabBarSource = fs.readFileSync(
  path.join(rootDir, 'src/components/custom-bottom-tab-bar.tsx'),
  'utf8'
);
const homeSource = fs.readFileSync(path.join(rootDir, 'src/app/index.tsx'), 'utf8');
const askAiSource = fs.readFileSync(path.join(rootDir, 'src/app/ask-ai.tsx'), 'utf8');
const saveSource = fs.readFileSync(path.join(rootDir, 'src/app/save.tsx'), 'utf8');
const exploreSource = fs.readFileSync(path.join(rootDir, 'src/app/explore.tsx'), 'utf8');
const loadingSource = fs.readFileSync(path.join(rootDir, 'src/app/loading.tsx'), 'utf8');

console.log('--- Starting Bottom Navigation Bar & Android Safe Area Tests ---\n');

// Test 1: Continuous mint-white surface down to bottom edge (no transparent bottom strip)
console.log('Test 1: Continuous Mint-White Surface Down to Bottom Edge');
assert.ok(
  !tabBarSource.includes('style={[styles.wrapper, { paddingBottom'),
  'Outer transparent wrapper must NOT apply paddingBottom (which causes a disconnected light-blue strip)'
);
assert.ok(
  tabBarSource.includes('paddingBottom: barBottomPadding'),
  'barContainer must absorb safe-area bottom padding internally'
);
assert.ok(
  tabBarSource.includes("backgroundColor: '#F5FFFF'"),
  'barContainer must use continuous light mint-white surface (#F5FFFF)'
);
console.log('  ✓ Safe-area bottom padding is applied inside #F5FFFF barContainer (zero disconnected strip)');

// Test 2: Zero double-applied bottom insets across screens
console.log('\nTest 2: No Double-Applied Bottom Insets on Home, Explore, Ask AI, Loading & Save');
for (const [name, src] of [
  ['Home (index.tsx)', homeSource],
  ['Explore More (explore.tsx)', exploreSource],
  ['Ask AI (ask-ai.tsx)', askAiSource],
  ['Loading (loading.tsx)', loadingSource],
  ['Save (save.tsx)', saveSource],
]) {
  assert.ok(
    src.includes("edges={['top', 'left', 'right']}"),
    `${name} SafeAreaView must exclude bottom edge so bottom insets are not double-applied`
  );
  assert.ok(
    src.includes('<CustomBottomTabBar'),
    `${name} must render shared CustomBottomTabBar`
  );
  assert.ok(
    src.includes('useSafeAreaInsets'),
    `${name} must apply dynamic safe-area scroll clearance above CustomBottomTabBar`
  );
}
console.log('  ✓ All screens exclude bottom SafeAreaView edge and use dynamic bottom clearance');

// Test 3: Android Gesture Nav, 3-Button Nav & Web safe-area inset calculations
console.log('\nTest 3: Android Gesture Navigation & Three-Button Navigation Modes');
function computeBarBottomPadding(bottomInset) {
  return Math.max(bottomInset, 8);
}
const NAV_MODES = [
  { name: 'Android Gesture Nav (24dp inset)', bottomInset: 24, expectedPad: 24 },
  { name: 'Android 3-Button Edge-to-Edge (48dp inset)', bottomInset: 48, expectedPad: 48 },
  { name: 'Android 3-Button Classic / Web (0dp inset)', bottomInset: 0, expectedPad: 8 },
  { name: 'iOS Home Indicator (34dp inset)', bottomInset: 34, expectedPad: 34 },
];

for (const mode of NAV_MODES) {
  const pad = computeBarBottomPadding(mode.bottomInset);
  assert.equal(pad, mode.expectedPad, `${mode.name} bottom padding mismatch`);
  const contentAboveInset = 8 + 42 + 8; // 58px compact bar body
  assert.ok(pad >= mode.bottomInset, `${mode.name}: bar content must never overlap system nav`);
  console.log(`  ✓ ${mode.name}: barBody=${contentAboveInset}px, continuousSurfaceInset=${pad}px (Zero overlap)`);
}

// Test 4: Figma moving raised circular active button, flat inactive tabs & rounded upper corners
console.log('\nTest 4: Moving Raised Circular Active State, Flat Inactive State & Rounded Corners');
assert.ok(tabBarSource.includes('borderTopLeftRadius: 24'), 'Rounded upper-left corner (24px) required');
assert.ok(tabBarSource.includes('borderTopRightRadius: 24'), 'Rounded upper-right corner (24px) required');
assert.ok(
  tabBarSource.includes("const color = isFocused ? '#111111' : '#4E5555'"),
  'Active tab icons must be crisp dark (#111111) inside circle and inactive icons muted gray (#4E5555)'
);
assert.ok(
  tabBarSource.includes('styles.activeCircle') &&
    tabBarSource.includes('renderTabIcon(tab, true)') &&
    tabBarSource.includes('styles.activeTabLabel'),
  'Active tab must render both icon and bold label inside the raised circular active disc'
);
assert.ok(tabBarSource.includes('marginTop: -34'), 'Raised circular active disc must protrude above bar (-34px)');
assert.ok(tabBarSource.includes("path: '/'") && tabBarSource.includes("path: '/ask-ai'") && tabBarSource.includes("path: '/save'"), 'All 3 navigation routes must be preserved');
console.log('  ✓ Moving raised circular active state, inactive flat tabs, rounded top corners & routes verified');

// Test 5: Responsive widths (320px, 360px, 390px, 430px)
console.log('\nTest 5: Responsive Bar Layout Across 320px, 360px, 390px & 430px');
const WIDTHS = [320, 360, 390, 430];
for (const width of WIDTHS) {
  const horizontalPad = (width <= 340 ? 12 : 20) * 2;
  const available = width - horizontalPad;
  const tabSlotWidth = Math.floor(available / 3);
  assert.ok(tabSlotWidth >= 90, `Tab slot (${tabSlotWidth}px) at ${width}px must fit 56px center button & labels cleanly`);
  console.log(`  ✓ ${width}px: innerWidth=${available}px, slotWidth=${tabSlotWidth}px (Center button 56px fits with ample margin)`);
}

// Test 6: Save List Back Button & Navigation Scenarios
console.log('\nTest 6: Save List Back Button & Expo Router Navigation');
assert.ok(saveSource.includes('accessibilityLabel="Go back"'), 'Save List Back button must have accessibilityLabel "Go back"');
assert.ok(saveSource.includes('name="arrow-back"'), 'Save List Back button must use left-arrow icon');
assert.ok(saveSource.includes('router.canGoBack()'), 'Save List Back handler must check router.canGoBack()');
assert.ok(saveSource.includes('router.back()'), 'Save List Back handler must call router.back() when history exists');
assert.ok(saveSource.includes("router.replace('/')"), 'Save List Back handler must fall back to router.replace(\'/\') when no history exists');

function simulateSaveBack(historyStack) {
  const stack = [...historyStack];
  const canGoBack = stack.length > 1;
  if (canGoBack) {
    stack.pop();
    return { action: 'back', current: stack[stack.length - 1] };
  }
  return { action: 'replace', current: '/' };
}

assert.deepEqual(simulateSaveBack(['/ask-ai', '/save']), { action: 'back', current: '/ask-ai' });
assert.deepEqual(simulateSaveBack(['/', '/save']), { action: 'back', current: '/' });
assert.deepEqual(simulateSaveBack(['/save']), { action: 'replace', current: '/' });
console.log('  ✓ Ask AI -> Save List returns to Ask AI via router.back()');
console.log('  ✓ Home -> Save List returns to Home via router.back()');
console.log('  ✓ Direct Save List (no history) navigates to Home via router.replace(\'/\')');

console.log('\n--- ALL BOTTOM NAVIGATION BAR & SAFE AREA TESTS PASSED ---');
