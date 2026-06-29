"use client";
import { useEffect, useState } from "react";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "@/config/firebase"; // Assuming firebase config is here
import { useRouter } from 'next/navigation';

// Reuse the Order interface from the orders list page
interface Order {
  id: string;
  customerId: string;
  merchantId: string;
  items: {
    productId: string;
    quantity: number;
    price: number;
    name?: string;
  }[];
  totalAmount: number;
  status: string;
  createdAt: any;
  deliveryAddress: { 
    instructions?: string;
    state?: string;
    city?: string;
    street?: string;
    zipCode?: string;
  } | string;
  paymentMethod: { 
    id: string;
    type: string;
    isDefault: boolean;
  } | string;
}

export default function OrderDetailsPage({ params }: { params: { id: string } }) {
  const { id } = params; // Get the order ID from the URL
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();

  // Add state for editing status
  const [editingStatus, setEditingStatus] = useState(false);
  const [currentStatus, setCurrentStatus] = useState('');
  const [updateLoading, setUpdateLoading] = useState(false);
  const [updateError, setUpdateError] = useState('');

  // Add state for customer and merchant names
  const [customerName, setCustomerName] = useState('Loading...');
  const [merchantName, setMerchantName] = useState('Loading...');

  // Define possible statuses
  const STATUS_OPTIONS = [
    'Pending',
    'Processing',
    'Ready for Pickup',
    'Out for Delivery',
    'Delivered',
    'Cancelled',
  ];

  useEffect(() => {
    console.log('useEffect triggered. Order ID:', id);
    const fetchOrder = async () => {
      setLoading(true);
      setError("");
      console.log('Fetching order with ID:', id);
      try {
        const orderRef = doc(db, "orders", id);
        const orderSnap = await getDoc(orderRef);

        if (orderSnap.exists()) {
          console.log('Order found:', orderSnap.data());
          const orderData = { id: orderSnap.id, ...orderSnap.data() } as Order;
          setOrder(orderData);
          // Initialize currentStatus with fetched order status
          setCurrentStatus(orderData.status);

          // Fetch customer details
          if (orderData.customerId) {
            const customerRef = doc(db, "users", orderData.customerId);
            const customerSnap = await getDoc(customerRef);
            if (customerSnap.exists()) {
              const customerData = customerSnap.data();
              setCustomerName(customerData.displayName || customerData.email || 'Unknown Customer');
            } else {
              setCustomerName('Customer Not Found');
            }
          } else {
            setCustomerName('No Customer ID');
          }

          // Fetch merchant details
          if (orderData.merchantId) {
             const merchantRef = doc(db, "merchants", orderData.merchantId);
             const merchantSnap = await getDoc(merchantRef);
             if (merchantSnap.exists()) {
               const merchantData = merchantSnap.data();
               setMerchantName(merchantData.displayName || merchantData.businessName || merchantData.name || 'Unknown Merchant');
             } else {
               setMerchantName('Merchant Not Found');
             }
          } else {
             setMerchantName('No Merchant ID');
          }

        } else {
          console.warn('Order not found with ID:', id);
          setError("Order not found.");
        }
      } catch (err: any) {
        console.error('Error fetching order:', err);
        setError("Failed to fetch order details.");
      } finally {
        console.log('Fetch order finished. Setting loading to false.');
        setLoading(false);
      }
    };

    if (id) {
      fetchOrder();
    } else {
        console.log('Order ID is not available.');
        setLoading(false);
        setError("Order ID not provided.");
    }
  }, [id]);

   const formatDate = (timestamp: any) => {
    if (!timestamp) return "N/A";
    if (typeof timestamp.toDate === 'function') {
      return timestamp.toDate().toLocaleString();
    }
    return new Date(timestamp).toLocaleString();
  };

  // Function to handle status update
  const handleUpdateStatus = async () => {
    if (!order) return;
    setUpdateLoading(true);
    setUpdateError('');
    try {
      const orderRef = doc(db, "orders", order.id);
      await updateDoc(orderRef, {
        status: currentStatus,
        updatedAt: new Date(), // Add an updatedAt timestamp
      });
      setOrder(prevOrder => prevOrder ? { ...prevOrder, status: currentStatus } : null);
      setEditingStatus(false);
      setUpdateLoading(false);
    } catch (err: any) {
      setUpdateError("Failed to update status.");
      console.error("Error updating status:", err);
      setUpdateLoading(false);
    }
  };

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
            ← Back to Orders List
          </button>
      <h1 style={{ color: "#b91c1c", fontSize: 24, fontWeight: 700, marginBottom: 24 }}>Order Details</h1>
      {loading ? (
        <div>Loading order details...</div>
      ) : error ? (
        <div style={{ color: '#b91c1c', whiteSpace: 'pre-wrap' }}>{error}</div>
      ) : order ? (
        <div style={{ background: '#fff', borderRadius: 12, boxShadow: '0 2px 16px rgba(220,38,38,0.08)', padding: 24 }}>
          <p style={{ color: '#222' }}><strong>Order ID:</strong> {order.id}</p>
          <p style={{ color: '#222' }}><strong>Customer:</strong> {customerName}</p>
          <p style={{ color: '#222' }}><strong>Merchant:</strong> {merchantName}</p>
          <p style={{ color: '#222' }}><strong>Total Amount:</strong> ₱{order.totalAmount?.toFixed(2) || '0.00'}</p>
          <p style={{ color: '#222' }}><strong>Status:</strong> {order.status}</p>
          <p style={{ color: '#222' }}><strong>Created At:</strong> {formatDate(order.createdAt)}</p>

          <h2 style={{ color: "#b91c1c", fontSize: 20, fontWeight: 600, marginTop: 20, marginBottom: 10 }}>Items</h2>
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {order.items.map((item, itemIdx) => (
              <li key={itemIdx} style={{ marginBottom: 5, color: '#222' }}>
                {item.quantity} x {item.name || item.productId} (₱{item.price?.toFixed(2) || 'N/A'})
              </li>
            ))}
          </ul>

           <h2 style={{ color: "#b91c1c", fontSize: 20, fontWeight: 600, marginTop: 20, marginBottom: 10 }}>Delivery Address</h2>
           {typeof order.deliveryAddress === 'object' ? (
              <>
                {order.deliveryAddress.street && <p style={{ color: '#222' }}>{order.deliveryAddress.street}</p>}
                {order.deliveryAddress.city && <p style={{ color: '#222' }}>{order.deliveryAddress.city}</p>}
                {order.deliveryAddress.state && <p style={{ color: '#222' }}>{order.deliveryAddress.state}</p>}
                {order.deliveryAddress.zipCode && <p style={{ color: '#222' }}>{order.deliveryAddress.zipCode}</p>}
                {order.deliveryAddress.instructions && <p style={{ color: '#222' }}><em>Instructions: {order.deliveryAddress.instructions}</em></p>}
              </>
            ) : (
              <p style={{ color: '#222' }}>{order.deliveryAddress || 'N/A'}</p>
            )}

          <h2 style={{ color: "#b91c1c", fontSize: 20, fontWeight: 600, marginTop: 20, marginBottom: 10 }}>Payment Method</h2>
           {typeof order.paymentMethod === 'object' ? (
               <p style={{ color: '#222' }}>{order.paymentMethod.type || 'N/A'}</p>
            ) : (
               <p style={{ color: '#222' }}>{order.paymentMethod || 'N/A'}</p>
            )}

          {/* Status Update Section */}
          <div style={{ marginTop: 20 }}>
            {editingStatus ? (
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <select
                  value={currentStatus}
                  onChange={(e) => setCurrentStatus(e.target.value)}
                  style={{ padding: 8, marginRight: 10, borderRadius: 4, border: '1px solid #ccc' }}
                  disabled={updateLoading}
                >
                  {STATUS_OPTIONS.map(status => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
                <button
                  onClick={handleUpdateStatus}
                  style={{
                    background: '#b91c1c',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 6,
                    padding: '8px 16px',
                    fontWeight: 600,
                    cursor: updateLoading ? 'not-allowed' : 'pointer',
                    opacity: updateLoading ? 0.6 : 1,
                    transition: 'background 0.2s',
                  }}
                  disabled={updateLoading}
                >
                  {updateLoading ? 'Saving...' : 'Save Status'}
                </button>
                 <button
                  onClick={() => {
                    setEditingStatus(false);
                    setCurrentStatus(order.status); // Revert changes on cancel
                  }}
                  style={{
                    background: '#ccc',
                    color: '#333',
                    border: 'none',
                    borderRadius: 6,
                    padding: '8px 16px',
                    fontWeight: 600,
                    cursor: updateLoading ? 'not-allowed' : 'pointer',
                     opacity: updateLoading ? 0.6 : 1,
                     marginLeft: 10
                  }}
                   disabled={updateLoading}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setEditingStatus(true)}
                 style={{
                  background: '#ef4444',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 6,
                  padding: '8px 16px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'background 0.2s',
                }}
              >
                Change Status
              </button>
            )}
            {updateError && <div style={{ color: '#b91c1c', marginTop: 10, whiteSpace: 'pre-wrap' }}>{updateError}</div>}
          </div>
          {/* End Status Update Section */}

        </div>
      ) : null}
    </div>
  );
} 