import { SolutionResponse } from './solution-service';

let activeSolution: SolutionResponse | null = null;
let activeImageUri: string | null = null;

export function setLatestSolution(solution: SolutionResponse | null): void {
  activeSolution = solution;
}

export function getLatestSolution(): SolutionResponse | null {
  return activeSolution;
}

export function setLatestImageUri(uri: string | null): void {
  activeImageUri = uri;
}

export function getLatestImageUri(): string | null {
  return activeImageUri;
}

export function clearLatestSolution(): void {
  activeSolution = null;
  activeImageUri = null;
}
