import { SolutionResponse, StepItem } from './solution-service';

let activeSolution: SolutionResponse | null = null;
let activeImageUri: string | null = null;
let activeImagePreviewUri: string | null = null;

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
  return activeImagePreviewUri || activeImageUri;
}

export function clearLatestSolution(): void {
  activeSolution = null;
  activeImageUri = null;
  activeImagePreviewUri = null;
}
