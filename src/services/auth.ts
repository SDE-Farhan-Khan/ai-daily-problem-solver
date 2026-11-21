import {
  initializeAuth,
  // @ts-ignore - getReactNativePersistence is exported by React Native entrypoint of Firebase Auth
  getReactNativePersistence,
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  User,
  Auth,
} from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { app } from './firebase';

/**
 * Initialize persistent Firebase Authentication for React Native.
 * Uses @react-native-async-storage/async-storage for session persistence.
 * Reuses existing Auth instance on hot reload to avoid duplicate initialization.
 */
export const auth: Auth = (() => {
  try {
    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    return getAuth(app);
  }
})();

// In-flight promise to prevent concurrent duplicate anonymous sign-ins
let authInFlightPromise: Promise<string> | null = null;

/**
 * Ensures a guest user is authenticated with Firebase:
 * 1. Waits for Firebase to restore any existing persisted session from AsyncStorage.
 * 2. Reuses existing session if user is already signed in (anonymous or permanent).
 * 3. Calls signInAnonymously() only when no user session exists.
 * 4. Returns the authenticated user's UID.
 * 5. Uses mutex locking to avoid duplicate anonymous accounts on concurrent calls.
 */
export async function ensureGuestAuthenticated(): Promise<string> {
  // If an authentication request is already in progress, reuse its promise
  if (authInFlightPromise) {
    return authInFlightPromise;
  }

  authInFlightPromise = (async () => {
    try {
      // 1. Wait for Firebase to restore any persisted session from AsyncStorage
      if (typeof auth.authStateReady === 'function') {
        await auth.authStateReady();
      } else {
        await new Promise<void>((resolve) => {
          const unsubscribe = onAuthStateChanged(auth, () => {
            unsubscribe();
            resolve();
          });
        });
      }

      // 2. Reuse existing user session if already signed in
      if (auth.currentUser) {
        return auth.currentUser.uid;
      }

      // 3. Create a new anonymous session if no user is signed in
      const credential = await signInAnonymously(auth);
      return credential.user.uid;
    } catch (error: any) {
      console.error('[Auth] Failed to authenticate guest user:', error);
      throw error;
    } finally {
      authInFlightPromise = null;
    }
  })();

  return authInFlightPromise;
}

/**
 * Get current authenticated user, or null if unauthenticated.
 */
export function getCurrentUser(): User | null {
  return auth.currentUser;
}

/**
 * Get current authenticated user's UID, or null if unauthenticated.
 */
export function getCurrentUserId(): string | null {
  return auth.currentUser?.uid ?? null;
}

/**
 * Check if the current user is an anonymous guest.
 */
export function isAnonymousUser(): boolean {
  return auth.currentUser?.isAnonymous ?? false;
}

/**
 * Subscribe to authentication state changes.
 */
export function onAuthChange(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export default auth;
