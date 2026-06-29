export type UserRole = 'customer' | 'merchant' | 'admin';

export interface User {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: Date;
  isApproved?: boolean; // For merchants
  merchantDetails?: {
    businessName: string;
    address: string;
    phone: string;
    description?: string;
  };
}

export interface Product {
  id: string;
  merchantId: string;
  name: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string;
  isAvailable: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Order {
  id: string;
  customerId: string;
  merchantId: string;
  items: {
    productId: string;
    quantity: number;
    price: number;
  }[];
  totalAmount: number;
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'delivered' | 'cancelled';
  createdAt: Date;
  updatedAt: Date;
  deliveryAddress: string;
  paymentStatus: 'pending' | 'paid' | 'failed';
  paymentMethod: string;
} 