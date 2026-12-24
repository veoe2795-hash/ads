// Single source of truth for Klik Ads client-side Firebase configuration.
// To connect a different Firebase project later, ONLY update `firebaseConfig`
// (and `FIRESTORE_DATABASE_ID` if you use a named database instead of "(default)")
// in this file — or set the matching `VITE_FIREBASE_*` environment variables.
//
// NOTE: Only public Firebase Web App config values belong here.
// NEVER put private server secrets, service account JSON, or API secrets in frontend code.

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDck9zxdFozqO--exfrJEbqoHWzvfhSA0M',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'klik-ads-ba7cc.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'klik-ads-ba7cc',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'klik-ads-ba7cc.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '554005294127',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:554005294127:web:c35e6fed8d3601da65eada',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-1V434J42HY',
};

// Leave empty to use the standard "(default)" Cloud Firestore database.
export const FIRESTORE_DATABASE_ID = import.meta.env.VITE_FIREBASE_DATABASE_ID || '';

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

// Initialize Firebase App
export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Initialize Firebase Authentication
export const auth = getAuth(app);

// Initialize Cloud Firestore
export const db = FIRESTORE_DATABASE_ID
  ? getFirestore(app, FIRESTORE_DATABASE_ID)
  : getFirestore(app);

export const googleProvider = new GoogleAuthProvider();

/**
 * Performs a real server round-trip against Cloud Firestore to verify connectivity.
 * Never returns a fake success status; surfaces the actual error code/message on failure.
 * @returns {Promise<{ connected: boolean; projectId: string; databaseId: string; errorCode?: string; errorMessage?: string }>}
 */
export async function checkFirestoreConnection() {
  const databaseLabel = FIRESTORE_DATABASE_ID || '(default)';
  try {
    await getDocFromServer(doc(db, 'publicSettings', 'site'));
    return {
      connected: true,
      projectId: FIREBASE_PROJECT_ID,
      databaseId: databaseLabel,
    };
  } catch (error) {
    const err = /** @type {{ code?: string; message?: string }} */ (error || {});
    const errorCode = typeof err.code === 'string' ? err.code : 'unknown';
    const errorMessage =
      error instanceof Error ? error.message : String(error || 'Unable to reach Cloud Firestore.');
    return {
      connected: false,
      projectId: FIREBASE_PROJECT_ID,
      databaseId: databaseLabel,
      errorCode,
      errorMessage,
    };
  }
}
