import { initializeAppCheck, CustomProvider, AppCheck, getToken } from 'firebase/app-check';
import { app } from './firebase';

let appCheckInstance: AppCheck | null = null;
let appCheckInitPromise: Promise<AppCheck | null> | null = null;

/**
 * Initializes Firebase App Check with React Native / Expo Go DOM-free debug provider.
 * - Restricts debug-token initialization to development (__DEV__) only.
 * - Never prints or exposes the debug token in production logs.
 * - Guards against duplicate initialization during Fast Refresh / Hot Reload.
 */
export async function initializeFirebaseAppCheck(): Promise<AppCheck | null> {
  if (appCheckInstance) {
    return appCheckInstance;
  }
  if (appCheckInitPromise) {
    return appCheckInitPromise;
  }

  appCheckInitPromise = (async () => {
    try {
      if (__DEV__) {
        const debugToken = process.env.EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN;
        if (debugToken) {
          // Configure Firebase Web SDK debug token mechanism without DOM dependencies
          (globalThis as any).FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
        } else {
          console.warn('[AppCheck] Warning: EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN is not set in development.');
        }
      }

      // Initialize App Check using DOM-free CustomProvider.
      // When in debug mode, the Firebase SDK automatically intercepts token requests
      // and exchanges the debug token with the Firebase App Check endpoint.
      appCheckInstance = initializeAppCheck(app, {
        provider: new CustomProvider({
          getToken: async () => ({
            token: '',
            expireTimeMillis: 0,
          }),
        }),
        isTokenAutoRefreshEnabled: true,
      });

      return appCheckInstance;
    } catch (error: any) {
      if (error?.code === 'app-check/already-initialized') {
        return appCheckInstance;
      }
      console.warn('[AppCheck] Initialization error:', error?.message || error);
      return null;
    } finally {
      appCheckInitPromise = null;
    }
  })();

  return appCheckInitPromise;
}

/**
 * Returns the current AppCheck instance, or null if not yet initialized.
 */
export function getAppCheckInstance(): AppCheck | null {
  return appCheckInstance;
}

/**
 * Verifies that App Check token exchange succeeds and returns whether attestation is valid.
 * Does NOT log or expose the token string.
 */
export async function verifyAppCheckToken(): Promise<{ success: boolean; error?: string }> {
  try {
    const appCheck = appCheckInstance || (await initializeFirebaseAppCheck());
    if (!appCheck) {
      return { success: false, error: 'App Check is not initialized' };
    }
    const tokenResult = await getToken(appCheck, /* forceRefresh */ false);
    if (tokenResult && tokenResult.token && tokenResult.token.length > 0) {
      return { success: true };
    }
    return { success: false, error: 'Empty token received from App Check provider' };
  } catch (error: any) {
    return { success: false, error: error?.message || String(error) };
  }
}
