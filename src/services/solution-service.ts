/**
 * Solution Service Interface & Firebase AI Integration
 *
 * Provides real AI problem-solving solutions using Firebase AI Logic
 * with the Gemini Developer API and App Check attestation.
 */

import { app } from './firebase';
import { initializeFirebaseAppCheck } from './app-check';
import { getAI, getGenerativeModel, GoogleAIBackend, Schema } from 'firebase/ai';

export type ResponseLevel = 'Simple' | 'Detailed' | 'Expert';
export type OutputFormat = 'Steps' | 'Checklist' | 'Other';

export interface SolutionRequest {
  question: string;
  responseLevel: ResponseLevel;
  category?: string;
  outputFormat?: OutputFormat;
  attachedImage?: string;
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
  solutionSummary: string;
  likelyCause: {
    title: string;
    explanation: string;
  };
  toolsAndMaterials: ToolItem[];
  steps: StepItem[];
  safetyWarnings: string[];
  troubleshooting: TroubleshootingItem[];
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
 * Strict JSON schema for model-constrained output decoding.
 * Guarantees Gemini outputs JSON matching this exact structure.
 */
const solutionSchema = Schema.object({
  properties: {
    solutionSummary: Schema.string({
      description: '1-2 sentence high-level overview of the diagnostic and solution plan.',
    }),
    likelyCause: Schema.object({
      properties: {
        title: Schema.string({ description: 'Short descriptive headline of the likely root cause.' }),
        explanation: Schema.string({ description: 'Clear explanation of why this issue happens.' }),
      },
    }),
    toolsAndMaterials: Schema.array({
      items: Schema.object({
        properties: {
          name: Schema.string({ description: 'Name of the tool, household item, or material needed.' }),
        },
      }),
    }),
    steps: Schema.array({
      items: Schema.object({
        properties: {
          title: Schema.string({ description: 'Actionable step title.' }),
          detail: Schema.string({ description: 'Detailed instruction on how to execute this step safely.' }),
        },
      }),
    }),
    safetyWarnings: Schema.array({
      items: Schema.string({ description: 'Important safety warning or thing to avoid.' }),
    }),
    troubleshooting: Schema.array({
      items: Schema.object({
        properties: {
          question: Schema.string({ description: 'Troubleshooting question or failure symptom.' }),
          answer: Schema.string({ description: 'Remedy or next check to perform if step fails.' }),
        },
      }),
    }),
  },
});

const SYSTEM_INSTRUCTIONS = `You are an expert AI Daily Problem Solver assistant.
Your job is to analyze the user's everyday problem and generate a step-by-step diagnostic and troubleshooting action plan.

Response Level Instructions:
- Simple: Direct, plain everyday language, short clear sentences, minimal technical jargon.
- Detailed: Comprehensive guidance, thorough background explanation, clear technical steps.
- Expert: Advanced diagnostic order, root-cause depth, professional trade-level checks.

Response Format Instructions:
- Steps: Sequential, step-by-step numbered action instructions.
- Checklist: Quick actionable checklist items.
- Other: Structured guidance tailored directly to the problem.

Return only valid JSON adhering to the specified schema.`;

/**
 * Robust JSON extraction helper that handles raw JSON, markdown-fenced JSON,
 * or responses containing preamble/postamble conversational text.
 */
function extractJson(text: string): string {
  const trimmed = text.trim();
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    return trimmed;
  }

  // Look for markdown code fence ```json ... ```
  const codeBlockMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (codeBlockMatch && codeBlockMatch[1]) {
    const insideBlock = codeBlockMatch[1].trim();
    if ((insideBlock.startsWith('{') && insideBlock.endsWith('}')) || (insideBlock.startsWith('[') && insideBlock.endsWith(']'))) {
      return insideBlock;
    }
  }

  // Find outermost JSON object braces
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.substring(firstBrace, lastBrace + 1);
  }

  return trimmed;
}

/**
 * Request real AI solution using Firebase AI Logic and the Gemini Developer API.
 * Includes ~30s timeout, responseSchema constraint, and graceful error mapping.
 */
