import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import Constants from 'expo-constants';

// Your web app's Firebase configuration
const extra = Constants.expoConfig?.extra || {};
const firebaseConfig = {
  apiKey: "AIzaSyC7yrjEHlSmjMo5Xhr2-fg6UAiqVa2XQaQ",
  authDomain: "universal-fast-food.firebaseapp.com",
  projectId: "universal-fast-food",
  storageBucket: "universal-fast-food.appspot.com",
  messagingSenderId: "387396870574",
  appId: "1:387396870574:android:cec0dc56cbd27e8e44683f"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app; 