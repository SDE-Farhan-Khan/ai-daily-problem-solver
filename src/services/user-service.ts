import { doc, getDoc, setDoc, serverTimestamp, FieldValue } from 'firebase/firestore';
import { db } from './firebase';
import { getCurrentUser, ensureGuestAuthenticated } from './auth';

export interface UserProfile {
  uid: string;
  accountType: 'guest' | 'user';
  createdAt: FieldValue | any;
}

// In-flight promise to prevent concurrent duplicate profile creations
let profileInFlightPromise: Promise<UserProfile | null> | null = null;

/**
 * Ensures that a user profile document exists at users/{uid} in Firestore:
 * 1. Obtains the authenticated user's UID.
 * 2. Checks whether users/{uid} exists in Firestore.
 * 3. If it does not exist, creates a minimal profile containing:
 *    - uid
 *    - accountType: "guest" for an anonymous user
 *    - createdAt: serverTimestamp()
 * 4. If it already exists, preserves the existing document.
 * 5. Does not create duplicate documents.
 * 6. Handles network and Firestore errors gracefully without crashing the app.
 */
export async function ensureUserProfile(uid?: string): Promise<UserProfile | null> {
  if (profileInFlightPromise) {
    return profileInFlightPromise;
  }

  profileInFlightPromise = (async () => {
    try {
      // Resolve UID from argument or ensure guest authentication first
      const targetUid = uid || (await ensureGuestAuthenticated());
      if (!targetUid) {
        console.warn('[UserService] Cannot ensure user profile: no authenticated UID available.');
        return null;
      }

      const userDocRef = doc(db, 'users', targetUid);
      const docSnap = await getDoc(userDocRef);

      if (docSnap.exists()) {
        return docSnap.data() as UserProfile;
      }

      // Profile does not exist yet, create minimal profile
      const currentUser = getCurrentUser();
      const isAnonymous = currentUser?.isAnonymous ?? true;
      const accountType: 'guest' | 'user' = isAnonymous ? 'guest' : 'user';

      const newProfile: UserProfile = {
        uid: targetUid,
        accountType,
        createdAt: serverTimestamp(),
      };

      await setDoc(userDocRef, newProfile);
      return newProfile;
    } catch (error: any) {
      console.warn('[UserService] Error ensuring user profile in Firestore:', error?.message || error);
      // Return null so network or database errors do not crash the application
      return null;
    } finally {
      profileInFlightPromise = null;
    }
  })();

  return profileInFlightPromise;
}

/**
 * Retrieve user profile from Firestore by UID, or null if it does not exist or error occurs.
 */
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const userDocRef = doc(db, 'users', uid);
    const docSnap = await getDoc(userDocRef);
    if (docSnap.exists()) {
      return docSnap.data() as UserProfile;
    }
    return null;
  } catch (error: any) {
    console.warn('[UserService] Error fetching user profile:', error?.message || error);
    return null;
  }
}
