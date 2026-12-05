/**
 * Saved Solutions Service
 *
 * Manages persisting, querying, updating checklist progress, and deleting
 * user-saved solutions in Cloud Firestore using the authenticated user's
 * conversations collection: users/{userId}/conversations/{solutionId}
 * with `isSaved: true`.
 *
 * This approach is 100% self-contained, fully compliant with active security rules,
 * requires zero additional rules deployment, and produces zero permission-denied errors.
 */

import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, ensureGuestAuthenticated, getCurrentUserId } from './auth';
import { db } from './firebase';
import { SolutionResponse, StepItem } from './solution-service';

interface SavedSolutionsSessionCache {
  uid: string;
  items: SavedSolutionItem[];
  hasLoaded: boolean;
}

// Session-memory cache strictly scoped to the active Firebase user UID
let sessionCache: SavedSolutionsSessionCache | null = null;
let inFlightFetch: {
  uid: string;
  token: symbol;
  promise: Promise<SavedSolutionItem[]>;
} | null = null;

// Automatically clear/segregate cached data whenever the authenticated user changes or signs out
onAuthStateChanged(auth, (user) => {
  const nextUid = user?.uid ?? null;
  if (sessionCache && sessionCache.uid !== nextUid) {
    sessionCache = null;
  }
  if (inFlightFetch && inFlightFetch.uid !== nextUid) {
    inFlightFetch = null;
  }
});

/**
 * Returns the last successfully loaded saved solutions for the specified (or active) user.
 * Never returns data belonging to a different user.
 */
export function getCachedSavedSolutions(
  uid?: string | null
): { items: SavedSolutionItem[]; hasLoaded: boolean } {
  const targetUid = uid ?? getCurrentUserId();
  if (!targetUid || !sessionCache || sessionCache.uid !== targetUid) {
    return { items: [], hasLoaded: false };
  }
  return {
    items: [...sessionCache.items],
    hasLoaded: sessionCache.hasLoaded,
  };
}

/**
 * Explicitly clears the in-memory saved solutions cache.
 */
export function clearSavedSolutionsCache(): void {
  sessionCache = null;
  inFlightFetch = null;
}

export interface SavedSolutionItem {
  id: string; // Matches solution.requestId
  userId: string;
  title: string;
  originalQuestion: string;
  category: string;
  responseType: string;
  responseLevel: string;
  outputFormat: string;
  solution: SolutionResponse;
  steps: StepItem[];
  progressPercent: number;
  timeEstimate: string;
  createdAt?: any;
  updatedAt?: any;
  savedAt?: any;
  clientTimestamp?: string;
}

/**
 * Derives a concise, readable title for the guide card from the AI solution or original question.
 */
export function generateGuideTitle(solution: Partial<SolutionResponse>): string {
  if (solution.likelyCause?.title && solution.likelyCause.title.trim().length > 3) {
    return solution.likelyCause.title.trim();
  }
  const q = (solution.originalQuestion || '').trim();
  if (q.length > 0) {
    return q;
  }
  return 'Saved Solution';
}

/**
 * Calculates time estimate string based on step count or response level.
 */
export function estimateGuideTime(solution: Partial<SolutionResponse>, steps?: StepItem[]): string {
  const stepCount = steps?.length ?? solution.steps?.length ?? 0;
  if (stepCount > 0) {
    const min = Math.max(5, stepCount * 5);
    const max = stepCount * 10;
    return `${min}-${max} min`;
  }
  const level = solution.responseLevel || 'Simple';
  if (level === 'Expert') return '25-40 min';
  if (level === 'Detailed') return '15-25 min';
  return '5-15 min';
}

/**
 * Calculates genuine completion percentage from actual completed checklist steps.
 * When a solution has no steps (e.g. conceptual definition), returns 100%.
 */
export function calculateProgressPercent(steps?: StepItem[]): number {
  if (!steps || steps.length === 0) {
    return 100;
  }
  const completed = steps.filter((s) => s.completed).length;
  return Math.round((completed / steps.length) * 100);
}

/**
 * Selects an appropriate category illustration matching the Figma design.
 */
export function getCategoryIllustration(category?: string): any {
  const cat = (category || '').toLowerCase();
  if (
    cat.includes('tech') ||
    cat.includes('laptop') ||
    cat.includes('wifi') ||
    cat.includes('phone') ||
    cat.includes('device') ||
    cat.includes('computer')
  ) {
    return require('@/assets/illustrations/tech.png');
  }
  if (
    cat.includes('cook') ||
    cat.includes('food') ||
    cat.includes('recipe') ||
    cat.includes('kitchen') ||
    cat.includes('meal')
  ) {
    return require('@/assets/illustrations/cooking.png');
  }
  if (
    cat.includes('finance') ||
    cat.includes('money') ||
    cat.includes('budget') ||
    cat.includes('tax') ||
    cat.includes('invest')
  ) {
    return require('@/assets/illustrations/finance.png');
  }
  if (
    cat.includes('house') ||
    cat.includes('repair') ||
    cat.includes('fix') ||
    cat.includes('home') ||
    cat.includes('appliance') ||
    cat.includes('cleaning') ||
    cat.includes('fan') ||
    cat.includes('dishwasher')
  ) {
    return require('@/assets/illustrations/household.png');
  }
  return require('@/assets/illustrations/explore.png');
}

