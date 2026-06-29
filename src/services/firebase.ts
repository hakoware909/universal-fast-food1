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
  getDocs,
  updateDoc,
  query,
  where,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db, storage } from '../config/firebase';
import { User, Product, Order, UserRole } from '../types/firebase';

// Authentication
export const registerUser = async (
  email: string,
  password: string,
  displayName: string,
  role: UserRole,
  merchantDetails?: User['merchantDetails'],
  phone?: string
) => {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;

  const userData: User = {
    uid: user.uid,
    email,
    displayName,
    role,
    createdAt: new Date(),
    isApproved: role === 'merchant' ? false : true,
    ...(merchantDetails && { merchantDetails }),
    ...(phone && { phone }),
  };

  await setDoc(doc(db, 'users', user.uid), userData);
  return userData;
};

export const loginUser = async (email: string, password: string) => {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;
  const userDoc = await getDoc(doc(db, 'users', user.uid));
  return userDoc.data() as User;
};

export const logoutUser = () => signOut(auth);

// Products
export const addProduct = async (product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => {
  const productRef = doc(collection(db, 'products'));
  const newProduct: Product = {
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

// Orders
export const createOrder = async (order: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>) => {
  const orderRef = doc(collection(db, 'orders'));
  const newOrder: Order = {
    ...order,
    id: orderRef.id,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  await setDoc(orderRef, newOrder);
  return newOrder;
};

export const updateOrderStatus = async (orderId: string, status: Order['status']) => {
  const orderRef = doc(db, 'orders', orderId);
  await updateDoc(orderRef, {
    status,
    updatedAt: new Date(),
  });
};

// Merchant Approval
export const approveMerchant = async (merchantId: string) => {
  const userRef = doc(db, 'users', merchantId);
  await updateDoc(userRef, {
    isApproved: true,
  });
};

// Image Upload
export const uploadImage = async (file: Blob, path: string) => {
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
};

export const getAllMerchants = async () => {
  const q = query(collection(db, 'merchants'), where('isApproved', '==', true));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}; 