/**
 * Conversation History Service
 *
 * Manages persisting, querying, and deleting AI problem-solving conversation
 * history in Cloud Firestore under the authenticated user's subcollection:
 * users/{userId}/conversations/{conversationId}
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db } from './firebase';
import { auth, ensureGuestAuthenticated, getCurrentUserId } from './auth';
import { SolutionResponse } from './solution-service';

export interface ConversationHistoryItem {
  id: string;
  userId: string;
  query: string;
  date: string; // Formatted date: "DD-MM-YYYY"
  tone: string;
  format: string;
  solution: SolutionResponse;
  createdAt?: any;
  updatedAt?: any;
}

// In-memory set to prevent duplicate consecutive saves for the same request
const savedRequestIds = new Set<string>();

interface ConversationsSessionCache {
  uid: string;
  items: ConversationHistoryItem[];
  hasLoaded: boolean;
  lastFetchedAt: number;
}

// Session-memory cache strictly scoped to the active Firebase user UID
// (reuses the same proven pattern as saved-solutions-service.ts)
let sessionCache: ConversationsSessionCache | null = null;
let inFlightFetch: {
  uid: string;
  token: symbol;
  promise: Promise<ConversationHistoryItem[]>;
} | null = null;
let cacheMutationVersion = 0;

/**
 * Explicitly clears the in-memory conversation history cache.
 */
export function clearConversationsCache(): void {
  cacheMutationVersion += 1;
  sessionCache = null;
  inFlightFetch = null;
}

/**
 * Returns the last successfully loaded conversation history for the specified (or active) user.
 * Never returns data belonging to a different user.
 */
export function getCachedConversations(uid?: string | null): {
  items: ConversationHistoryItem[];
  hasLoaded: boolean;
  lastFetchedAt: number;
} {
  const targetUid = uid ?? getCurrentUserId();
  if (!targetUid || !sessionCache || sessionCache.uid !== targetUid || !sessionCache.hasLoaded) {
    return { items: [], hasLoaded: false, lastFetchedAt: 0 };
  }
  return {
    items: [...sessionCache.items],
    hasLoaded: sessionCache.hasLoaded,
    lastFetchedAt: sessionCache.lastFetchedAt,
  };
}

/**
 * Returns true if the current user's session cache was fetched from Firestore
 * within maxAgeMs, avoiding redundant Firestore reads on rapid screen revisits.
 */
export function isConversationsCacheFresh(uid?: string | null, maxAgeMs = 5000): boolean {
  const targetUid = uid ?? getCurrentUserId();
  if (!targetUid || !sessionCache || sessionCache.uid !== targetUid || !sessionCache.hasLoaded) {
    return false;
  }
  return Date.now() - sessionCache.lastFetchedAt < maxAgeMs;
}

function setConversationsCache(
  uid: string,
  items: ConversationHistoryItem[],
  lastFetchedAt = Date.now()
): void {
  const activeUid = getCurrentUserId();
  if (activeUid && activeUid !== uid) {
    return;
  }
  sessionCache = {
    uid,
    items: [...items],
    hasLoaded: true,
    lastFetchedAt,
  };
}

// Automatically clear/segregate cached data whenever the authenticated user changes or signs out
onAuthStateChanged(auth, (user) => {
  const nextUid = user?.uid ?? null;
  if (sessionCache && sessionCache.uid !== nextUid) {
    sessionCache = null;
    savedRequestIds.clear();
    cacheMutationVersion += 1;
  }
  if (inFlightFetch && inFlightFetch.uid !== nextUid) {
    inFlightFetch = null;
  }
  if (!nextUid) {
    savedRequestIds.clear();
  }
});

/**
 * Formats a Firestore Timestamp, Date, or date string into DD-MM-YYYY
 */
export function formatHistoryDate(timestamp: any): string {
  if (!timestamp) {
    const d = new Date();
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
  }

  let date: Date;
  if (timestamp instanceof Date) {
    date = timestamp;
  } else if (timestamp instanceof Timestamp || typeof timestamp?.toDate === 'function') {
    date = timestamp.toDate();
  } else if (typeof timestamp === 'object' && typeof timestamp.seconds === 'number') {
    date = new Date(timestamp.seconds * 1000);
  } else if (typeof timestamp === 'string' || typeof timestamp === 'number') {
    const parsed = new Date(timestamp);
    date = isNaN(parsed.getTime()) ? new Date() : parsed;
  } else {
    date = new Date();
  }

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();

  return `${day}-${month}-${year}`;
}

/**
 * Automatically saves a successful AI solution and question into Cloud Firestore.
 * Uses solution.requestId as the document ID for idempotent writes and deduplication.
 */