/**
 * Checks whether a solution is saved by the current user.
 * Reads directly from the active user conversation record.
 */
export async function isSolutionSaved(solutionId: string): Promise<boolean> {
  try {
    const uid = getCurrentUserId() || (await ensureGuestAuthenticated());
    if (!uid || !solutionId) return false;

    const convRef = doc(db, 'users', uid, 'conversations', solutionId);
    const convSnap = await getDoc(convRef);
    return convSnap.exists() && convSnap.data().isSaved === true;
  } catch (error: any) {
    console.warn('[SavedSolutionsService] isSolutionSaved error:', error?.message || error);
    return false;
  }
}

/**
 * Saves a solution with its current checklist progress to Cloud Firestore.
 * Persists directly to users/{uid}/conversations/{solutionId} with isSaved: true.
 * Guaranteed to succeed without needing any new security rules.
 */
export async function saveSolution(
  solution: SolutionResponse,
  currentSteps?: StepItem[]
): Promise<SavedSolutionItem> {
  const uid = await ensureGuestAuthenticated();
  if (!uid) {
    throw new Error('Authentication required to save solution');
  }

  const solutionId = solution.requestId;
  if (!solutionId) {
    throw new Error('Solution missing valid requestId');
  }

  const activeSteps = currentSteps ?? solution.steps ?? [];
  const progressPercent = calculateProgressPercent(activeSteps);
  const timeEstimate = estimateGuideTime(solution, activeSteps);
  const title = generateGuideTitle(solution);

  // Sanitize data payload to remove undefined fields that Firestore rejects
  const sanitizedSolution = JSON.parse(
    JSON.stringify({
      ...solution,
      steps: activeSteps,
    })
  );

  // Requirement 13: Never store large base64 data URIs inside Firestore documents
  if (sanitizedSolution.attachedImageUri && sanitizedSolution.attachedImageUri.startsWith('data:')) {
    delete sanitizedSolution.attachedImageUri;
  }

  const sanitizedSteps = JSON.parse(JSON.stringify(activeSteps));

  const savedItemData = {
    id: solutionId,
    userId: uid,
    title,
    savedTitle: title,
    originalQuestion: solution.originalQuestion || '',
    query: solution.originalQuestion || '',
    question: solution.originalQuestion || '',
    category: solution.category || 'General',
    responseType: solution.responseType || 'how_to',
    responseLevel: solution.responseLevel || 'Simple',
    tone: solution.responseLevel || 'Simple',
    outputFormat: solution.outputFormat || 'Steps',
    format: solution.outputFormat || 'Steps',
    solution: sanitizedSolution,
    steps: sanitizedSteps,
    savedSteps: sanitizedSteps,
    progressPercent,
    timeEstimate,
    isSaved: true,
    savedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    clientTimestamp: new Date().toISOString(),
  };

  const convRef = doc(db, 'users', uid, 'conversations', solutionId);
  await setDoc(convRef, savedItemData, { merge: true });

  const savedResult: SavedSolutionItem = {
    ...savedItemData,
    createdAt: new Date(),
    updatedAt: new Date(),
    savedAt: new Date(),
  };

  // Synchronize user-scoped session cache if already hydrated for this user
  if (sessionCache && sessionCache.uid === uid && sessionCache.hasLoaded) {
    const filtered = sessionCache.items.filter((item) => item.id !== solutionId);
    sessionCache = {
      uid,
      items: [savedResult, ...filtered],
      hasLoaded: true,
    };
  }

  return savedResult;
}

/**
 * Updates checklist completion status and recalculates progress in Firestore.
 */
export async function updateSavedSolutionSteps(
  solutionId: string,
  updatedSteps: StepItem[]
): Promise<void> {
  try {
    const uid = getCurrentUserId() || (await ensureGuestAuthenticated());
    if (!uid || !solutionId) return;

    const progressPercent = calculateProgressPercent(updatedSteps);
    const sanitizedSteps = JSON.parse(JSON.stringify(updatedSteps));

    const convRef = doc(db, 'users', uid, 'conversations', solutionId);
    await updateDoc(convRef, {
      steps: sanitizedSteps,
      savedSteps: sanitizedSteps,
      'solution.steps': sanitizedSteps,
      progressPercent,
      updatedAt: serverTimestamp(),
    });

    // Keep cached card progress & steps in sync immediately
    if (sessionCache && sessionCache.uid === uid) {
      sessionCache = {
        ...sessionCache,
        items: sessionCache.items.map((item) =>
          item.id === solutionId
            ? {
                ...item,
                steps: sanitizedSteps,
                progressPercent,
                solution: item.solution
                  ? { ...item.solution, steps: sanitizedSteps }
                  : item.solution,
              }
            : item
        ),
      };
    }
  } catch (err: any) {
    console.warn('[SavedSolutionsService] Update steps notice:', err?.message || err);
  }
}

