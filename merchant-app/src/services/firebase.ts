import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  query,
  where,
  orderBy,
  getDocs,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';

interface Product {
    id: string;
    name: string;
    description: string;
    price: number;
    category: string;
    image: string; // This might be imageUrl in Firestore
    isAvailable: boolean;
    isDeleted?: boolean;
}

export interface MerchantUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'merchant';
  createdAt: Date;
  isApproved: boolean;
  merchantDetails: {
    businessName: string;
    address: string;
    phone: string;
    description?: string;
  };
}

export const registerMerchant = async (
  email: string,
  password: string,
  displayName: string,
  merchantDetails: MerchantUser['merchantDetails']
) => {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;

  const userData: MerchantUser = {
    uid: user.uid,
    email,
    displayName,
    role: 'merchant',
    createdAt: new Date(),
    isApproved: false,
    merchantDetails,
  };

  await setDoc(doc(db, 'merchants', user.uid), userData);
  return userData;
};

export const loginMerchant = async (email: string, password: string) => {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;
  const userDoc = await getDoc(doc(db, 'merchants', user.uid));
  const userData = userDoc.data() as MerchantUser;

  if (userData.role !== 'merchant') {
    await signOut(auth);
    throw new Error('This account is not registered as a merchant');
  }

  if (!userData.isApproved) {
    await signOut(auth);
    throw new Error('Your merchant account is pending approval');
  }

  return userData;
};

export const logoutMerchant = () => signOut(auth);

export const getMerchantProfile = async (uid: string) => {
  const userDoc = await getDoc(doc(db, 'merchants', uid));
  const userData = userDoc.data() as MerchantUser;
  
  if (userData.role !== 'merchant') {
    throw new Error('This account is not registered as a merchant');
  }
  
  return userData;
};

export const updateMerchantProfile = async (
  uid: string,
  updates: Partial<MerchantUser['merchantDetails']>
) => {
  const userRef = doc(db, 'merchants', uid);
  await updateDoc(userRef, {
    merchantDetails: updates,
  });
};

// Products
export const addProduct = async (product: any) => {
  const productRef = doc(collection(db, 'products'));
  const newProduct = {
    ...product,
    id: productRef.id,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  await setDoc(productRef, newProduct);
  return newProduct;
};

export const getMerchantProducts = async (merchantId: string) => {
  const q = query(
    collection(db, 'products'),
    where('merchantId', '==', merchantId),
    orderBy('createdAt', 'desc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => doc.data() as Product);
};

export const updateProduct = async (productId: string, updates: any) => {
  const productRef = doc(db, 'products', productId);
  await updateDoc(productRef, {
    ...updates,
    updatedAt: new Date(),
  });
};

export const softDeleteProduct = async (productId: string) => {
  const productRef = doc(db, 'products', productId);
  await updateDoc(productRef, {
    isDeleted: true,
    updatedAt: new Date(),
  });
}; 