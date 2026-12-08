/**
 * Solution Service Interface & Firebase AI Integration
 *
 * Provides real, adaptive AI problem-solving and informational responses
 * using Firebase AI Logic with the Gemini Developer API and App Check attestation.
 */

import * as FileSystem from 'expo-file-system/legacy';
import { getAI, getGenerativeModel, GoogleAIBackend, Schema } from 'firebase/ai';
import { Platform } from 'react-native';
import {
  buildAdaptiveUserPrompt,
  extractJsonFromModelText,
  getAdaptiveMaxOutputTokens,
  isLikelyGreetingOrGibberishForSearchGuard,
  normalizeAiSolutionPayload,
  PRODUCTION_SYSTEM_INSTRUCTIONS,
  recoverPartialTruncatedPayload,
  type ConversationContextTurn,
  type OutputFormat,
  type ResponseLevel,
  type ResponseType,
} from './ai-prompt-config';
import { initializeFirebaseAppCheck } from './app-check';
import { getCurrentUserId } from './auth';
import { app } from './firebase';
import { performInternetSearch, WebSourceItem } from './internet-search-service';
import {
  getRecentConversationContext,
  recordConversationContextTurn,
  setLatestImageUri,
} from './solution-store';

export type { ConversationContextTurn, OutputFormat, ResponseLevel, ResponseType };

export interface SolutionRequest {
  question: string;
  responseLevel: ResponseLevel;
  category?: string;
  outputFormat?: OutputFormat;
  attachedImage?: string;
  useInternet?: boolean;
  recentContext?: ConversationContextTurn[];
}

export interface StepItem {
  id: string;
  title: string;
  detail?: string;
  completed: boolean;
  expanded: boolean;
}

export interface ToolItem {
  name: string;
  icon?: string;
}

export interface TroubleshootingItem {
  question: string;
  answer: string;
}

export interface SolutionResponse {
  requestId: string;
  originalQuestion: string;
  responseLevel: ResponseLevel;
  category?: string;
  outputFormat?: OutputFormat;
  responseType: ResponseType;
  directAnswer: string;
  clarificationQuestion?: string;
  solutionSummary?: string;
  likelyCause?: {
    title: string;
    explanation: string;
  };
  toolsAndMaterials?: ToolItem[];
  steps?: StepItem[];
  keyPoints?: string[];
  safetyWarnings?: string[];
  troubleshooting?: TroubleshootingItem[];
  webSources?: WebSourceItem[];
  isInternetSearch?: boolean;
  hasAttachedImage?: boolean;
  attachedImageUri?: string;
  isTruncated?: boolean;
  finishReason?: string;
  isDemo: boolean;
  createdAt: string;
}

export interface SolutionService {
  isConfigured(): boolean;
  requestSolution(request: SolutionRequest): Promise<SolutionResponse>;
}

export const isAiServiceConfigured = true;

export class ServiceNotConfiguredError extends Error {
  constructor(message = 'AI service not configured yet') {
    super(message);
    this.name = 'ServiceNotConfiguredError';
  }
}

/**
 * Adaptive JSON schema for intent-aware model-constrained output decoding.
 * Only responseType and directAnswer are required; all other sections are optional
 * and omitted whenever irrelevant (e.g., greetings, unclear inputs, knowledge questions).
 */
