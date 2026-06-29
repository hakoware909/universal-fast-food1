import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import Constants from 'expo-constants';

// Your web app's Firebase configuration
const extra = Constants.expoConfig?.extra || {};
const firebaseConfig = {
  apiKey: extra.EXPO_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: extra.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: extra.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '',
  storageBucket: extra.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: extra.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: extra.EXPO_PUBLIC_FIREBASE_APP_ID || ''
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app; 