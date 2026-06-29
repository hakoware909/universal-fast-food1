"use client";
import { useEffect, useState } from "react";
import { doc, getDoc, DocumentData, updateDoc } from "firebase/firestore";
import { db } from "@/config/firebase";
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

interface OrderItem {
    productId: string;
    quantity: number;
    price: number;
    name?: string;
}

interface Order extends DocumentData {
    id: string;
    customerId: string;
    merchantId: string;
    items: OrderItem[];
    totalAmount: number;
    status: string;
    createdAt: any;
}

interface User extends DocumentData {
    displayName?: string;
}

interface Merchant extends DocumentData {
    merchantDetails?: {
        businessName: string;
    };
}

const ORDER_STATUSES = ['processing', 'confirmed', 'preparing', 'delivering', 'completed', 'cancelled'];

export default function OrderDetailsPage() {
    const params = useParams();
    const orderId = params.id as string;
    const router = useRouter();

    const [order, setOrder] = useState<Order | null>(null);
    const [customerName, setCustomerName] = useState<string | null>(null);
    const [merchantName, setMerchantName] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [currentStatus, setCurrentStatus] = useState<string>('');
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

    useEffect(() => {
        const fetchOrderDetails = async () => {
            if (!orderId) {
                setError("Order ID is missing.");
                setLoading(false);
                return;
            }

            setLoading(true);
            setError("");

            try {
                // Fetch Order
                const orderDocRef = doc(db, "orders", orderId);
                const orderSnapshot = await getDoc(orderDocRef);

                if (!orderSnapshot.exists()) {
                    setError("Order not found.");
                    setLoading(false);
                    return;
                }

                const orderData = { id: orderSnapshot.id, ...orderSnapshot.data() } as Order;
                setOrder(orderData);
                setCurrentStatus(orderData.status);

                // Fetch Customer Name
                const customerDocRef = doc(db, "users", orderData.customerId);
                const customerSnapshot = await getDoc(customerDocRef);
                if (customerSnapshot.exists()) {
                    const userData = customerSnapshot.data() as User;
                    setCustomerName(userData.displayName || 'N/A');
                }

                // Fetch Merchant Name
                const merchantDocRef = doc(db, "merchants", orderData.merchantId);
                const merchantSnapshot = await getDoc(merchantDocRef);
                if (merchantSnapshot.exists()) {
                    const merchantData = merchantSnapshot.data() as Merchant;
                    setMerchantName(merchantData.merchantDetails?.businessName || 'N/A');
                }

            } catch (err: any) {
                setError("Failed to fetch order details.");
                console.error("Error fetching order details:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchOrderDetails();
    }, [orderId]);

    const handleStatusChange = async (newStatus: string) => {
        if (!orderId || !order || isUpdatingStatus) return;

        setIsUpdatingStatus(true);
        try {
            const orderDocRef = doc(db, "orders", orderId);
            await updateDoc(orderDocRef, {
                status: newStatus
            });
            setCurrentStatus(newStatus);
        } catch (err) {
            console.error("Error updating order status:", err);
        } finally {
            setIsUpdatingStatus(false);
        }
    };

    const formatDate = (timestamp: any) => {
        if (!timestamp) return "N/A";
        if (typeof timestamp.toDate === 'function') {
            return timestamp.toDate().toLocaleString();
        }
        return new Date(timestamp).toLocaleString();
    };

    if (loading) {
        return <div>Loading order details...</div>;
    }

    if (error) {
        return <div style={{ color: '#b91c1c' }}>Error: {error}</div>;
    }

    if (!order) {
        return <div>No order details available.</div>;
    }

    return (
        <div style={{ padding: 32, background: '#fff', minHeight: '100vh' }}>
             <button
                onClick={() => router.push('/dashboard/orders')}
                style={{
                  background: '#ef4444',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 6,
                  padding: '8px 18px',
                  fontWeight: 600,
                  fontSize: 16,
                  marginBottom: 24,
                  cursor: 'pointer',
                  boxShadow: '0 1px 4px rgba(220,38,38,0.08)',
                  transition: 'background 0.2s',
                }}
              >
                ← Back to Orders
              </button>
            <h1 style={{ color: "#b91c1c", fontSize: 24, fontWeight: 700, marginBottom: 24 }}>Order Details</h1>

            <div style={{ background: '#fff', borderRadius: 12, boxShadow: '0 2px 16px rgba(220,38,38,0.08)', padding: 24, marginBottom: 24 }}>
                <h2 style={{ color: "#ef4444", fontSize: 20, fontWeight: 600, marginBottom: 16 }}>Order Summary</h2>
                <p><strong>Order ID:</strong> {order.id}</p>
                 <p><strong>Customer Name:</strong> {customerName || 'N/A'}</p>
                 <p><strong>Merchant Name:</strong> {merchantName || 'N/A'}</p>
                 <p>
                    <strong>Status:</strong>
                    <select 
                        value={currentStatus}
                        onChange={(e) => handleStatusChange(e.target.value)}
                        disabled={isUpdatingStatus}
                        style={{
                            marginLeft: 8,
                            padding: '4px 8px',
                            borderRadius: 4,
                            border: '1px solid #ccc',
                            fontSize: 16,
                            cursor: isUpdatingStatus ? 'not-allowed' : 'pointer',
                        }}
                    >
                        {ORDER_STATUSES.map(status => (
                            <option key={status} value={status}>{status.charAt(0).toUpperCase() + status.slice(1)}</option>
                        ))}
                    </select>
                    {isUpdatingStatus && <span style={{ marginLeft: 8, fontSize: 14, color: '#666' }}>Updating...</span>}
                </p>
                <p><strong>Total Amount:</strong> ₱{order.totalAmount?.toFixed(2) || '0.00'}</p>
                <p><strong>Created At:</strong> {formatDate(order.createdAt)}</p>
            </div>

            <div style={{ background: '#fff', borderRadius: 12, boxShadow: '0 2px 16px rgba(220,38,38,0.08)', padding: 24 }}>
                <h2 style={{ color: "#ef4444", fontSize: 20, fontWeight: 600, marginBottom: 16 }}>Ordered Products</h2>
                <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
                    <thead>
                        <tr style={{ background: '#f5f5f5' }}>
                            <th style={{ padding: 10, textAlign: 'left', fontWeight: 600 }}>Item Name</th>
                            <th style={{ padding: 10, textAlign: 'left', fontWeight: 600 }}>Quantity</th>
                            <th style={{ padding: 10, textAlign: 'left', fontWeight: 600 }}>Price</th>
                        </tr>
                    </thead>
                    <tbody>
                        {order.items.map((item, index) => (
                            <tr key={index} style={{ borderBottom: '1px solid #eee' }}>
                                <td style={{ padding: 10 }}>{item.name || item.productId}</td>
                                <td style={{ padding: 10 }}>{item.quantity}</td>
                                <td style={{ padding: 10 }}>₱{item.price?.toFixed(2) || 'N/A'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
} 