const adaptiveSolutionSchema = Schema.object({
  properties: {
    responseType: Schema.string({
      description:
        'Single best intent category: "greeting", "unclear", "practical_problem", "knowledge_question", "planning_request", "follow_up", or "safety_sensitive".',
    }),
    directAnswer: Schema.string({
      description:
        'Immediate, natural, relevant answer addressing the user message directly.',
    }),
    clarificationQuestion: Schema.string({
      description:
        'Optional single focused clarifying question when input is unclear, ambiguous, or missing critical details.',
    }),
    solutionSummary: Schema.string({
      description: 'Optional brief summary or context overview.',
    }),
    likelyCause: Schema.object({
      properties: {
        title: Schema.string({ description: 'Short descriptive headline of the likely root cause (practical_problem or safety_sensitive only).' }),
        explanation: Schema.string({ description: 'Clear explanation of why this issue occurs (practical_problem or safety_sensitive only).' }),
      },
      optionalProperties: ['title', 'explanation'],
    }),
    toolsAndMaterials: Schema.array({
      items: Schema.object({
        properties: {
          name: Schema.string({ description: 'Actual tool, ingredient, or material needed (omit if none needed).' }),
        },
      }),
    }),
    steps: Schema.array({
      items: Schema.object({
        properties: {
          title: Schema.string({ description: 'Actionable step title.' }),
          detail: Schema.string({ description: 'Specific instructions on how to perform this step.' }),
        },
        optionalProperties: ['detail'],
      }),
    }),
    keyPoints: Schema.array({
      items: Schema.string({ description: 'Key takeaway, comparison point, or tip when helpful.' }),
    }),
    safetyWarnings: Schema.array({
      items: Schema.string({ description: 'Genuine safety precaution or professional referral warning (only when real risks exist).' }),
    }),
    troubleshooting: Schema.array({
      items: Schema.object({
        properties: {
          question: Schema.string({ description: 'Common follow-up problem symptom.' }),
          answer: Schema.string({ description: 'Practical remedy or next check to perform.' }),
        },
      }),
    }),
  },
  optionalProperties: [
    'clarificationQuestion',
    'solutionSummary',
    'likelyCause',
    'toolsAndMaterials',
    'steps',
    'keyPoints',
    'safetyWarnings',
    'troubleshooting',
  ],
});

/**
 * Detects the MIME type of an image from its URI or file extension.
 * Defaults to 'image/jpeg' if unrecognized.
 */
export function detectImageMimeType(uri: string): string {
  const cleanUri = uri.toLowerCase();
  if (cleanUri.startsWith('data:image/')) {
    const match = cleanUri.match(/^data:(image\/[a-zA-Z0-9.+_-]+);base64,/);
    if (match && match[1]) {
      return match[1];
    }
  }
  if (cleanUri.endsWith('.png')) return 'image/png';
  if (cleanUri.endsWith('.webp')) return 'image/webp';
  if (cleanUri.endsWith('.heic') || cleanUri.endsWith('.heif')) return 'image/heic';
  if (cleanUri.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

/**
 * Converts a local image URI (Android file://, content://, iOS file://, Web blob:, or data URL)
 * into a Gemini-compatible InlineDataPart.
 *
 * Enforces:
 * - Full base64 encoding without data: header prefix.
 * - Accurate MIME type.
 * - Validation: throws error if file cannot be read, is empty, or exceeds size limits.
 * - Privacy: never logs base64 strings or private file paths.
 */
export async function processImageForGemini(imageUri: string): Promise<{
  type: 'inlineData';
  inlineData: {
    mimeType: string;
    data: string;
  };
}> {
  if (!imageUri || typeof imageUri !== 'string' || imageUri.trim().length === 0) {
    throw new Error('Image attachment path is invalid or empty.');
  }

  const trimmedUri = imageUri.trim();
  let mimeType = detectImageMimeType(trimmedUri);
  let base64Data = '';

  // Case 1: Already a data: URL
  if (trimmedUri.startsWith('data:')) {
    const commaIdx = trimmedUri.indexOf(',');
    if (commaIdx !== -1) {
      base64Data = trimmedUri.slice(commaIdx + 1);
    } else {
      throw new Error('Invalid data URI format for attached image.');
    }
  } else {
    // Case 2: Native file URI or content URI
    let readSuccess = false;
    if (Platform.OS !== 'web') {
      try {
        base64Data = await FileSystem.readAsStringAsync(trimmedUri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        readSuccess = Boolean(base64Data && base64Data.length > 0);
      } catch (fsErr: any) {
        // Try decoding URI in case of URL-encoded file paths
        try {
          const decodedUri = decodeURI(trimmedUri);
          base64Data = await FileSystem.readAsStringAsync(decodedUri, {
            encoding: FileSystem.EncodingType.Base64,
          });
          readSuccess = Boolean(base64Data && base64Data.length > 0);
        } catch {
          // Will fall through to fetch() fallback
        }
      }
    }

    // Case 3: Web environment, blob: URI, or fetch fallback
    if (!readSuccess) {
      try {
        const response = await fetch(trimmedUri);
        if (!response.ok && response.status !== 0 && response.status !== 200) {
          throw new Error(`Failed to fetch image data (HTTP ${response.status})`);
        }
        const blob = await response.blob();
        if (blob.type && blob.type.startsWith('image/')) {
          mimeType = blob.type;
        }

        base64Data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = reader.result as string;
            if (!result) {
              reject(new Error('FileReader returned empty result.'));
              return;
            }
            const commaIdx = result.indexOf(',');
            resolve(commaIdx !== -1 ? result.slice(commaIdx + 1) : result);
          };
          reader.onerror = () => reject(new Error('FileReader error reading image blob.'));
          reader.readAsDataURL(blob);
        });
      } catch (fetchErr: any) {
        console.error('[SolutionService] Failed to read attached image file');
        throw new Error(
          'Could not read the attached photo. Please check your photo permissions, select a different image, or remove the photo.'
        );
      }
    }
  }

  // Validate base64 output
  if (!base64Data || base64Data.trim().length === 0) {
    throw new Error('The attached image is empty or could not be decoded.');
  }

  // Check approximate size (Gemini Developer API inlineData limit is ~20MB)
  const estimatedSizeBytes = Math.round((base64Data.length * 3) / 4);
  if (estimatedSizeBytes > 19 * 1024 * 1024) {
    throw new Error('The attached image is too large (exceeds 19MB). Please choose a smaller or compressed photo.');
  }

  // Privacy-safe logging (NEVER log base64 data, prompt content, or full file path)
  console.log(
    `[SolutionService] Attached image prepared for multimodal AI. MIME: ${mimeType}, Size: ~${Math.round(estimatedSizeBytes / 1024)}KB`
  );

  return {
    type: 'inlineData',
    inlineData: {
      mimeType,
      data: base64Data,
    },
  };
}

