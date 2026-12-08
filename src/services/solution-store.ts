import { onAuthStateChanged } from 'firebase/auth';
import type { ConversationContextTurn } from './ai-prompt-config';
import { auth, getCurrentUserId } from './auth';
import type { SolutionResponse, StepItem } from './solution-service';

const MAX_RECENT_CONTEXT_TURNS = 2;

let activeSolution: SolutionResponse | null = null;
let activeImageUri: string | null = null;
let activeImagePreviewUri: string | null = null;

// Bounded, user-scoped in-memory conversation context for follow-up questions
let contextUid: string | null = null;
let recentContextTurns: ConversationContextTurn[] = [];

onAuthStateChanged(auth, (user) => {
  const nextUid = user?.uid ?? null;
  if (contextUid && contextUid !== nextUid) {
    contextUid = null;
    recentContextTurns = [];
  }
  if (!nextUid) {
    contextUid = null;
    recentContextTurns = [];
  }
});

export function recordConversationContextTurn(
  uid: string | null,
  solution: SolutionResponse
): void {
  const targetUid = uid ?? getCurrentUserId();
  if (!targetUid || !solution?.originalQuestion || !solution?.directAnswer) {
    return;
  }

  // Do not let standalone greetings or gibberish overwrite an active topic for follow-ups
  if (solution.responseType === 'greeting' || solution.responseType === 'unclear') {
    return;
  }

  if (contextUid !== targetUid) {
    contextUid = targetUid;
    recentContextTurns = [];
  }

  const nextTurn: ConversationContextTurn = {
    question: solution.originalQuestion.trim().slice(0, 200),
    answerSummary: solution.directAnswer.trim().slice(0, 350),
    responseType: solution.responseType,
  };

  recentContextTurns = [...recentContextTurns, nextTurn].slice(-MAX_RECENT_CONTEXT_TURNS);
}

export function getRecentConversationContext(
  uid?: string | null
): ConversationContextTurn[] {
  const targetUid = uid ?? getCurrentUserId();
  if (!targetUid || contextUid !== targetUid) {
    return [];
  }
  return [...recentContextTurns];
}

export function clearConversationContext(): void {
  contextUid = null;
  recentContextTurns = [];
}

export function setLatestSolution(solution: SolutionResponse | null): void {
  activeSolution = solution;
}

export function getLatestSolution(): SolutionResponse | null {
  return activeSolution;
}

export function updateActiveSolutionSteps(steps: StepItem[]): void {
  if (activeSolution) {
    activeSolution.steps = steps;
  }
}

export function setLatestImageUri(uri: string | null, previewDataUri?: string | null): void {
  activeImageUri = uri;
  if (previewDataUri !== undefined) {
    activeImagePreviewUri = previewDataUri;
  } else if (!uri) {
    activeImagePreviewUri = null;
  }
}

export function getLatestImageUri(): string | null {
  // Always prioritize the actual file URI (e.g. file:///... or content://...)
  // Native image engines (Glide on Android) stream local files smoothly with zero memory overhead,
  // whereas multi-megabyte base64 data URIs trigger memory limits and decode failures.
  return activeImageUri || activeImagePreviewUri || null;
}

export function clearLatestSolution(): void {
  activeSolution = null;
  activeImageUri = null;
  activeImagePreviewUri = null;
}
