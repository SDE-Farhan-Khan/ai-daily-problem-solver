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

// User-scoped in-memory session cache so History opens immediately on revisits
// while silently refreshing Firestore in the background.
let historyCacheUid: string | null = null;
let historyCacheItems: ConversationHistoryItem[] = [];
let historyCacheLoaded = false;

let inFlightHistoryUid: string | null = null;
let inFlightHistoryToken: symbol | null = null;
let inFlightHistoryPromise: Promise<ConversationHistoryItem[]> | null = null;

export function clearConversationsCache(): void {
  historyCacheUid = null;
  historyCacheItems = [];
  historyCacheLoaded = false;
  inFlightHistoryUid = null;
  inFlightHistoryToken = null;
  inFlightHistoryPromise = null;
}

export function getCachedConversations(uid?: string | null): {
  items: ConversationHistoryItem[];
  hasLoaded: boolean;
} {
  const targetUid = uid ?? getCurrentUserId();
  if (!targetUid || historyCacheUid !== targetUid || !historyCacheLoaded) {
    return { items: [], hasLoaded: false };
  }
  return { items: historyCacheItems, hasLoaded: true };
}

function setConversationsCache(uid: string, items: ConversationHistoryItem[]): void {
  const activeUid = getCurrentUserId();
  if (activeUid && activeUid !== uid) {
    return;
  }
  historyCacheUid = uid;
  historyCacheItems = items;
  historyCacheLoaded = true;
}

// Automatically isolate cached history whenever Firebase Authentication user changes
onAuthStateChanged(auth, (user) => {
  const nextUid = user?.uid ?? null;
  if (historyCacheUid !== nextUid) {
    clearConversationsCache();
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

    // Keep user-scoped session cache in sync immediately
    if (historyCacheUid === uid && historyCacheLoaded) {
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
      const filtered = historyCacheItems.filter((item) => item.id !== nextItem.id);
      setConversationsCache(uid, [nextItem, ...filtered]);
    }
  } catch (error: any) {
    savedRequestIds.delete(solution.requestId);
    console.warn('[HistoryService] Failed to save conversation to Firestore:', error?.message || error);
    throw error;
  }
}

/**
 * Retrieves the user's conversation history from Firestore, ordered newest first.
 */
export async function getConversations(limitCount = 50): Promise<ConversationHistoryItem[]> {
  try {
    const uid = await ensureGuestAuthenticated();
    if (!uid) {
      return [];
    }

    if (inFlightHistoryPromise && inFlightHistoryUid === uid) {
      return inFlightHistoryPromise;
    }

    const requestToken = Symbol('history-fetch');
    inFlightHistoryUid = uid;
    inFlightHistoryToken = requestToken;

    const fetchPromise = (async (): Promise<ConversationHistoryItem[]> => {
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

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const rawDate = data.createdAt || data.clientTimestamp;

        items.push({
          id: docSnap.id,
          userId: data.userId || uid,
          query: data.query || data.question || '',
          date: formatHistoryDate(rawDate),
          tone: data.tone || data.solution?.responseLevel || 'Simple',
          format: data.format || data.solution?.outputFormat || 'Steps',
          solution: data.solution as SolutionResponse,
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

      setConversationsCache(uid, items);
      return items;
    })();

    inFlightHistoryPromise = fetchPromise;

    try {
      return await fetchPromise;
    } finally {
      if (inFlightHistoryToken === requestToken) {
        inFlightHistoryPromise = null;
        inFlightHistoryUid = null;
        inFlightHistoryToken = null;
      }
    }
  } catch (error: any) {
    console.warn('[HistoryService] Failed to fetch conversation history:', error?.message || error);
    return [];
  }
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
  try {
    const uid = await ensureGuestAuthenticated();
    if (!uid || !conversationId) return;

    const conversationRef = doc(db, 'users', uid, 'conversations', conversationId);
    await deleteDoc(conversationRef);
    savedRequestIds.delete(conversationId);
    if (historyCacheUid === uid && historyCacheLoaded) {
      setConversationsCache(
        uid,
        historyCacheItems.filter((item) => item.id !== conversationId)
      );
    }
  } catch (error: any) {
    console.warn(`[HistoryService] Failed to delete conversation ${conversationId}:`, error?.message || error);
    throw error;
  }
}

/**
 * Deletes all conversation documents in the user's history subcollection.
 */
export async function deleteAllConversations(): Promise<void> {
  try {
    const uid = await ensureGuestAuthenticated();
    if (!uid) return;

    const conversationsCol = collection(db, 'users', uid, 'conversations');
    const snapshot = await getDocs(conversationsCol);

    if (snapshot.empty) return;

    const batch = writeBatch(db);
    snapshot.docs.forEach((docSnap) => {
      batch.delete(docSnap.ref);
      savedRequestIds.delete(docSnap.id);
    });

    await batch.commit();
    if (historyCacheUid === uid) {
      setConversationsCache(uid, []);
    }
  } catch (error: any) {
    console.warn('[HistoryService] Failed to delete all conversations:', error?.message || error);
    throw error;
  }
}