/**
 * Request real, adaptive AI solution using Firebase AI Logic and the Gemini Developer API.
 * Single request with ~30s timeout, adaptive output-token budgeting, finishReason/truncation
 * handling, bounded user-scoped conversation context, and graceful error mapping.
 */
export async function requestSolution(
  request: SolutionRequest
): Promise<SolutionResponse> {
  const question = request.question?.trim();
  if (!question) {
    throw new Error('Problem description cannot be empty.');
  }

  const hasImageInput = Boolean(request.attachedImage);
  const skipSearchForTrivialInput = isLikelyGreetingOrGibberishForSearchGuard(
    question,
    hasImageInput
  );

  // 1. If Internet Search is enabled (and input is not an obvious greeting/gibberish),
  // retrieve live web search results first via existing authorized Cloudflare/Tavily gateway.
  let webSourcesData: WebSourceItem[] | undefined;
  const shouldRunWebSearch = Boolean(request.useInternet) && !skipSearchForTrivialInput;
  if (shouldRunWebSearch) {
    try {
      const searchResult = await performInternetSearch(question);
      if (!searchResult.results || searchResult.results.length === 0) {
        throw new Error('No relevant live search results could be found.');
      }
      webSourcesData = searchResult.results;
    } catch (searchErr: any) {
      console.warn('[SolutionService] Live web search failed:', searchErr?.message);
      // Requirement 8: Explain that current information could not be retrieved
      throw new Error(
        `Live web search could not be completed: ${searchErr?.message || 'Service unreachable'}. Current information could not be retrieved. Please try again or disable Web Search.`
      );
    }
  }

  // 2. Process attached image for multimodal analysis (if provided)
  // Requirement 9 & 10: If an image is selected, process it strictly. Do not silently fall back to text-only.
  let imagePart:
    | {
      type: 'inlineData';
      inlineData: {
        mimeType: string;
        data: string;
      };
    }
    | undefined;

  if (request.attachedImage) {
    // This will throw if the image cannot be read, decoded, or exceeds size limits
    imagePart = await processImageForGemini(request.attachedImage);
    // Keep pristine file URI in store for high-performance native image decoding
    setLatestImageUri(request.attachedImage);
  }

  // 3. Construct neutral, intent-aware user prompt with bounded user-scoped prior context
  const hasImage = Boolean(imagePart);
  const activeUid = getCurrentUserId();
  const recentContext =
    request.recentContext !== undefined
      ? request.recentContext
      : getRecentConversationContext(activeUid);

  const userPrompt = buildAdaptiveUserPrompt({
    question,
    category: request.category,
    responseLevel: request.responseLevel || 'Simple',
    outputFormat: request.outputFormat || 'Steps',
    hasAttachedImage: hasImage,
    recentContext,
    webSources: webSourcesData,
  });

  // Multimodal prompt payload: image inlineData part (if present) followed by text part
  const promptContent: any = imagePart
    ? [imagePart, { type: 'text' as const, text: userPrompt }]
    : userPrompt;

  const maxOutputTokens = getAdaptiveMaxOutputTokens(
    request.responseLevel || 'Simple',
    question,
    hasImage
  );

  const sharedGenerationConfig = {
    responseMimeType: 'application/json',
    responseSchema: adaptiveSolutionSchema,
    temperature: 0.3,
    maxOutputTokens,
  };

  // 30-second timeout promise
  let timeoutTimer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutTimer = setTimeout(() => {
      reject(new Error('AI request timed out. Please check your internet connection and try again.'));
    }, 30000);
  });

  const apiPromise = (async () => {
    // Ensure App Check is initialized before calling Firebase AI
    await initializeFirebaseAppCheck();
    const ai = getAI(app, { backend: new GoogleAIBackend() });

    // Primary model: gemini-3.5-flash-lite (preserved; no automatic upgrade to a more expensive model)
    let model = getGenerativeModel(ai, {
      model: 'gemini-3.5-flash-lite',
      generationConfig: sharedGenerationConfig,
      systemInstruction: PRODUCTION_SYSTEM_INSTRUCTIONS,
    });

    try {
      return await model.generateContent(promptContent);
    } catch (primaryErr: any) {
      const msg = primaryErr?.message || '';
      // If primary model returns 404 / discontinued, try fallback to gemini-3.8-flash once
      if (msg.includes('404') || msg.includes('not found') || msg.includes('retired') || msg.includes('no longer available')) {
        console.warn('[SolutionService] Primary model unavailable, trying gemini-3.8-flash...');
        model = getGenerativeModel(ai, {
          model: 'gemini-3.8-flash',
          generationConfig: sharedGenerationConfig,
          systemInstruction: PRODUCTION_SYSTEM_INSTRUCTIONS,
        });
        return await model.generateContent(promptContent);
      }
      throw primaryErr;
    }
  })();

  try {
    const generateResult = await Promise.race([apiPromise, timeoutPromise]);
    if (timeoutTimer) clearTimeout(timeoutTimer);

    const responseObj: any = generateResult.response;
    const primaryCandidate = responseObj?.candidates?.[0];
    const finishReason: string | undefined = primaryCandidate?.finishReason;
    const promptBlockReason: string | undefined = responseObj?.promptFeedback?.blockReason;

    // Explicit safety / policy block handling
    if (
      promptBlockReason ||
      finishReason === 'SAFETY' ||
      finishReason === 'PROHIBITED_CONTENT' ||
      finishReason === 'BLOCKLIST' ||
      finishReason === 'SPII'
    ) {
      throw new Error(
        'This request could not be answered because it triggered a safety filter. Please rephrase your question safely or consult a qualified professional.'
      );
    }

    let rawText = '';
    try {
      rawText = String(responseObj?.text?.() || '').trim();
    } catch {
      rawText = '';
    }

    if (!rawText) {
      throw new Error('The AI returned an empty response. Please try again.');
    }

    const isMaxTokens = finishReason === 'MAX_TOKENS';
    const jsonString = extractJsonFromModelText(rawText);

    let parsed: any;
    let isTruncated = isMaxTokens;
    try {
      parsed = JSON.parse(jsonString);
    } catch (jsonErr: any) {
      // If output was cut off due to MAX_TOKENS, try clean partial directAnswer recovery
      if (isMaxTokens) {
        const recovered = recoverPartialTruncatedPayload(rawText);
        if (recovered) {
          parsed = recovered;
          isTruncated = true;
        } else {
          throw new Error(
            'The AI response was cut short before finishing. Please try again or switch to Simple depth.'
          );
        }
      } else {
        console.warn('[SolutionService] JSON parse error:', jsonErr?.message);
        throw new Error('AI returned an unreadable response format. Please try again.');
      }
    }

    const normalized = normalizeAiSolutionPayload(parsed);

    // Safe diagnostic logging (no private user content, no tokens)
    console.log('[SolutionService] Normalized response:', {
      responseType: normalized.responseType,
      finishReason: finishReason || 'STOP',
      isTruncated,
      hasClarification: Boolean(normalized.clarificationQuestion),
      hasLikelyCause: Boolean(normalized.likelyCause),
      toolsCount: normalized.toolsAndMaterials?.length ?? 0,
      stepsCount: normalized.steps?.length ?? 0,
      keyPointsCount: normalized.keyPoints?.length ?? 0,
      warningsCount: normalized.safetyWarnings?.length ?? 0,
    });

    const isGreetingOrUnclear =
      normalized.responseType === 'greeting' || normalized.responseType === 'unclear';

    const solutionResponse: SolutionResponse = {
      requestId: `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      originalQuestion: question,
      responseLevel: request.responseLevel || 'Simple',
      category: request.category || 'General',
      outputFormat: request.outputFormat || 'Steps',
      responseType: normalized.responseType,
      directAnswer: normalized.directAnswer,
      clarificationQuestion: normalized.clarificationQuestion,
      solutionSummary: normalized.solutionSummary,
      likelyCause: normalized.likelyCause,
      toolsAndMaterials: normalized.toolsAndMaterials,
      steps: normalized.steps,
      keyPoints: normalized.keyPoints,
      safetyWarnings: normalized.safetyWarnings,
      troubleshooting: normalized.troubleshooting,
      webSources: isGreetingOrUnclear ? undefined : webSourcesData,
      isInternetSearch: !isGreetingOrUnclear && Boolean(shouldRunWebSearch && webSourcesData?.length),
      hasAttachedImage: Boolean(request.attachedImage),
      attachedImageUri: request.attachedImage,
      isTruncated: isTruncated || undefined,
      finishReason,
      isDemo: false,
      createdAt: new Date().toISOString(),
    };

    // Update bounded user-scoped session context for subsequent follow-ups
    recordConversationContextTurn(activeUid, solutionResponse);

    return solutionResponse;
  } catch (error: any) {
    if (timeoutTimer) clearTimeout(timeoutTimer);

    const errorMsg = error?.message || String(error);
    console.warn('[SolutionService] AI Request failed:', errorMsg);

    // If web search failed, preserve its specific failure message directly (Requirement 8)
    if (errorMsg.startsWith('Live web search could not be completed:')) {
      throw error;
    }

    // Friendly error mappings
    if (errorMsg.includes('500') || errorMsg.includes('high demand') || errorMsg.includes('Internal Server Error')) {
      throw new Error('The AI model is temporarily experiencing high demand. Please try again in a few moments.');
    }
    if (errorMsg.includes('429') || errorMsg.includes('quota') || errorMsg.includes('rate limit')) {
      throw new Error('Daily AI request limit reached. Please try again in a few moments.');
    }
    if (errorMsg.includes('401') || errorMsg.includes('App Check') || errorMsg.includes('Unauthorized')) {
      throw new Error('Firebase App Check attestation failed. Please ensure the app is running in a verified environment.');
    }
    if (errorMsg.includes('timed out')) {
      throw new Error('AI request timed out. Please check your internet connection and try again.');
    }
    if (errorMsg.includes('Network') || errorMsg.includes('fetch-error') || errorMsg.includes('Failed to fetch')) {
      throw new Error('Network error reaching Firebase AI. Please check your internet connection.');
    }

    throw new Error(errorMsg.replace(/^AI:\s*/, ''));
  }
}