export async function requestSolution(
  request: SolutionRequest
): Promise<SolutionResponse> {
  const question = request.question?.trim();
  if (!question) {
    throw new Error('Problem description cannot be empty.');
  }

  // Construct structured user prompt
  const userPrompt = `User Problem: ${question}
Category: ${request.category || 'General Repair & Fix'}
Response Level: ${request.responseLevel || 'Simple'}
Output Format: ${request.outputFormat || 'Steps'}

Please diagnose this issue and generate the structured solution plan JSON now.`;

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

    // Primary model: gemini-3.5-flash-lite
    let model = getGenerativeModel(ai, {
      model: 'gemini-3.5-flash-lite',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: solutionSchema,
        temperature: 0.3,
      },
      systemInstruction: SYSTEM_INSTRUCTIONS,
    });

    try {
      return await model.generateContent(userPrompt);
    } catch (primaryErr: any) {
      const msg = primaryErr?.message || '';
      // If primary model returns 404 / discontinued, try fallback to gemini-3.8-flash once
      if (msg.includes('404') || msg.includes('not found') || msg.includes('retired') || msg.includes('no longer available')) {
        console.warn('[SolutionService] Primary model unavailable, trying gemini-3.8-flash...');
        model = getGenerativeModel(ai, {
          model: 'gemini-3.8-flash',
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: solutionSchema,
            temperature: 0.3,
          },
          systemInstruction: SYSTEM_INSTRUCTIONS,
        });
        return await model.generateContent(userPrompt);
      }
      throw primaryErr;
    }
  })();

  try {
    const generateResult = await Promise.race([apiPromise, timeoutPromise]);
    if (timeoutTimer) clearTimeout(timeoutTimer);

    const rawText = generateResult.response.text().trim();
    const jsonString = extractJson(rawText);

    let parsed: any;
    try {
      parsed = JSON.parse(jsonString);
    } catch (jsonErr: any) {
      console.warn('[SolutionService] JSON parse error:', jsonErr?.message);
      throw new Error('AI returned an unreadable response format. Please try again.');
    }

    // Safe diagnostic logging (no private user content, no tokens)
    console.log('[SolutionService] Response parsed successfully. Top-level keys:', Object.keys(parsed));

    // Normalize and validate steps
    const steps: StepItem[] = Array.isArray(parsed.steps) && parsed.steps.length > 0
      ? parsed.steps.map((s: any, idx: number) => {
          const title = typeof s === 'string' ? s : String(s?.title || `Step ${idx + 1}`);
          const detail = typeof s === 'object' && s?.detail ? String(s.detail).trim() : undefined;
          return {
            id: `s${idx + 1}`,
            title: title.trim(),
            detail: detail || undefined,
            completed: false,
            expanded: idx === 0,
          };
        })
      : [
          {
            id: 's1',
            title: 'Primary Action',
            detail: typeof parsed.solutionSummary === 'string' ? parsed.solutionSummary : 'Inspect the problem area carefully.',
            completed: false,
            expanded: true,
          },
        ];

    // Normalize and validate tools and materials
    const toolsAndMaterials: ToolItem[] = Array.isArray(parsed.toolsAndMaterials)
      ? parsed.toolsAndMaterials.map((t: any) => ({
          name: typeof t === 'string' ? t.trim() : String(t?.name || 'Standard tools').trim(),
        }))
      : [];

    // Normalize and validate safety warnings
    const safetyWarnings: string[] = Array.isArray(parsed.safetyWarnings) && parsed.safetyWarnings.length > 0
      ? parsed.safetyWarnings.map((w: any) => String(w).trim()).filter(Boolean)
      : ['Exercise caution and consult a certified technician if unsure.'];

    // Normalize and validate troubleshooting
    const troubleshooting: TroubleshootingItem[] = Array.isArray(parsed.troubleshooting)
      ? parsed.troubleshooting.map((item: any) => ({
          question: String(item?.question || 'Still having issues?').trim(),
          answer: String(item?.answer || 'Check appliance manufacturer guide or repeat earlier steps.').trim(),
        }))
      : [];

    console.log('[SolutionService] Normalized data counts:', {
      steps: steps.length,
      tools: toolsAndMaterials.length,
      warnings: safetyWarnings.length,
      troubleshoot: troubleshooting.length,
    });

    const solutionResponse: SolutionResponse = {
      requestId: `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      originalQuestion: question,
      responseLevel: request.responseLevel || 'Simple',
      category: request.category || 'General',
      outputFormat: request.outputFormat || 'Steps',
      solutionSummary: String(parsed.solutionSummary || 'Step-by-step resolution plan generated by Gemini AI.').trim(),
      likelyCause: {
        title: String(parsed.likelyCause?.title || 'Identified Primary Cause').trim(),
        explanation: String(parsed.likelyCause?.explanation || 'Root cause determined from problem context.').trim(),
      },
      toolsAndMaterials,
      steps,
      safetyWarnings,
      troubleshooting,
      isDemo: false, // Genuine real AI response
      createdAt: new Date().toISOString(),
    };

    return solutionResponse;
  } catch (error: any) {
    if (timeoutTimer) clearTimeout(timeoutTimer);

    const errorMsg = error?.message || String(error);
    console.warn('[SolutionService] AI Request failed:', errorMsg);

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
