"use client";
import { useEffect, useState } from "react";
import { collection, getDocs, updateDoc, doc } from "firebase/firestore";
import { db } from "@/config/firebase";
import { useRouter } from 'next/navigation';

interface Merchant {
  id: string;
  displayName?: string;
  email?: string;
  isApproved?: boolean;
  merchantDetails?: {
    businessName?: string;
    address?: string;
    phone?: string;
    description?: string;
  };
  isRestricted?: boolean;
  isDeleted?: boolean;
}

export default function MerchantsPage() {
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [approving, setApproving] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const fetchMerchants = async () => {
      setLoading(true);
      setError("");
      try {
        const querySnapshot = await getDocs(collection(db, "merchants"));
        const merchantsData: Merchant[] = querySnapshot.docs.map(doc => ({ ...doc.data() as Merchant, id: doc.id }));
        setMerchants(merchantsData);
      } catch (err: any) {
        setError("Failed to fetch merchants.");
      } finally {
        setLoading(false);
      }
    };
    fetchMerchants();
  }, []);

  const handleApprove = async (merchantId: string) => {
    setApproving(merchantId);
    try {
      await updateDoc(doc(db, "merchants", merchantId), { isApproved: true });
      setMerchants(prev => prev.map(m => m.id === merchantId ? { ...m, isApproved: true } : m));
    } catch (err) {
      alert("Failed to approve merchant.");
    } finally {
      setApproving(null);
    }
  };

  const handleRestrictMerchant = async (merchant: Merchant) => {
    const confirmRestrict = confirm(`Are you sure you want to ${merchant.isRestricted ? 'unrestrict' : 'restrict'} merchant ${merchant.displayName || merchant.merchantDetails?.businessName || merchant.email}?`);
    if (!confirmRestrict) return;

    setActionLoading(merchant.id);
    setActionError(null);
    try {
      const merchantRef = doc(db, "merchants", merchant.id);
      await updateDoc(merchantRef, {
        isRestricted: !merchant.isRestricted,
      });

      setMerchants(prevMerchants =>
        prevMerchants.map(m =>
          m.id === merchant.id ? { ...m, isRestricted: !m.isRestricted } : m
        )
      );
      setActionLoading(null);
    } catch (err) {
      console.error('Error updating merchant restriction:', err);
      setActionError(`Failed to ${merchant.isRestricted ? 'unrestrict' : 'restrict'} merchant.`);
      setActionLoading(null);
    }
  };

  const handleDeleteMerchant = async (merchant: Merchant) => {
    const confirmDelete = confirm(`Are you sure you want to delete merchant ${merchant.displayName || merchant.merchantDetails?.businessName || merchant.email}? This action cannot be undone.`);
    if (!confirmDelete) return;

    setActionLoading(merchant.id);
    setActionError(null);
    try {
      const merchantRef = doc(db, "merchants", merchant.id);
      await updateDoc(merchantRef, {
        isDeleted: true,
        isRestricted: true,
      });

      setMerchants(prevMerchants => prevMerchants.filter(m => m.id !== merchant.id));
      setActionLoading(null);
    } catch (err) {
      console.error('Error deleting merchant:', err);
      setActionError('Failed to delete merchant.');
      setActionLoading(null);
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
      <h1 style={{ color: "#b91c1c", fontSize: 24, fontWeight: 700, marginBottom: 24 }}>Merchants</h1>
      {loading ? (
        <div>Loading merchants...</div>
      ) : error ? (
        <div style={{ color: '#b91c1c' }}>{error}</div>
      ) : (
        <div style={{ overflowX: 'auto', background: '#fff', borderRadius: 12, boxShadow: '0 2px 16px rgba(220,38,38,0.08)' }}>
          <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: 0, minWidth: 800 }}>
            <thead>
              <tr style={{ background: "#ef4444" }}>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left', borderTopLeftRadius: 12 }}>Name</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Email</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Business Name</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Phone</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Status</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left', borderTopRightRadius: 12 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {merchants.map((merchant, idx) => (
                <tr key={merchant.id} style={{ background: idx % 2 === 0 ? '#fff' : '#fff5f5' }}>
                  <td style={{ padding: 12, color: (merchant.isRestricted || merchant.isDeleted) ? '#aaa' : '#111', fontWeight: 500 }}>{merchant.displayName || '-'}</td>
                  <td style={{ padding: 12, color: (merchant.isRestricted || merchant.isDeleted) ? '#aaa' : '#111', fontWeight: 500 }}>{merchant.email || '-'}</td>
                  <td style={{ padding: 12, color: (merchant.isRestricted || merchant.isDeleted) ? '#aaa' : '#111', fontWeight: 500 }}>{merchant.merchantDetails?.businessName || '-'}</td>
                  <td style={{ padding: 12, color: (merchant.isRestricted || merchant.isDeleted) ? '#aaa' : '#111', fontWeight: 500 }}>{merchant.merchantDetails?.phone || '-'}</td>
                  <td style={{ padding: 12, color: merchant.isApproved ? '#16a34a' : '#b91c1c', fontWeight: 600 }}>
                    {merchant.isApproved ? 'Approved' : 'Pending'}
                  </td>
                  <td style={{ padding: 12 }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {!merchant.isApproved && !merchant.isDeleted && !merchant.isRestricted ? (
                        <button
                          onClick={() => handleApprove(merchant.id)}
                          disabled={approving === merchant.id}
                          style={{
                            background: '#10b981',
                            color: '#fff',
                            border: 'none',
                            borderRadius: 6,
                            padding: '6px 14px',
                            fontWeight: 600,
                            fontSize: 14,
                            cursor: approving === merchant.id ? 'not-allowed' : 'pointer',
                            opacity: approving === merchant.id ? 0.6 : 1,
                            transition: 'background 0.2s',
                          }}
                        >
                          {approving === merchant.id ? 'Approving...' : 'Approve'}
                        </button>
                      ) : null}

                      {!merchant.hasOwnProperty('isDeleted') || !merchant.isDeleted ? (
                        <button
                          onClick={() => handleRestrictMerchant(merchant)}
                          disabled={actionLoading === merchant.id}
                          style={{
                            background: merchant.isRestricted ? '#6b7280' : '#ff9800',
                            color: '#fff',
                            border: 'none',
                            borderRadius: 6,
                            padding: '6px 14px',
                            fontWeight: 600,
                            fontSize: 14,
                            cursor: (actionLoading === merchant.id) ? 'not-allowed' : 'pointer',
                            opacity: (actionLoading === merchant.id) ? 0.6 : 1,
                            transition: 'background 0.2s',
                          }}
                        >
                          {actionLoading === merchant.id ? (merchant.isRestricted ? 'Unrestricting...' : 'Restricting...') : (merchant.isRestricted ? 'Unrestrict' : 'Restrict')}
                        </button>
                      ) : null}

                      {!merchant.hasOwnProperty('isDeleted') || !merchant.isDeleted ? (
                        <button
                          onClick={() => handleDeleteMerchant(merchant)}
                          disabled={actionLoading === merchant.id}
                          style={{
                            background: '#ef4444',
                            color: '#fff',
                            border: 'none',
                            borderRadius: 6,
                            padding: '6px 14px',
                            fontWeight: 600,
                            fontSize: 14,
                            cursor: (actionLoading === merchant.id) ? 'not-allowed' : 'pointer',
                            opacity: (actionLoading === merchant.id) ? 0.6 : 1,
                            transition: 'background 0.2s',
                          }}
                        >
                          {actionLoading === merchant.id ? 'Deleting...' : 'Delete'}
                        </button>
                      ) : (
                        <span style={{ color: '#ef4444', fontWeight: 600, fontSize: 14 }}>Deleted</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {actionError && <div style={{ color: '#b91c1c', marginTop: 20, whiteSpace: 'pre-wrap' }}>{actionError}</div>}
    </div>
  );
} 