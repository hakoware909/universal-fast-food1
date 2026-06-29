"use client";
import { useEffect, useState } from "react";
import { collection, getDocs, orderBy, query, DocumentData } from "firebase/firestore";
import { db } from "@/config/firebase";
import { useRouter } from 'next/navigation';
import { softDeleteProduct } from "@/config/firebase";

interface Product {
  id: string;
  merchantId: string;
  name: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string;
  isAvailable: boolean;
  createdAt: any; // Use a more specific type if available, like Timestamp
  updatedAt: any; // Use a more specific type if available, like Timestamp
  isDeleted?: boolean; // Add isDeleted field
}

interface MerchantData extends DocumentData {
    merchantDetails: {
        businessName: string;
    };
}

export default function ProductsPage() {
  const [products, setProducts] = useState<(Product & { merchantName?: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [merchants, setMerchants] = useState<Record<string, string>>({}); // Map merchant ID to name
  const router = useRouter();

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError("");
      try {
        // Fetch all merchants to create a mapping from ID to name
        const merchantsCollection = collection(db, "merchants");
        const merchantSnapshot = await getDocs(merchantsCollection);
        const merchantMap: Record<string, string> = {};
        merchantSnapshot.docs.forEach(doc => {
            const data = doc.data() as MerchantData;
            merchantMap[doc.id] = data.merchantDetails?.businessName || 'Unknown Merchant';
        });
        setMerchants(merchantMap);

        // Fetch all products, ordered by creation date
        const productsCollection = collection(db, "products");
        const q = query(productsCollection, orderBy("createdAt", "desc"));
        const querySnapshot = await getDocs(q);
        
        const productsData = querySnapshot.docs.map(doc => {
          const data = doc.data() as Product;
          return {
            id: doc.id,
            merchantId: data.merchantId,
            name: data.name,
            description: data.description,
            price: data.price,
            category: data.category,
            imageUrl: data.imageUrl,
            isAvailable: data.isAvailable,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
            // Add merchant name based on the map
            merchantName: merchantMap[data.merchantId] || 'Unknown Merchant',
            isDeleted: data.isDeleted || false, // Map isDeleted, default to false
          };
        });
        // Filter out soft-deleted products
        setProducts(productsData.filter(product => !product.isDeleted));
      } catch (err: any) {
        setError("Failed to fetch data.");
        console.error("Error fetching data:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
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

  const handleDeleteProduct = async (productId: string) => {
    const isConfirmed = confirm('Are you sure you want to delete this product? This action cannot be undone.');
    if (!isConfirmed) return;

    try {
      // Assuming softDeleteProduct is available from firebase config
      await softDeleteProduct(productId);
      // Update local state to remove the product from the table
      setProducts(products.filter(product => product.id !== productId));
      alert('Product deleted successfully!');
    } catch (error: any) {
      console.error('Error deleting product:', error);
      alert(`Failed to delete product: ${error.message || 'Unknown error'}`);
    }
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
      <h1 style={{ color: "#b91c1c", fontSize: 24, fontWeight: 700, marginBottom: 24 }}>Products</h1>
      {loading ? (
        <div>Loading products...</div>
      ) : error ? (
        <div style={{ color: '#b91c1c' }}>{error}</div>
      ) : (
        <div style={{ overflowX: 'auto', background: '#fff', borderRadius: 12, boxShadow: '0 2px 16px rgba(220,38,38,0.08)' }}>
          <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: 0, minWidth: 1000 }}>
            <thead>
              <tr style={{ background: "#ef4444" }}>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left', borderTopLeftRadius: 12 }}>Product ID</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Merchant Name</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Name</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Description</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Price</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Category</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Image</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Available</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Created At</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left', borderTopRightRadius: 12 }}>Updated At</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left', borderTopRightRadius: 12 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product, idx) => (
                <tr key={product.id} style={{ background: idx % 2 === 0 ? '#fff' : '#fff5f5' }}>
                  <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>{product.id}</td>
                  <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>{product.merchantName || product.merchantId}</td>
                  <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>{product.name}</td>
                  <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>{product.description}</td>
                  <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>₱{product.price.toFixed(2)}</td>
                  <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>{product.category}</td>
                  <td style={{ padding: 12 }}>
                    {product.imageUrl ? (
                      <img src={product.imageUrl} alt={product.name} style={{ width: 50, height: 50, objectFit: 'cover' }} />
                    ) : (
                      'No Image'
                    )}
                  </td>
                  <td style={{ padding: 12, color: product.isAvailable ? '#16a34a' : '#b91c1c', fontWeight: 500 }}>{product.isAvailable ? 'Yes' : 'No'}</td>
                  <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>{formatDate(product.createdAt)}</td>
                  <td style={{ padding: 12, color: '#222', fontWeight: 500 }}>{formatDate(product.updatedAt)}</td>
                  <td style={{ padding: 12 }}>
                    <button
                      onClick={() => handleDeleteProduct(product.id)}
                      style={{
                        background: '#ef4444',
                        color: '#fff',
                        border: 'none',
                        borderRadius: 4,
                        padding: '6px 12px',
                        cursor: 'pointer',
                        fontSize: 14,
                      }}
                    >
                      Delete
                    </button>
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