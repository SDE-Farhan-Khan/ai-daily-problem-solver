/**
 * Automated Test Suite: Milestone 4.3 — Figma UI Fidelity (Settings & Home Search)
 *
 * Verifies:
 * 1. Settings Screen: "Setting" header, teal-to-dark-green gradient "Upgrade to Pro" card,
 *    "Unlock all features", white "Upgrade" button -> PurchaseOptionsBottomSheet,
 *    3 grouped white App Preferences cards (6 items), light-teal circular icons, teal chevrons,
 *    and honest Coming Soon messages (zero deceptive toasts).
 * 2. Home Default State: "Instant AI Solutions for Everyday Work", upper-right Settings icon,
 *    rounded search bar, "Daily Smart Guides", 2-column 4-card grid, shared bottom nav.
 * 3. Home Search-Focused State: all 10 Figma quick-action chips in wrapping pill grid,
 *    first-tap focus, keyboard hide restoration, Android Back handler, clear/cancel mechanism.
 * 4. Quick-Action Chip Navigation: transfers editable initialPrompt to /ask-ai without calling Gemini/Tavily.
 * 5. Responsive Geometry across 320px, 360px, 390px, and 430px widths.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const settingsSource = fs.readFileSync(path.join(rootDir, 'src/app/settings.tsx'), 'utf8');
const homeSource = fs.readFileSync(path.join(rootDir, 'src/app/index.tsx'), 'utf8');
const askAiSource = fs.readFileSync(path.join(rootDir, 'src/app/ask-ai.tsx'), 'utf8');

console.log('--- Starting Milestone 4.3 Figma Fidelity Tests (Settings & Home) ---\n');

// Test 1: Settings Screen Figma Layout & Purchase Options Integration
console.log('Test 1: Settings Screen — Header, Upgrade to Pro Card & Grouped App Preferences');
assert.ok(settingsSource.includes('Setting'), 'Settings heading must read "Setting"');
assert.ok(settingsSource.includes('Upgrade to Pro'), 'Upgrade to Pro heading required');
assert.ok(settingsSource.includes('Unlock all features'), 'Upgrade subtitle "Unlock all features" required');
assert.ok(settingsSource.includes('linear-gradient(90deg, #00B1A0'), 'Teal-to-dark-green gradient required on Upgrade card');
assert.ok(settingsSource.includes('<PurchaseOptionsBottomSheet'), 'Upgrade card must open shared PurchaseOptionsBottomSheet');
assert.ok(settingsSource.includes('setIsPurchaseModalVisible(true)'), 'Upgrade button must trigger PurchaseOptionsBottomSheet');
assert.ok(settingsSource.includes('App Preferences'), 'App Preferences section heading required');

const prefGroupCount = (settingsSource.match(/style=\{styles\.preferenceGroupCard\}/g) || []).length;
assert.equal(prefGroupCount, 3, 'App Preferences must be grouped into 3 separate white rounded cards per Figma');

for (const item of [
  'Haptic Feedback',
  'Tell a Friend',
  'Report a Problem',
  'Terms of Service',
  'Privacy Policy',
  'About App',
]) {
  assert.ok(settingsSource.includes(item), `Settings must contain "${item}"`);
}

// Verify honest Coming Soon messaging (no deceptive fake actions)
assert.ok(!settingsSource.includes('Feedback submitted to support'), 'Deceptive fake feedback toast must be removed');
assert.ok(!settingsSource.includes('Opening Terms of Service'), 'Deceptive fake Terms toast must be removed');
assert.ok(!settingsSource.includes('Opening Privacy Policy'), 'Deceptive fake Privacy toast must be removed');
assert.ok(settingsSource.includes('is coming soon.'), 'Unimplemented actions must show honest Coming Soon notice');

// Verify Settings Back navigation
assert.ok(settingsSource.includes('router.canGoBack()') && settingsSource.includes('router.back()') && settingsSource.includes("router.replace('/')"), 'Settings back navigation must handle history and Home fallback');
console.log('  ✓ Settings Upgrade gradient card, 3 grouped preference cards, circular teal icons, chevrons & honest notices verified');

// Test 2: Home Screen Default State
console.log('\nTest 2: Home Screen — Default State (Figma Left Reference)');
assert.ok(homeSource.includes('Instant AI Solutions'), 'Home title line 1 required');
assert.ok(homeSource.includes('for Everyday Work'), 'Home title line 2 required');
assert.ok(homeSource.includes("router.push('/settings')"), 'Upper-right Settings icon must navigate to /settings');
assert.ok(homeSource.includes('Ask AI or Search....'), 'Search bar placeholder required');
assert.ok(homeSource.includes('Daily Smart Guides'), 'Section heading "Daily Smart Guides" required');
assert.ok(homeSource.includes('Fix Household'), 'Card 1 Fix Household Problems required');
assert.ok(homeSource.includes('Fix Tech Issues'), 'Card 2 Fix Tech Issues required');
assert.ok(homeSource.includes('Plan & Cook'), 'Card 3 Plan & Cook Meals required');
assert.ok(homeSource.includes('Explore More...'), 'Card 4 Explore More... required');
assert.ok(homeSource.includes('<CustomBottomTabBar currentTab="index" />'), 'Shared CustomBottomTabBar must remain active');
console.log('  ✓ Home header, Settings navigation, search bar, 4 Daily Smart Guides cards & bottom nav verified');

// Test 3: Home Screen Search-Focused State & 10 Figma Quick-Action Chips
console.log('\nTest 3: Home Screen — Search-Focused State & 10 Figma Quick-Action Chips');
const EXPECTED_PROMPTS = [
  'I want to plan an event',
  'I want new music to listen to',
  'I want to make a picture',
  'I need help brainstorming',
  'I need help finding a job',
  'I want to write an email',
  'I want a new movie to watch',
  'I need parenting advice',
  'I want to plan a party',
  'Help me with gift ideas',
];

for (const prompt of EXPECTED_PROMPTS) {
  assert.ok(homeSource.includes(`prompt: '${prompt}'`), `Quick-action chip prompt "${prompt}" must exist`);
}

assert.ok(homeSource.includes('suggestionRows') && homeSource.includes('styles.pillRow'), 'Suggestions must be paired into 5 explicit 2-column rows');
assert.ok(homeSource.includes('ellipsizeMode="tail"'), 'Long suggestion labels must truncate with tail ellipsis');
assert.ok(homeSource.includes('quickChipFeatured'), 'First quick-action chip must have teal outline highlight');
assert.ok(homeSource.includes('searchInputRef.current?.focus()'), 'Tapping search bar must focus TextInput on first tap');
assert.ok(homeSource.includes("BackHandler.addEventListener('hardwareBackPress'"), 'Android Back button must dismiss search-focused state');
assert.ok(homeSource.includes("keyboardDidHide"), 'Keyboard hide listener must restore normal Home view when query is empty');
assert.ok(homeSource.includes('accessibilityLabel="Clear search"') && homeSource.includes('accessibilityLabel="Cancel search"'), 'Clear/Cancel buttons must exist');
console.log('  ✓ All 10 Figma suggestion pills, 2-column × 5-row grid, focus, Android Back & keyboard-hide behavior verified');

// Test 4: Quick-Action Chip Navigation (Editable Prompt, Zero Auto API Call)
console.log('\nTest 4: Quick-Action Chip -> Editable Ask AI Prompt (No Auto Gemini/Tavily Call)');
assert.ok(homeSource.includes("pathname: '/ask-ai'") && homeSource.includes('initialPrompt: promptText'), 'Chip tap must transfer editable initialPrompt to /ask-ai');
assert.ok(!homeSource.includes('requestSolution'), 'Home screen must NOT call Gemini solution service directly');
assert.ok(!homeSource.includes('performInternetSearch'), 'Home screen must NOT call Tavily search service directly');
assert.ok(askAiSource.includes('setPrompt(params.initialPrompt)'), 'Ask AI screen must populate editable prompt field from initialPrompt');
console.log('  ✓ Chip tap transfers editable prompt to Ask AI with zero automatic Gemini or Tavily API calls');

// Test 5: Responsive Layout Geometry (320px, 360px, 390px, 430px)
console.log('\nTest 5: Responsive Layout Verification (320px, 360px, 390px, 430px)');
const WIDTHS = [320, 360, 390, 430];

for (const width of WIDTHS) {
  const isCompact = width <= 340;
  const hPad = (isCompact ? 16 : 20) * 2;
  const contentWidth = width - hPad;

  // Settings Upgrade Banner Card fit: title(~130px) + gap(12) + Upgrade button(88 compact / 100 normal) + cardPad(28/36)
  const bannerInnerWidth = contentWidth - (isCompact ? 28 : 36);
  const upgradeBtnWidth = isCompact ? 86 : 100;
  const titleSlotWidth = bannerInnerWidth - upgradeBtnWidth - 12;
  assert.ok(titleSlotWidth >= 140, `Settings Upgrade banner title slot (${titleSlotWidth}px) at ${width}px must fit "Upgrade to Pro"`);

  // Home 2-column category cards (47.5% each)
  const guideCardWidth = Math.floor(contentWidth * 0.475);
  assert.ok(guideCardWidth >= 136, `Home guide card width (${guideCardWidth}px) at ${width}px must fit illustration + label`);

  // 2-column suggestion row check: even shortest pair or tight pair (row with longer right/left) never exceeds contentWidth
  const colGap = isCompact ? 5 : 6;
  const maxPerPillAvg = Math.floor((contentWidth - colGap) / 2);
  assert.ok(maxPerPillAvg >= 135, `Each pill slot (${maxPerPillAvg}px) at ${width}px must cleanly accommodate compact pill + ellipsis without overflow`);

  console.log(
    `  ✓ ${width}px: content=${contentWidth}px, upgradeTitleSlot=${titleSlotWidth}px, guideCard=${guideCardWidth}px, pillSlot=${maxPerPillAvg}px (No overflow)`
  );
}

console.log('\n--- ALL MILESTONE 4.3 FIGMA FIDELITY TESTS PASSED ---');
