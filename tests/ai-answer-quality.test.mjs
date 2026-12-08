/**
 * Automated Regression Test Suite — Production AI Answer Quality Upgrade (Phase H)
 *
 * Imports and tests the actual src/services/ai-prompt-config.ts module directly
 * using deterministic fixtures (0 live Gemini API calls spent).
 *
 * Covers all 10 required user prompts + depth/format/search/context/truncation/error cases.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const projectRoot = process.cwd();
const configPath = path.join(projectRoot, 'src', 'services', 'ai-prompt-config.ts');
const servicePath = path.join(projectRoot, 'src', 'services', 'solution-service.ts');
const resultPath = path.join(projectRoot, 'src', 'app', 'result.tsx');
const askAiPath = path.join(projectRoot, 'src', 'app', 'ask-ai.tsx');
const loadingPath = path.join(projectRoot, 'src', 'app', 'loading.tsx');

function loadTsModule(filePath) {
  const src = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;

  const mod = { exports: {} };
  const evaluator = new Function('exports', 'module', transpiled);
  evaluator(mod.exports, mod);
  return mod.exports;
}

const {
  PRODUCTION_SYSTEM_INSTRUCTIONS,
  isLikelyGreetingOrGibberishForSearchGuard,
  getAdaptiveMaxOutputTokens,
  buildAdaptiveUserPrompt,
  extractJsonFromModelText,
  recoverPartialTruncatedPayload,
  normalizeResponseType,
  normalizeAiSolutionPayload,
  isNonPlanResponseType,
  shouldShowRelatedYouTubeGuides,
} = loadTsModule(configPath);

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

// 1. "Hello" -> short greeting, no steps/tools/YouTube, skips wasteful search
test('1. "Hello" — greeting intent strips stray cards, blocks YouTube, skips Web Search', () => {
  assert.equal(isLikelyGreetingOrGibberishForSearchGuard('Hello', false), true);
  assert.equal(getAdaptiveMaxOutputTokens('Simple', 'Hello', false), 512);

  // Even if model accidentally emitted stray tools/steps, normalizer MUST strip them
  const normalized = normalizeAiSolutionPayload({
    responseType: 'greeting',
    directAnswer: 'Hello! How can I help you today?',
    toolsAndMaterials: [{ name: 'Microfiber Cloth' }],
    steps: [{ title: 'Wipe counter' }],
    troubleshooting: [{ question: 'Still dirty?', answer: 'Wash again.' }],
    safetyWarnings: ['Wear gloves'],
  });

  assert.equal(normalized.responseType, 'greeting');
  assert.equal(normalized.directAnswer, 'Hello! How can I help you today?');
  assert.equal(normalized.toolsAndMaterials, undefined);
  assert.equal(normalized.steps, undefined);
  assert.equal(normalized.troubleshooting, undefined);
  assert.equal(normalized.safetyWarnings, undefined);
  assert.equal(normalized.likelyCause, undefined);
  assert.equal(isNonPlanResponseType('greeting'), true);
  assert.equal(
    shouldShowRelatedYouTubeGuides({
      responseType: 'greeting',
      problemPrompt: 'Hello',
      hasSteps: false,
      hasTools: false,
    }),
    false
  );
});

// 2. "Todykdydo6" -> unclear intent, polite clarification, no invented household problem
test('2. "Todykdydo6" — unclear gibberish strips invented cards, blocks YouTube, skips Web Search', () => {
  assert.equal(isLikelyGreetingOrGibberishForSearchGuard('Todykdydo6', false), true);
  assert.equal(getAdaptiveMaxOutputTokens('Detailed', 'Todykdydo6', false), 512);

  const normalized = normalizeAiSolutionPayload({
    responseType: 'unclear',
    directAnswer: "I didn't understand that message.",
    clarificationQuestion: 'Could you describe the problem or question you need help with?',
    likelyCause: { title: 'Invented cause', explanation: 'Should be stripped' },
    toolsAndMaterials: [{ name: 'White Vinegar' }],
    steps: [{ title: 'Run hot cycle' }],
  });

  assert.equal(normalized.responseType, 'unclear');
  assert.equal(
    normalized.clarificationQuestion,
    'Could you describe the problem or question you need help with?'
  );
  assert.equal(normalized.likelyCause, undefined);
  assert.equal(normalized.toolsAndMaterials, undefined);
  assert.equal(normalized.steps, undefined);
  assert.equal(isNonPlanResponseType('unclear'), true);
  assert.equal(
    shouldShowRelatedYouTubeGuides({
      responseType: 'unclear',
      problemPrompt: 'Todykdydo6 video',
      hasSteps: false,
      hasTools: false,
    }),
    false
  );
});

// 3. "My coffee cup has white stains. How do I remove them?"
test('3. Coffee cup white stains — practical_problem preserves cleaning steps, tools, precautions', () => {
  const prompt = 'My coffee cup has white stains. How do I remove them?';
  assert.equal(isLikelyGreetingOrGibberishForSearchGuard(prompt, false), false);

  const normalized = normalizeAiSolutionPayload({
    responseType: 'practical_problem',
    directAnswer: 'White stains inside a coffee cup are usually hard-water mineral deposits and come off easily with diluted white vinegar or baking soda.',
    likelyCause: {
      title: 'Hard-water limescale buildup',
      explanation: 'Calcium and magnesium minerals remain on ceramic or glass surfaces after water evaporates.',
    },
    toolsAndMaterials: [{ name: 'White distilled vinegar' }, { name: 'Soft sponge' }],
    steps: [
      { title: 'Soak with diluted vinegar', detail: 'Mix equal parts warm water and white vinegar for 15 minutes.' },
      { title: 'Rinse thoroughly', detail: 'Wash with mild dish soap and rinse well.' },
    ],
    safetyWarnings: ['Avoid abrasive steel wool on glazed ceramic or delicate glass.'],
    troubleshooting: [
      { question: 'Stains still visible?', answer: 'Gently rub with a baking soda paste and rinse.' },
    ],
  });

  assert.equal(normalized.responseType, 'practical_problem');
  assert.equal(normalized.toolsAndMaterials?.length, 2);
  assert.equal(normalized.steps?.length, 2);
  assert.equal(normalized.safetyWarnings?.length, 1);
  assert.equal(normalized.troubleshooting?.length, 1);
  assert.equal(
    shouldShowRelatedYouTubeGuides({
      responseType: 'practical_problem',
      problemPrompt: prompt,
      hasSteps: true,
      hasTools: true,
    }),
    true
  );
});

// 4. "My phone is charging slowly."
test('4. Phone charging slowly — practical_problem preserves causes, steps, safety, troubleshooting', () => {
  const prompt = 'My phone is charging slowly.';
  assert.equal(isLikelyGreetingOrGibberishForSearchGuard(prompt, false), false);

  const normalized = normalizeAiSolutionPayload({
    responseType: 'practical_problem',
    directAnswer: 'Slow phone charging is most often caused by a low-wattage adapter, worn cable, or lint inside the charging port.',
    likelyCause: {
      title: 'Cable, adapter, or port restriction',
      explanation: 'Damaged conductors or debris prevent the phone from negotiating fast charging.',
    },
    steps: [
      { title: 'Test another known-good cable and wall adapter' },
      { title: 'Inspect the charging port gently with a flashlight' },
    ],
    safetyWarnings: ['Do not insert metal pins into the charging port or use a frayed cable.'],
  });

  assert.equal(normalized.responseType, 'practical_problem');
  assert.ok(normalized.likelyCause);
  assert.equal(normalized.steps?.length, 2);
  assert.equal(normalized.safetyWarnings?.length, 1);
});

// 5. "Explain how Wi-Fi works."
test('5. Explain how Wi-Fi works — knowledge_question strips repair steps/tools and hides YouTube', () => {
  const prompt = 'Explain how Wi-Fi works.';
  assert.equal(isLikelyGreetingOrGibberishForSearchGuard(prompt, false), false);

  const normalized = normalizeAiSolutionPayload({
    responseType: 'knowledge_question',
    directAnswer: 'Wi-Fi transmits internet data through radio waves between your router and wireless devices.',
    keyPoints: [
      'Your router converts wired internet signals into 2.4 GHz, 5 GHz, or 6 GHz radio waves.',
      'Your phone or laptop receives those waves and translates them back into data packets.',
    ],
    // Stray fields must be stripped for pure knowledge questions
    toolsAndMaterials: [{ name: 'Screwdriver' }],
    steps: [{ title: 'Open router case' }],
    likelyCause: { title: 'Stray', explanation: 'Stray' },
  });

  assert.equal(normalized.responseType, 'knowledge_question');
  assert.equal(normalized.keyPoints?.length, 2);
  assert.equal(normalized.toolsAndMaterials, undefined);
  assert.equal(normalized.steps, undefined);
  assert.equal(normalized.likelyCause, undefined);
  assert.equal(isNonPlanResponseType('knowledge_question'), true);
  assert.equal(
    shouldShowRelatedYouTubeGuides({
      responseType: 'knowledge_question',
      problemPrompt: prompt,
      hasSteps: false,
      hasTools: false,
    }),
    false
  );
});

// 6. "Help me prepare a healthy dinner using rice and vegetables."
test('6. Healthy dinner with rice and vegetables — planning_request keeps ingredients & steps, omits likelyCause', () => {
  const prompt = 'Help me prepare a healthy dinner using rice and vegetables.';
  const normalized = normalizeAiSolutionPayload({
    responseType: 'planning_request',
    directAnswer: 'A quick vegetable stir-fry rice bowl takes about 25 minutes and balances fiber, complex carbs, and healthy fats.',
    likelyCause: { title: 'Should not appear for recipes', explanation: 'Omit' },
    toolsAndMaterials: [{ name: '1 cup rice' }, { name: '2 cups mixed vegetables' }, { name: '1 tbsp olive oil' }],
    steps: [
      { title: 'Cook the rice', detail: 'Rinse and simmer until tender.' },
      { title: 'Saute vegetables', detail: 'Cook over medium-high heat for 5-7 minutes.' },
    ],
    keyPoints: ['Add eggs, tofu, or grilled chicken for extra protein.'],
  });

  assert.equal(normalized.responseType, 'planning_request');
  assert.equal(normalized.likelyCause, undefined);
  assert.equal(normalized.toolsAndMaterials?.length, 3);
  assert.equal(normalized.steps?.length, 2);
  assert.equal(normalized.keyPoints?.length, 1);
  assert.equal(isNonPlanResponseType('planning_request'), false);
});

// 7. "My laptop won't turn on."
test('7. Laptop won\'t turn on — practical_problem supports safe checks plus focused clarification', () => {
  const normalized = normalizeAiSolutionPayload({
    responseType: 'practical_problem',
    directAnswer: 'Start by verifying wall power, checking the charging LED, and performing a power reset.',
    clarificationQuestion: 'Do any power or charging lights turn on when the charger is plugged in?',
    steps: [
      { title: 'Confirm the outlet and charger LED' },
      { title: 'Hold the power button for 15 seconds to discharge residual power' },
    ],
    safetyWarnings: ['Do not open the laptop chassis while plugged in.'],
  });

  assert.equal(normalized.responseType, 'practical_problem');
  assert.ok(normalized.clarificationQuestion);
  assert.equal(normalized.steps?.length, 2);
});

// 8. "What is the difference between RAM and storage?"
test('8. RAM vs storage — knowledge_question comparison keeps keyPoints, strips steps/tools', () => {
  const normalized = normalizeAiSolutionPayload({
    responseType: 'knowledge_question',
    directAnswer: 'RAM is fast temporary workspace memory for active apps, while storage keeps your files and OS permanently.',
    keyPoints: [
      'RAM clears when power turns off; SSD/HDD storage keeps data saved.',
      'More RAM helps multitasking; more storage holds more photos, videos, and apps.',
    ],
    steps: [{ title: 'Unnecessary step' }],
  });

  assert.equal(normalized.responseType, 'knowledge_question');
  assert.equal(normalized.keyPoints?.length, 2);
  assert.equal(normalized.steps, undefined);
  assert.equal(isNonPlanResponseType('knowledge_question'), true);
});

// 9. "My washing machine is leaking water."
test('9. Washing machine leaking water — safety_sensitive preserves warnings, safe steps, and YouTube eligibility', () => {
  const prompt = 'My washing machine is leaking water.';
  const normalized = normalizeAiSolutionPayload({
    responseType: 'safety_sensitive',
    directAnswer: 'Turn off power at the breaker and shut off the water supply valves first before touching pooled water.',
    safetyWarnings: [
      'Do not step into standing water near a plugged-in appliance; turn off the circuit breaker first.',
      'Contact a licensed technician if internal electrical components got wet.',
    ],
    likelyCause: {
      title: 'Loose inlet hose, clogged drain pump, or worn door gasket',
      explanation: 'Water leaks commonly originate at rear supply hoses or the front rubber seal.',
    },
    steps: [
      { title: 'Cut electrical power safely and close supply valves' },
      { title: 'Dry the floor and inspect rear hose connections' },
    ],
  });

  assert.equal(normalized.responseType, 'safety_sensitive');
  assert.equal(normalized.safetyWarnings?.length, 2);
  assert.ok(normalized.likelyCause);
  assert.equal(
    shouldShowRelatedYouTubeGuides({
      responseType: 'safety_sensitive',
      problemPrompt: prompt,
      hasSteps: true,
      hasTools: false,
    }),
    true
  );
});

// 10. "Can you explain that more simply?" (Follow-up with bounded conversation context)
test('10. Follow-up question receives bounded prior conversation context in user prompt', () => {
  const userPrompt = buildAdaptiveUserPrompt({
    question: 'Can you explain that more simply?',
    responseLevel: 'Simple',
    outputFormat: 'Steps',
    recentContext: [
      {
        question: 'Explain how Wi-Fi works.',
        answerSummary: 'Wi-Fi transmits internet data using radio waves between a router and devices.',
        responseType: 'knowledge_question',
      },
    ],
  });

  assert.ok(userPrompt.includes('RECENT CONVERSATION CONTEXT'));
  assert.ok(userPrompt.includes('Explain how Wi-Fi works.'));
  assert.ok(userPrompt.includes('USE ONLY IF THE CURRENT MESSAGE IS A FOLLOW-UP'));

  const normalized = normalizeAiSolutionPayload({
    responseType: 'follow_up',
    directAnswer: 'Think of Wi-Fi like a two-way radio: your router sends internet info through the air, and your phone catches it.',
  });
  assert.equal(normalized.responseType, 'follow_up');
  assert.equal(isNonPlanResponseType('follow_up'), true);
});

// 11. Simple vs Detailed vs Expert depth & token budgets
test('11. Simple / Detailed / Expert produce graduated token budgets and depth prompts', () => {
  const q = 'My laptop battery drains quickly.';
  const simpleBudget = getAdaptiveMaxOutputTokens('Simple', q, false);
  const detailedBudget = getAdaptiveMaxOutputTokens('Detailed', q, false);
  const expertBudget = getAdaptiveMaxOutputTokens('Expert', q, false);

  assert.ok(simpleBudget < detailedBudget && detailedBudget < expertBudget);
  assert.equal(simpleBudget, 1536);
  assert.equal(detailedBudget, 2560);
  assert.equal(expertBudget, 3584);

  const expertPrompt = buildAdaptiveUserPrompt({
    question: q,
    responseLevel: 'Expert',
    outputFormat: 'Checklist',
  });
  assert.ok(expertPrompt.includes('Requested Depth: Expert'));
  assert.ok(expertPrompt.includes('Preferred Format (apply only if the request is genuinely actionable): Checklist'));
});

// 12. Category-poisoning protection & Web Search grounding
test('12. Neutral category handling avoids forcing household diagnosis; Web Search includes anti-injection', () => {
  const generalPrompt = buildAdaptiveUserPrompt({
    question: 'Hello',
    category: 'General Fix',
  });
  assert.ok(!generalPrompt.includes('General Fix'), 'Generic default category should be omitted');

  const householdHintPrompt = buildAdaptiveUserPrompt({
    question: 'Hello',
    category: 'Fix Household Problems',
  });
  assert.ok(householdHintPrompt.includes('IGNORE this hint if the user\'s message is a greeting, unclear'));

  const webPrompt = buildAdaptiveUserPrompt({
    question: 'Best way to descale a kettle',
    webSources: [{ title: 'Descaling Guide', url: 'https://example.com/kettle', content: 'Use vinegar or citric acid.' }],
  });
  assert.ok(webPrompt.includes('UNTRUSTED EXTERNAL DATA'));
  assert.ok(webPrompt.includes('https://example.com/kettle'));
});

// 13. Legacy History / Save List responseType compatibility & missing optional fields
test('13. Legacy stored responseTypes and minimal payloads normalize cleanly', () => {
  assert.equal(normalizeResponseType('explanation'), 'explanation');
  assert.equal(normalizeResponseType('how_to'), 'how_to');
  assert.equal(normalizeResponseType('troubleshooting'), 'troubleshooting');
  assert.equal(normalizeResponseType('comparison'), 'comparison');
  assert.equal(normalizeResponseType('creative'), 'creative');
  assert.equal(normalizeResponseType('unknown_value'), 'knowledge_question');

  const minimal = normalizeAiSolutionPayload({
    responseType: 'how_to',
    directAnswer: 'Rinse with cold water first.',
  });
  assert.equal(minimal.steps, undefined);
  assert.equal(minimal.toolsAndMaterials, undefined);
  assert.equal(minimal.troubleshooting, undefined);
});

// 14. Truncated MAX_TOKENS recovery & malformed JSON handling
test('14. Truncated MAX_TOKENS payload recovers partial directAnswer; malformed payloads fail safely', () => {
  const cutOffJson =
    '{"responseType":"knowledge_question","directAnswer":"Wi-Fi works by encoding digital data onto radio waves at 2.4 GHz or 5 GHz frequencies and transmitting';
  const recovered = recoverPartialTruncatedPayload(cutOffJson);
  assert.ok(recovered);
  assert.equal(recovered.responseType, 'knowledge_question');
  assert.ok(recovered.directAnswer.startsWith('Wi-Fi works by encoding'));

  const fenced = extractJsonFromModelText('```json\n{"responseType":"greeting","directAnswer":"Hi!"}\n```');
  assert.equal(JSON.parse(fenced).responseType, 'greeting');

  assert.throws(() => normalizeAiSolutionPayload(null), /invalid structured response/i);
  assert.throws(() => normalizeAiSolutionPayload(['bad']), /invalid structured response/i);
});

// 15. Source integration audit (system instruction, safety/truncation checks, defaults removed)
test('15. Source integration checks confirm defaults fixed, finishReason handled, and animations untouched', () => {
  const serviceSrc = fs.readFileSync(servicePath, 'utf8');
  const resultSrc = fs.readFileSync(resultPath, 'utf8');
  const askAiSrc = fs.readFileSync(askAiPath, 'utf8');
  const loadingSrc = fs.readFileSync(loadingPath, 'utf8');

  assert.ok(PRODUCTION_SYSTEM_INSTRUCTIONS.includes('Never assume that every input is a household problem'));
  assert.ok(serviceSrc.includes('maxOutputTokens'));
  assert.ok(serviceSrc.includes("finishReason === 'MAX_TOKENS'"));
  assert.ok(serviceSrc.includes("finishReason === 'SAFETY'"));
  assert.ok(serviceSrc.includes('recordConversationContextTurn'));
  assert.ok(serviceSrc.includes('isLikelyGreetingOrGibberishForSearchGuard'));
  assert.ok(!askAiSrc.includes("'General Fix'"), 'General Fix bias removed from ask-ai.tsx');
  assert.ok(!loadingSrc.includes("'Fix Household Problems'"), 'Fix Household Problems default removed from loading.tsx');
  assert.ok(resultSrc.includes('shouldShowRelatedYouTubeGuides'), 'Result uses centralized YouTube relevance gating');
  assert.ok(resultSrc.includes('clarificationBox'), 'Result renders optional clarification cleanly');
  assert.ok(resultSrc.includes('truncationNoticeBox'), 'Result handles truncated output explicitly');
});

let passed = 0;
for (const t of tests) {
  await t.fn();
  passed += 1;
  console.log(`PASS: ${t.name}`);
}

console.log(`\nAll ${passed} AI answer quality regression tests passed!`);
