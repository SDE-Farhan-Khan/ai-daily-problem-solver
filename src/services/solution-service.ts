/**
 * Solution Service Interface
 *
 * Backend-independent interface for AI daily problem solver solutions.
 * Designed for seamless future integration with Firebase functions/services.
 */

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

/**
 * Service Configuration Status
 * Currently false until real AI backend (Firebase) is connected.
 */
export const isAiServiceConfigured = false;

export class ServiceNotConfiguredError extends Error {
  constructor(message = 'AI service not configured yet') {
    super(message);
    this.name = 'ServiceNotConfiguredError';
  }
}

/**
 * Request solution handler.
 * Until real AI (Firebase) is configured, this safely rejects with
 * ServiceNotConfiguredError so the UI can display a dedicated
 * "AI service not configured yet" screen with a Back option,
 * without generating fake answers or redirecting to Home unexpectedly.
 */
export async function requestSolution(
  _request: SolutionRequest
): Promise<SolutionResponse> {
  throw new ServiceNotConfiguredError(
    'AI service not configured yet. Backend integration will be connected in a future update.'
  );
}