export async function saveConversation(solution: SolutionResponse): Promise<void> {
  if (!solution || !solution.requestId) {
    return;
  }

  // Deduplication check
  if (savedRequestIds.has(solution.requestId)) {
    return;
  }
  savedRequestIds.add(solution.requestId);

  try {
    const uid = await ensureGuestAuthenticated();
    if (!uid) {
      console.warn('[HistoryService] No authenticated UID available; skipping history save.');
      savedRequestIds.delete(solution.requestId);
      return;
    }

    // Path: users/{userId}/conversations/{conversationId}
    const conversationRef = doc(db, 'users', uid, 'conversations', solution.requestId);

    // Sanitize solution payload to strip undefined fields that Firestore rejects
    const sanitizedSolution = JSON.parse(JSON.stringify(solution));

    // Requirement 13: Never store large base64 data URIs inside Firestore documents
    if (sanitizedSolution.attachedImageUri && sanitizedSolution.attachedImageUri.startsWith('data:')) {
      delete sanitizedSolution.attachedImageUri;
    }

    const conversationData = {
      id: solution.requestId,
      userId: uid,
      query: solution.originalQuestion || '',
      question: solution.originalQuestion || '',
      tone: solution.responseLevel || 'Simple',
      format: solution.outputFormat || 'Steps',
      solution: sanitizedSolution,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      clientTimestamp: new Date().toISOString(),
    };

    await setDoc(conversationRef, conversationData, { merge: true });

    // Keep user-scoped session cache in sync immediately if already hydrated for this user
    cacheMutationVersion += 1;
    if (sessionCache && sessionCache.uid === uid && sessionCache.hasLoaded) {
      const nextItem: ConversationHistoryItem = {
        id: solution.requestId,
        userId: uid,
        query: solution.originalQuestion || '',
        date: formatHistoryDate(conversationData.clientTimestamp),
        tone: conversationData.tone,
        format: conversationData.format,
        solution: sanitizedSolution as SolutionResponse,
        createdAt: conversationData.clientTimestamp,
      };
      const filtered = sessionCache.items.filter((item) => item.id !== nextItem.id);
      setConversationsCache(uid, [nextItem, ...filtered], sessionCache.lastFetchedAt);
    }
  } catch (error: any) {
    savedRequestIds.delete(solution.requestId);
    console.warn('[HistoryService] Failed to save conversation to Firestore:', error?.message || error);
    throw error;
  }
}

/**
 * Retrieves the user's conversation history from Firestore, ordered newest first.
 * Deduplicates concurrent in-flight fetches for the same user, preserves cached
 * items on transient network failures, and prevents stale responses from
 * overwriting newer local mutations or leaking across Firebase users.
 */
