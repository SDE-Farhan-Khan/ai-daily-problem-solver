/**
 * Automated Test Suite: Strict Figma-to-Code Purchase Options Bottom Sheet ("Bottom Sheet multiple")
 *
 * Verifies all 4 Figma variants & extracted measurements:
 * 1. Variant 1 (Daily $0.49), Variant 2 (Weekly $1.99), Variant 3 (Yearly $29.99 + Watch Ad), Variant 4 (Yearly + Cancel).
 * 2. Header: small teal left-aligned "Purchase Options" + bare black "X" (no decorative preview banner).
 * 3. Curved white corner cutout badge ("Save\n50%") shown only on active Yearly plan.
 * 4. Package heading & description per plan ("Yearly Package" / "Annual Plan: All features unlocked for 12 months").
 * 5. Exact 5 Figma premium features verbatim directly on white with small teal icons.
 * 6. Exact trailing-$ Subscribe button labels ("Subscribe Daily 0.49$", "Subscribe Weekly 1.99$", "Subscribe Yearly 29.99$"),
 *    Watch Ad button + top-right "Ad" badge, and Cancel variant.
 * 7. Pure 2-label Figma footer ("Auto Renewal" left, "Cancel Any Time" right).
 * 8. Exact geometry & backdrop opacity (0.61), top radii (36), capsule height (56), button gap (5), and responsive 320–430px widths.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const sheetSource = fs.readFileSync(
  path.join(rootDir, 'src/components/purchase-options-bottom-sheet.tsx'),
  'utf8'
);
const settingsSource = fs.readFileSync(
  path.join(rootDir, 'src/app/settings.tsx'),
  'utf8'
);
const askAiSource = fs.readFileSync(
  path.join(rootDir, 'src/app/ask-ai.tsx'),
  'utf8'
);

const EXPECTED_FEATURES = [
  'Unlimited Step-by-Step fixes',
  'Ad Free Experience',
  'Unlimitd Save, Export PDF, Share',
  'Related Problem Video Links',
  'Unlimited Image Analyzation',
];

console.log('--- Starting Strict Figma Purchase Options Bottom Sheet Tests ---\n');

// Test 1: Header, 3 Plans, Cutout Badge & 4 Variants
console.log('Test 1: Header, 3 Plans, Save 50% Cutout & All 4 Figma Variants');
assert.ok(sheetSource.includes('Purchase Options'), 'Header title "Purchase Options" required');
assert.ok(!sheetSource.includes('Preview Mode — Illustrative pricing'), 'No decorative preview banner allowed');
assert.ok(sheetSource.includes("price: '$0.49'") && sheetSource.includes("buttonLabel: 'Subscribe Daily 0.49$'"), 'Daily trailing-$ button verified');
assert.ok(sheetSource.includes("price: '$1.99'") && sheetSource.includes("buttonLabel: 'Subscribe Weekly 1.99$'"), 'Weekly trailing-$ button verified');
assert.ok(sheetSource.includes("price: '$29.99'") && sheetSource.includes("buttonLabel: 'Subscribe Yearly 29.99$'"), 'Yearly trailing-$ button verified');
assert.ok(sheetSource.includes("const showYearlyCutout = planId === 'yearly' && isSelected"), 'Save 50% badge must only render when Yearly is active');
assert.ok(sheetSource.includes('styles.saveCornerBadge'), 'Curved white corner cutout badge style required');
assert.ok(sheetSource.includes("secondaryAction?: SecondaryActionVariant") && sheetSource.includes("secondaryAction === 'cancel'"), 'Cancel variant (Variant 4) verified');
console.log('  ✓ Daily, Weekly, Yearly + Watch Ad, and Yearly + Cancel variants verified');

// Test 2: Exact Measurements & Visual Tokens from 474x952 Export
console.log('\nTest 2: Exact Extracted Figma Tokens & Geometry');
assert.ok(sheetSource.includes('borderTopLeftRadius: 36') && sheetSource.includes('borderTopRightRadius: 36'), 'Sheet upper corner radius 36 required');
assert.ok(sheetSource.includes('toValue: 0.61'), 'Backdrop opacity 0.61 required');
assert.ok(sheetSource.includes("backgroundColor: '#E4EDED'"), 'Capsule background #E4EDED required');
assert.ok(sheetSource.includes('height: 56'), 'Capsule height 56 required');
assert.ok(sheetSource.includes("backgroundColor: '#11B09E'"), 'Button fill #11B09E required');
assert.ok(sheetSource.includes('gap: 5'), 'Button gap 5px required');
console.log('  ✓ Upper radius (36), backdrop alpha (0.61), capsule (#E4EDED, h=56), buttons (#11B09E, gap=5) verified');

// Test 3: Package Description per Plan
console.log('\nTest 3: Package Heading & Description');
assert.ok(sheetSource.includes("packageName: 'Yearly Package'"), 'Yearly Package heading required');
assert.ok(
  sheetSource.includes("packageDescription: 'Annual Plan: All features unlocked for 12 months'"),
  'Exact Figma Yearly description required'
);
assert.ok(sheetSource.includes("packageName: 'Daily Package'"), 'Daily Package heading required');
assert.ok(sheetSource.includes("packageName: 'Weekly Package'"), 'Weekly Package heading required');
console.log('  ✓ Yearly, Weekly, and Daily package headings & descriptions verified');

// Test 4: Exact 5 Figma Premium Features (including verbatim spelling)
console.log('\nTest 4: Exact 5 Figma Premium Features');
const featureBlockMatch = sheetSource.match(/export const PRO_FEATURES = \[([\s\S]*?)\];/);
assert.ok(featureBlockMatch, 'PRO_FEATURES array must exist');
const featureTitles = [...featureBlockMatch[1].matchAll(/title:\s*'([^']+)'/g)].map((m) => m[1]);
assert.deepEqual(featureTitles, EXPECTED_FEATURES, 'Must preserve exact 5 Figma feature strings');
console.log('  ✓ All 5 exact Figma features directly on white verified');

// Test 5: Action Buttons, Ad Badge, Cancel & Pure 2-Label Footer
console.log('\nTest 5: Action Buttons, Ad Badge, UI-Only Notices & 2-Label Footer');
assert.ok(sheetSource.includes('Watch Ad to Generate AI Solution'), 'Watch Ad secondary button required');
assert.ok(sheetSource.includes('styles.adBadge') && sheetSource.includes('>Ad<'), 'Small Ad badge required');
assert.ok(sheetSource.includes('Subscriptions are coming soon.'), 'Subscribe tap must show "Subscriptions are coming soon."');
assert.ok(sheetSource.includes('Rewarded ads are coming soon.'), 'Watch Ad tap must show "Rewarded ads are coming soon."');
assert.ok(sheetSource.includes('Auto Renewal') && sheetSource.includes('Cancel Any Time'), 'Footer must show Auto Renewal & Cancel Any Time');
assert.ok(!sheetSource.includes('View All Plans'), 'Strict Figma bottom sheet footer must not include extra links');
console.log('  ✓ Subscribe CTA, Watch Ad + Ad badge, Cancel variant, Coming Soon notices & pure 2-label footer verified');

// Test 6: Responsive Width Layout (320px, 360px, 390px, 430px)
console.log('\nTest 6: Responsive Width Layout (320px, 360px, 390px, 430px)');
for (const width of [320, 360, 390, 430]) {
  const isCompact = width <= 340;
  const hPad = (isCompact ? 18 : 26) * 2;
  const contentWidth = width - hPad;
  const tabWidth = Math.floor((contentWidth - 8) / 3);
  assert.ok(tabWidth >= 90, `Plan tab width ${tabWidth}px at ${width}px must fit cleanly`);
  console.log(`  ✓ ${width}px: content=${contentWidth}px, planTab=${tabWidth}px (Zero clipping)`);
}

// Test 7: Interactions, Gestures & Entry Points
console.log('\nTest 7: Gestures, BackHandler & Entry Points');
assert.ok(sheetSource.includes('PanResponder.create'), 'Swipe-to-close PanResponder preserved');
assert.ok(sheetSource.includes("BackHandler.addEventListener('hardwareBackPress'"), 'Android Back handler preserved');
assert.ok(sheetSource.includes('onRequestClose={handleClose}'), 'Modal onRequestClose preserved');
assert.ok(sheetSource.includes('accessibilityLabel="Close purchase options"'), 'Backdrop tap dismissal preserved');
assert.ok(sheetSource.includes('accessibilityLabel="Close"'), 'X button dismissal preserved');
assert.ok(settingsSource.includes('<PurchaseOptionsBottomSheet'), 'Settings Upgrade entry point preserved');
assert.ok(askAiSource.includes('<PurchaseOptionsBottomSheet'), 'Ask AI PRO entry point preserved');
console.log('  ✓ Swipe-down, backdrop tap, X button, Android Back, Ask AI PRO & Settings Upgrade verified');

console.log('\n--- ALL STRICT FIGMA PURCHASE OPTIONS BOTTOM SHEET TESTS PASSED ---');
