"use client";
import { useEffect, useState } from "react";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { db } from "@/config/firebase";
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Order {
  id: string;
  customerId: string;
  merchantId: string;
  items: {
    productId: string;
    quantity: number;
    price: number;
    name?: string; // Added name for easier display
  }[];
  totalAmount: number;
  status: string;
  createdAt: any; // Use a more specific type if available, like Timestamp
  deliveryAddress: { // Updated to match the object structure
    instructions?: string;
    state?: string;
    city?: string;
    street?: string;
    zipCode?: string;
  } | string; // Allow for string fallback if structure is inconsistent
  paymentMethod: { // Updated to match the object structure
    id: string;
    type: string;
    isDefault: boolean;
  } | string; // Allow for string fallback if structure is inconsistent
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    const fetchOrders = async () => {
      setLoading(true);
      setError("");
      try {
        // Fetch all orders, ordered by creation date
        const ordersCollection = collection(db, "orders");
        const q = query(ordersCollection, orderBy("createdAt", "desc"));
        const querySnapshot = await getDocs(q);
        
        const ordersData: Order[] = querySnapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            customerId: data.customerId,
            merchantId: data.merchantId,
            items: data.items,
            totalAmount: data.totalAmount,
            status: data.status,
            createdAt: data.createdAt,
            deliveryAddress: data.deliveryAddress,
            paymentMethod: data.paymentMethod,
          } as Order;
        });
        setOrders(ordersData);
      } catch (err: any) {
        setError("Failed to fetch orders.");
        console.error("Error fetching orders:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, []);

  // Helper function to format timestamp (adjust based on your Timestamp type)
  const formatDate = (timestamp: any) => {
    if (!timestamp) return "N/A";
    // Assuming Firebase Timestamp object with toDate() method
    if (typeof timestamp.toDate === 'function') {
      return timestamp.toDate().toLocaleString();
    }
    // Fallback for other timestamp types
    return new Date(timestamp).toLocaleString();
  };

  return (
    <div style={{ padding: 32, background: '#fff', minHeight: '100vh' }}>
        <button
            onClick={() => router.push('/dashboard')}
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
            ← Back to Dashboard
          </button>
      <h1 style={{ color: "#b91c1c", fontSize: 24, fontWeight: 700, marginBottom: 24 }}>Orders</h1>
      {loading ? (
        <div>Loading orders...</div>
      ) : error ? (
        <div style={{ color: '#b91c1c' }}>{error}</div>
      ) : (
        <div style={{ overflowX: 'auto', background: '#fff', borderRadius: 12, boxShadow: '0 2px 16px rgba(220,38,38,0.08)' }}>
          <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: 0, minWidth: 1000 }}>
            <thead>
              <tr style={{ background: "#ef4444" }}>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left', borderTopLeftRadius: 12 }}>Order ID</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Customer ID</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Merchant ID</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Items</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Total Amount</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Status</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Created At</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Delivery Address</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left', borderTopRightRadius: 12 }}>Payment Method</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order, idx) => (
                <tr key={order.id} style={{ background: idx % 2 === 0 ? '#fff' : '#fff5f5' }}>
                  <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>
                    <Link href={`/dashboard/orders/${order.id}`} style={{ color: '#007bff', textDecoration: 'underline' }}>
                      {order.id}
                    </Link>
                  </td>
                  <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>{order.customerId}</td>
                   <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>{order.merchantId}</td>
                  <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>
                    {
                      order.items.map((item, itemIdx) => (
                        <div key={itemIdx}>{item.quantity} x {item.name || item.productId} ({item.price?.toFixed(2) || 'N/A'})</div>
                      ))
                    }
                  </td>
                  <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>₱{order.totalAmount?.toFixed(2) || '0.00'}</td>
                  <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>{order.status}</td>
                   <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>{formatDate(order.createdAt)}</td>
                   <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>
                    {typeof order.deliveryAddress === 'object' ? (
                      <>
                        {order.deliveryAddress.street && <div>{order.deliveryAddress.street}</div>}
                        {order.deliveryAddress.city && <div>{order.deliveryAddress.city}</div>}
                        {order.deliveryAddress.state && <div>{order.deliveryAddress.state}</div>}
                        {order.deliveryAddress.zipCode && <div>{order.deliveryAddress.zipCode}</div>}
                        {order.deliveryAddress.instructions && <div><em>({order.deliveryAddress.instructions})</em></div>}
                      </>
                    ) : (
                      order.deliveryAddress || 'N/A'
                    )}
                  </td>
                   <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>
                    {typeof order.paymentMethod === 'object' ? (
                        order.paymentMethod.type || 'N/A'
                    ) : (
                        order.paymentMethod || 'N/A'
                    )}
                   </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
} 