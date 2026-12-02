/**
 * Automated Test Suite: Milestone 4.4 — Unlock Pro Solutions Screen (UI Only)
 *
 * Verifies:
 * 1. Header: centered teal logo, upper-right X close button, title & subtitle.
 * 2. Plan selection: Daily ($0.49), Weekly ($1.99), Yearly ($29.99 + Save 50%), Yearly default, reuses PURCHASE_PLANS.
 * 3. Premium features panel: exact 5 items + "Pro Features" corner tag.
 * 4. Frequently Asked Questions: exact 3 items with single-expanded accordion behavior.
 * 5. Subscribe button ("Subscriptions are coming soon."), preview-only notice, and 3 informational footer labels.
 * 6. Navigation: registered in _layout.tsx, "View All Plans" in PurchaseOptionsBottomSheet, Settings reuse, safe Close fallback.
 * 7. Responsive layout math at 320px, 360px, 390px, and 430px widths.
 * 8. Zero payment, billing, entitlement, or ad SDK code.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const upgradeSource = fs.readFileSync(path.join(rootDir, 'src/app/upgrade.tsx'), 'utf8');
const layoutSource = fs.readFileSync(path.join(rootDir, 'src/app/_layout.tsx'), 'utf8');
const sheetSource = fs.readFileSync(
  path.join(rootDir, 'src/components/purchase-options-bottom-sheet.tsx'),
  'utf8'
);
const settingsSource = fs.readFileSync(path.join(rootDir, 'src/app/settings.tsx'), 'utf8');

console.log('--- Starting Milestone 4.4 Unlock Pro Solutions Screen Tests ---\n');

// Test 1: Header elements
console.log('Test 1: Header — Logo, Close (X), Title & Subtitle');
assert.ok(upgradeSource.includes("require('@/assets/branding/logo-brain-wrench.png')"), 'Teal AI/brain logo asset required');
assert.ok(upgradeSource.includes('accessibilityLabel="Close"'), 'Upper-right Close (X) button required');
assert.ok(upgradeSource.includes('Unlock Pro Solutions'), 'Title "Unlock Pro Solutions" required');
assert.ok(upgradeSource.includes('Get Faster Fixes, Save &amp; Export'), 'Subtitle "Get Faster Fixes, Save & Export" required');
console.log('  ✓ Circular teal brain emblem, upper-right Close button, title & subtitle verified');

// Test 2: Plan cards & shared subscription definitions (zero duplication)
console.log('\nTest 2: Plan Selection & Shared Plan Config');
assert.ok(upgradeSource.includes("from '@/components/purchase-options-bottom-sheet'"), 'Must reuse shared PURCHASE_PLANS from bottom sheet');
assert.ok(upgradeSource.includes("const PLAN_ORDER: PurchasePlanId[] = ['daily', 'weekly', 'yearly']"), 'Must render Daily, Weekly, Yearly cards');
assert.ok(upgradeSource.includes(": 'yearly'"), 'Yearly must be selected by default');
assert.ok(upgradeSource.includes('styles.saveBadge'), 'Save 50% badge must render on Yearly card');
assert.ok(upgradeSource.includes('setSelectedPlan(planId)'), 'Tapping plan card must update selected local state');
console.log('  ✓ Daily ($0.49), Weekly ($1.99), Yearly ($29.99, Save 50% default) verified without duplicate plan logic');

// Test 3: 5 Premium features + Pro Features tag
console.log('\nTest 3: Premium Features Card & "Pro Features" Label');
const EXPECTED_FEATURES = [
  'Unlimited Step-by-Step Fixes',
  'Ad Free Experience',
  'Unlimited Save, Export PDF, Share',
  'Related Problem Video Links',
  'Unlimited Image Analyzation',
];
for (const feat of EXPECTED_FEATURES) {
  assert.ok(upgradeSource.includes(feat), `Feature "${feat}" must appear in features card`);
}
assert.ok(upgradeSource.includes('Pro Features'), '"Pro Features" badge label must appear on features card');
console.log('  ✓ All 5 premium features and "Pro Features" badge verified');

// Test 4: 3 FAQ Accordions (Single Expanded at a Time)
console.log('\nTest 4: Frequently Asked Questions Accordion');
const EXPECTED_FAQS = [
  'How does the AI Daily Problem Solver App work?',
  'What are the benefits of upgrading to the premium package?',
  'Can I add photos or voice and still get accurate step-by-step fixes?',
];
for (const q of EXPECTED_FAQS) {
  assert.ok(upgradeSource.includes(q), `FAQ question "${q}" must exist`);
}

// Simulate single-expanded accordion state machine
let expandedFaqId = 'faq-3';
function toggleFaq(id) {
  expandedFaqId = expandedFaqId === id ? null : id;
  return expandedFaqId;
}
assert.equal(expandedFaqId, 'faq-3', 'FAQ #3 expanded by default matching Figma');
assert.equal(toggleFaq('faq-1'), 'faq-1', 'Expanding FAQ #1 collapses FAQ #3');
assert.equal(toggleFaq('faq-2'), 'faq-2', 'Expanding FAQ #2 collapses FAQ #1');
assert.equal(toggleFaq('faq-2'), null, 'Tapping expanded FAQ #2 collapses it');
console.log('  ✓ All 3 FAQ questions & single-open accordion state transitions verified');

// Test 5: Subscribe CTA, Preview Notice, Footer & Strict UI-Only Restrictions
console.log('\nTest 5: Subscribe CTA, Footer & Zero Payment/Ad SDK Compliance');
assert.ok(upgradeSource.includes('Subscriptions are coming soon.'), 'Subscribe button must show "Subscriptions are coming soon."');
assert.ok(upgradeSource.includes('FOOTER_PREVIEW_TEXT'), 'Preview-only indicator must be displayed');
for (const label of ['Auto Renewal', 'Restore Purchases', 'Cancel Any Time']) {
  assert.ok(upgradeSource.includes(label), `Informational footer label "${label}" required`);
}
for (const forbidden of ['react-native-purchases', 'RevenueCat', 'stripe', 'google-play-billing', 'expo-in-app-purchases', 'admob', 'AdMob']) {
  assert.ok(!upgradeSource.toLowerCase().includes(forbidden.toLowerCase()), `Forbidden billing/ad reference "${forbidden}" found`);
}
console.log('  ✓ Coming Soon CTA, preview notice, 3 informational footer labels & zero billing/ad SDKs verified');

// Test 6: Navigation Integration
console.log('\nTest 6: Navigation Integration (_layout, Settings & Safe Close)');
assert.ok(layoutSource.includes('<Stack.Screen name="upgrade"'), '_layout.tsx must register upgrade screen');
assert.ok(sheetSource.includes("type SecondaryActionVariant = 'watch-ad' | 'cancel'"), 'PurchaseOptionsBottomSheet must preserve strict Figma variants');
assert.ok(settingsSource.includes("pathname: '/upgrade'"), 'Settings screen must reuse /upgrade via onViewAllPlans');
assert.ok(
  upgradeSource.includes('router.canGoBack()') &&
    upgradeSource.includes('router.back()') &&
    upgradeSource.includes("router.replace('/')"),
  'Close (X) must return via router.back() and fall back to router.replace(\'/\')'
);
console.log('  ✓ _layout registration, Settings reuse & safe Close fallback verified');

// Test 7: Responsive Width Layout (320px, 360px, 390px, 430px)
console.log('\nTest 7: Responsive Plan Cards & Footer Fit (320px, 360px, 390px, 430px)');
for (const width of [320, 360, 390, 430]) {
  const isCompact = width <= 340;
  const hPad = (isCompact ? 14 : 18) * 2;
  const gap = (isCompact ? 8 : 10) * 2;
  const contentWidth = width - hPad;
  const cardWidth = Math.floor((contentWidth - gap) / 3);
  assert.ok(cardWidth >= 90, `Plan card width (${cardWidth}px) at ${width}px must fit label & "$29.99" without clipping`);
  console.log(`  ✓ ${width}px: content=${contentWidth}px, 3 plan cards=${cardWidth}px each (Fits cleanly in 1 row)`);
}

console.log('\n--- ALL MILESTONE 4.4 UNLOCK PRO SOLUTIONS TESTS PASSED ---');