export async function getConversations(limitCount = 50): Promise<ConversationHistoryItem[]> {
  const uid = getCurrentUserId() || (await ensureGuestAuthenticated());
  if (!uid) {
    return [];
  }

  // Reuse an already in-flight request for the same authenticated user
  if (inFlightFetch && inFlightFetch.uid === uid) {
    return inFlightFetch.promise;
  }

  const requestToken = Symbol('history-fetch');
  const startMutationVersion = cacheMutationVersion;

  const fetchPromise = (async (): Promise<ConversationHistoryItem[]> => {
    try {
      const conversationsCol = collection(db, 'users', uid, 'conversations');
      const q = query(conversationsCol, orderBy('createdAt', 'desc'), limit(limitCount));

      let snapshot;
      try {
        snapshot = await getDocs(q);
      } catch (orderError) {
        // If ordering by serverTimestamp throws an error before index or initial write sync, fallback
        console.warn('[HistoryService] Order query fallback:', orderError);
        snapshot = await getDocs(query(conversationsCol, limit(limitCount)));
      }

      const items: ConversationHistoryItem[] = [];
      const seenIds = new Set<string>();

      snapshot.forEach((docSnap) => {
        if (seenIds.has(docSnap.id)) return;
        seenIds.add(docSnap.id);

        const data = docSnap.data();
        const rawDate = data.createdAt || data.clientTimestamp;
        const rawSolution = data.solution as SolutionResponse | undefined;
        const restoredSteps = data.savedSteps || data.steps || rawSolution?.steps;
        const solution: SolutionResponse = rawSolution
          ? {
              ...rawSolution,
              steps: restoredSteps,
            }
          : (data.solution as SolutionResponse);

        items.push({
          id: docSnap.id,
          userId: data.userId || uid,
          query: data.query || data.question || '',
          date: formatHistoryDate(rawDate),
          tone: data.tone || data.solution?.responseLevel || 'Simple',
          format: data.format || data.solution?.outputFormat || 'Steps',
          solution,
          createdAt: rawDate,
          updatedAt: data.updatedAt,
        });
      });

      // In-memory newest-first sort to guarantee accurate ordering even if fallback query was used
      items.sort((a, b) => {
        const getMillis = (val: any) => {
          if (!val) return 0;
          if (typeof val?.toMillis === 'function') return val.toMillis();
          if (typeof val.seconds === 'number') return val.seconds * 1000;
          const d = new Date(val).getTime();
          return isNaN(d) ? 0 : d;
        };
        return getMillis(b.createdAt) - getMillis(a.createdAt);
      });

      // Do not overwrite cache if a local save/delete happened mid-flight or user changed
      const currentUid = getCurrentUserId();
      if ((!currentUid || currentUid === uid) && startMutationVersion === cacheMutationVersion) {
        setConversationsCache(uid, items, Date.now());
        return items;
      }

      if (sessionCache && sessionCache.uid === uid && sessionCache.hasLoaded) {
        return [...sessionCache.items];
      }

      return items;
    } catch (error: any) {
      console.warn('[HistoryService] Failed to fetch conversation history:', error?.message || error);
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

/**
 * Retrieves a single persisted conversation/saved solution from Firestore by ID.
 * Used when reopening Result screen directly or after a reload without calling Gemini/Tavily.
 */
export async function getConversationById(
  conversationId: string
): Promise<SolutionResponse | null> {
  try {
    if (!conversationId || !conversationId.trim()) {
      return null;
    }
    const uid = await ensureGuestAuthenticated();
    if (!uid) {
      return null;
    }

    const conversationRef = doc(db, 'users', uid, 'conversations', conversationId);
    const docSnap = await getDoc(conversationRef);
    if (!docSnap.exists()) {
      return null;
    }

    const data = docSnap.data();
    const persistedSolution = data.solution as SolutionResponse | undefined;
    if (!persistedSolution) {
      return null;
    }

    const restoredSteps = data.savedSteps || data.steps || persistedSolution.steps;
    return {
      ...persistedSolution,
      requestId: persistedSolution.requestId || docSnap.id,
      originalQuestion: persistedSolution.originalQuestion || data.query || data.question || '',
      steps: restoredSteps,
    };
  } catch (error: any) {
    console.warn(
      `[HistoryService] Failed to fetch conversation ${conversationId}:`,
      error?.message || error
    );
    return null;
  }
}

/**
 * Deletes a single conversation document from the user's subcollection.
 */
export async function deleteConversation(conversationId: string): Promise<void> {
  const uid = getCurrentUserId() || (await ensureGuestAuthenticated());
  if (!uid || !conversationId) return;

  const previousCache = sessionCache && sessionCache.uid === uid ? { ...sessionCache } : null;

  // Optimistically remove from session cache so immediate revisits never resurrect it
  cacheMutationVersion += 1;
  savedRequestIds.delete(conversationId);
  if (sessionCache && sessionCache.uid === uid && sessionCache.hasLoaded) {
    setConversationsCache(
      uid,
      sessionCache.items.filter((item) => item.id !== conversationId),
      sessionCache.lastFetchedAt
    );
  }

  try {
    const conversationRef = doc(db, 'users', uid, 'conversations', conversationId);
    await deleteDoc(conversationRef);
  } catch (error: any) {
    if (previousCache && (!getCurrentUserId() || getCurrentUserId() === uid)) {
      sessionCache = previousCache;
      cacheMutationVersion += 1;
    }
    console.warn(`[HistoryService] Failed to delete conversation ${conversationId}:`, error?.message || error);
    throw error;
  }
}

/**
 * Deletes all conversation documents in the user's history subcollection.
 */
export async function deleteAllConversations(): Promise<void> {
  const uid = getCurrentUserId() || (await ensureGuestAuthenticated());
  if (!uid) return;

  const previousCache = sessionCache && sessionCache.uid === uid ? { ...sessionCache } : null;

  // Optimistically clear session cache
  cacheMutationVersion += 1;
  if (sessionCache && sessionCache.uid === uid) {
    setConversationsCache(uid, [], Date.now());
  }

  try {
    const conversationsCol = collection(db, 'users', uid, 'conversations');
    const snapshot = await getDocs(conversationsCol);

    if (snapshot.empty) return;

    const batch = writeBatch(db);
    snapshot.docs.forEach((docSnap) => {
      batch.delete(docSnap.ref);
      savedRequestIds.delete(docSnap.id);
    });

    await batch.commit();
  } catch (error: any) {
    if (previousCache && (!getCurrentUserId() || getCurrentUserId() === uid)) {
      sessionCache = previousCache;
      cacheMutationVersion += 1;
    }
    console.warn('[HistoryService] Failed to delete all conversations:', error?.message || error);
    throw error;
  }
}
