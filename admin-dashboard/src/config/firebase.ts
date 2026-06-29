import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, updateDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyC7yrjEHlSmjMo5Xhr2-fg6UAiqVa2XQaQ",
  authDomain: "universal-fast-food.firebaseapp.com",
  projectId: "universal-fast-food",
  storageBucket: "universal-fast-food.appspot.com",
  messagingSenderId: "387396870574",
  appId: "1:387396870574:android:cec0dc56cbd27e8e44683f"
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

export const softDeleteProduct = async (productId: string) => {
  const productRef = doc(db, 'products', productId);
  await updateDoc(productRef, {
    isDeleted: true,
    updatedAt: new Date(),
  });
}; 