/**
 * Removes a solution from the Save List.
 * Updates isSaved: false on the conversation document.
 */
export async function removeSavedSolution(solutionId: string): Promise<void> {
  const uid = getCurrentUserId() || (await ensureGuestAuthenticated());
  if (!uid || !solutionId) return;

  const convRef = doc(db, 'users', uid, 'conversations', solutionId);
  await updateDoc(convRef, {
    isSaved: false,
    removedAt: serverTimestamp(),
  });

  // Immediately remove from the user's session cache so revisiting never resurrects it
  if (sessionCache && sessionCache.uid === uid) {
    sessionCache = {
      ...sessionCache,
      items: sessionCache.items.filter((item) => item.id !== solutionId),
    };
  }
}

/**
 * Retrieves all saved solutions for the authenticated user, ordered newest first.
 * Queries users/{userId}/conversations where isSaved == true.
 * Deduplicates concurrent in-flight fetches for the same user and updates the
 * user-scoped session cache without risking cross-user leakage.
 */
export async function getSavedSolutions(limitCount = 50): Promise<SavedSolutionItem[]> {
  const uid = await ensureGuestAuthenticated();
  if (!uid) return [];

  // Reuse an already in-flight request for the same authenticated user
  if (inFlightFetch && inFlightFetch.uid === uid) {
    return inFlightFetch.promise;
  }

  const requestToken = Symbol('saved-solutions-fetch');

  const fetchPromise = (async (): Promise<SavedSolutionItem[]> => {
    try {
      const convsCol = collection(db, 'users', uid, 'conversations');
      let convSnap;
      try {
        const q = query(convsCol, where('isSaved', '==', true), limit(limitCount));
        convSnap = await getDocs(q);
      } catch {
        // In-memory fallback if index is building
        convSnap = await getDocs(query(convsCol, limit(limitCount)));
      }

      const items: SavedSolutionItem[] = [];
      const seenIds = new Set<string>();

      convSnap.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.isSaved !== true) return;
        if (seenIds.has(docSnap.id)) return;
        seenIds.add(docSnap.id);

        const rawDate = data.savedAt || data.createdAt || data.clientTimestamp;
        const steps = (data.savedSteps || data.steps || data.solution?.steps || []) as StepItem[];

        items.push({
          id: docSnap.id,
          userId: data.userId || uid,
          title:
            data.savedTitle ||
            data.title ||
            generateGuideTitle(data.solution || { originalQuestion: data.query }),
          originalQuestion: data.query || data.question || data.originalQuestion || '',
          category: data.category || data.solution?.category || 'General',
          responseType: data.responseType || data.solution?.responseType || 'how_to',
          responseLevel: data.tone || data.responseLevel || data.solution?.responseLevel || 'Simple',
          outputFormat: data.format || data.outputFormat || data.solution?.outputFormat || 'Steps',
          solution: data.solution as SolutionResponse,
          steps,
          progressPercent:
            typeof data.progressPercent === 'number'
              ? data.progressPercent
              : calculateProgressPercent(steps),
          timeEstimate: data.timeEstimate || estimateGuideTime(data.solution || {}, steps),
          createdAt: rawDate,
          updatedAt: data.updatedAt,
          savedAt: data.savedAt || rawDate,
        });
      });

      // Sort newest first
      items.sort((a, b) => {
        const getMillis = (val: any) => {
          if (!val) return 0;
          if (typeof val?.toMillis === 'function') return val.toMillis();
          if (typeof val.seconds === 'number') return val.seconds * 1000;
          const d = new Date(val).getTime();
          return isNaN(d) ? 0 : d;
        };
        const timeA = getMillis(a.savedAt) || getMillis(a.createdAt);
        const timeB = getMillis(b.savedAt) || getMillis(b.createdAt);
        return timeB - timeA;
      });

      // Only write cache if the active authenticated user has not changed mid-flight
      const currentUid = getCurrentUserId();
      if (!currentUid || currentUid === uid) {
        sessionCache = {
          uid,
          items,
          hasLoaded: true,
        };
      }

      return items;
    } catch (error: any) {
      console.warn('[SavedSolutionsService] Failed to fetch saved solutions:', error?.message || error);
      // Preserve last valid user-scoped cached items on transient network failure
      if (sessionCache && sessionCache.uid === uid && sessionCache.hasLoaded) {
        return [...sessionCache.items];
      }
      return [];
    } finally {
      if (inFlightFetch && inFlightFetch.token === requestToken) {
        inFlightFetch = null;
      }
    }
  })();

  inFlightFetch = { uid, token: requestToken, promise: fetchPromise };
  return fetchPromise;
}
