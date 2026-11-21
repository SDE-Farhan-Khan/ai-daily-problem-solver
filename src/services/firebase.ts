import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';

/**
 * Firebase configuration for ai-daily-problem-solver-dev
 * Direct configuration from Firebase Console
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyA6T-hKXwjVpZ7-ZPRwoPNx9Rd7r992kZQ',
  authDomain: 'ai-daily-problem-solver-dev.firebaseapp.com',
  projectId: 'ai-daily-problem-solver-dev',
  storageBucket: 'ai-daily-problem-solver-dev.firebasestorage.app',
  messagingSenderId: '440342328499',
  appId: '1:440342328499:web:f7bb29a0a37996e2f12cc6',
};

/**
 * Initialize Firebase application instance.
 * Checks getApps() to prevent duplicate initialization during React Native Fast Refresh / Hot Reload.
 */
export const app: FirebaseApp = getApps().length === 0
  ? initializeApp(firebaseConfig)
  : getApp();

/**
 * Initialize Cloud Firestore instance for database operations.
 */
export const db: Firestore = getFirestore(app);

export default app;
