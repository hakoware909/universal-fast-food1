"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { collection, getDocs, Timestamp, doc, updateDoc } from "firebase/firestore";
import { db } from "@/config/firebase";

interface User {
  id: string;
  email?: string;
  displayName?: string;
  role?: string;
  createdAt?: Timestamp | { seconds: number; nanoseconds: number } | string;
  isRestricted?: boolean;
  isDeleted?: boolean;
}

interface Address {
  id: string;
  street?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  country?: string;
  label?: string;
  state?: string;
  zipCode?: string;
}

function formatDate(ts: any) {
  if (!ts) return "-";
  try {
    // Firestore Timestamp or {seconds, nanoseconds}
    const date = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
  } catch {
    return "-";
  }
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressLoading, setAddressLoading] = useState(false);
  const [addressError, setAddressError] = useState("");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const router = useRouter();

  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      setError("");
      try {
        const querySnapshot = await getDocs(collection(db, "users"));
        const usersData: User[] = querySnapshot.docs.map(doc => ({ ...doc.data() as User, id: doc.id }));
        setUsers(usersData);
      } catch (err: any) {
        setError("Failed to fetch users.");
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  const handleViewAddresses = async (user: User) => {
    setSelectedUser(user);
    setModalOpen(true);
    setAddresses([]);
    setAddressError("");
    setAddressLoading(true);
    try {
      const addressesSnapshot = await getDocs(collection(db, `users/${user.id}/addresses`));
      const addressesData: Address[] = addressesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setAddresses(addressesData);
    } catch (err) {
      setAddressError("Failed to fetch addresses.");
    } finally {
      setAddressLoading(false);
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    setAddresses([]);
    setSelectedUser(null);
    setAddressError("");
  };

  const handleRestrictUser = async (user: User) => {
    const confirmRestrict = confirm(`Are you sure you want to ${user.isRestricted ? 'unrestrict' : 'restrict'} user ${user.displayName || user.email}?`);
    if (!confirmRestrict) return;

    try {
      const userRef = doc(db, "users", user.id);
      await updateDoc(userRef, {
        isRestricted: !user.isRestricted,
      });

      setUsers(prevUsers =>
        prevUsers.map(u =>
          u.id === user.id ? { ...u, isRestricted: !u.isRestricted } : u
        )
      );
    } catch (err) {
      console.error('Error updating user restriction:', err);
      alert(`Failed to ${user.isRestricted ? 'unrestrict' : 'restrict'} user.`);
    }
  };

  const handleDeleteUser = async (user: User) => {
    const confirmDelete = confirm(`Are you sure you want to delete user ${user.displayName || user.email}? This action cannot be undone.`);
    if (!confirmDelete) return;

    try {
      const userRef = doc(db, "users", user.id);
      await updateDoc(userRef, {
        isDeleted: true,
        isRestricted: true,
      });

      setUsers(prevUsers => prevUsers.filter(u => u.id !== user.id));
    } catch (err) {
      console.error('Error deleting user:', err);
      alert('Failed to delete user.');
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
      <h1 style={{ color: "#b91c1c", fontSize: 24, fontWeight: 700, marginBottom: 24 }}>Users</h1>
      {loading ? (
        <div>Loading users...</div>
      ) : error ? (
        <div style={{ color: '#b91c1c' }}>{error}</div>
      ) : (
        <div style={{ overflowX: 'auto', background: '#fff', borderRadius: 12, boxShadow: '0 2px 16px rgba(220,38,38,0.08)' }}>
          <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: 0, minWidth: 700 }}>
            <thead>
              <tr style={{ background: "#ef4444" }}>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left', borderTopLeftRadius: 12 }}>Email</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Name</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Role</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Created</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left' }}>Addresses</th>
                <th style={{ padding: 14, color: "#fff", fontWeight: 700, textAlign: 'left', borderTopRightRadius: 12 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user, idx) => (
                <tr key={user.id} style={{ background: idx % 2 === 0 ? '#fff' : '#fff5f5' }}>
                  <td style={{ padding: 12, color: user.isRestricted ? '#aaa' : '#222', fontWeight: 500 }}>{user.email || '-'}</td>
                  <td style={{ padding: 12, color: user.isRestricted ? '#aaa' : '#222', fontWeight: 500 }}>{user.displayName || '-'}</td>
                  <td style={{ padding: 12 }}>
                    <span style={{
                      color: user.role === 'admin' ? '#b91c1c' : (user.isRestricted ? '#aaa' : '#6b7280'),
                      fontWeight: 600,
                      textTransform: 'capitalize',
                    }}>{user.role || '-'}</span>
                  </td>
                  <td style={{ padding: 12, color: user.isRestricted ? '#aaa' : '#222', fontWeight: 500 }}>{formatDate(user.createdAt)}</td>
                  <td style={{ padding: 12 }}>
                    <button
                      onClick={() => handleViewAddresses(user)}
                      style={{
                        background: '#ef4444',
                        color: '#fff',
                        border: 'none',
                        borderRadius: 6,
                        padding: '6px 14px',
                        fontWeight: 600,
                        fontSize: 14,
                        cursor: 'pointer',
                        boxShadow: '0 1px 4px rgba(220,38,38,0.08)',
                        transition: 'background 0.2s',
                      }}
                    >
                      View Addresses
                    </button>
                  </td>
                  <td style={{ padding: 12 }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        onClick={() => handleRestrictUser(user)}
                        style={{
                          background: user.isRestricted ? '#6b7280' : '#ff9800',
                          color: '#fff',
                          border: 'none',
                          borderRadius: 6,
                          padding: '6px 14px',
                          fontWeight: 600,
                          fontSize: 14,
                          cursor: 'pointer',
                          boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
                          transition: 'background 0.2s',
                        }}
                      >
                        {user.isRestricted ? 'Unrestrict' : 'Restrict'}
                      </button>
                      {!user.hasOwnProperty('isDeleted') || !user.isDeleted ? (
                        <button
                          onClick={() => handleDeleteUser(user)}
                          style={{
                            background: '#ef4444',
                            color: '#fff',
                            border: 'none',
                            borderRadius: 6,
                            padding: '6px 14px',
                            fontWeight: 600,
                            fontSize: 14,
                            cursor: 'pointer',
                            boxShadow: '0 1px 4px rgba(220,38,38,0.08)',
                            transition: 'background 0.2s',
                          }}
                        >
                          Delete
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
      {/* Modal for addresses */}
      {modalOpen && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
          background: 'rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
        }}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 32, minWidth: 350, maxWidth: 500, boxShadow: '0 2px 16px rgba(220,38,38,0.18)', position: 'relative' }}>
            <button
              onClick={closeModal}
              style={{ position: 'absolute', top: 16, right: 16, background: 'transparent', border: 'none', fontSize: 22, color: '#b91c1c', cursor: 'pointer' }}
              aria-label="Close"
            >
              ×
            </button>
            <h2 style={{ color: '#b91c1c', fontWeight: 700, fontSize: 20, marginBottom: 18 }}>Addresses for {selectedUser?.displayName || selectedUser?.email}</h2>
            {addressLoading ? (
              <div>Loading addresses...</div>
            ) : addressError ? (
              <div style={{ color: '#b91c1c' }}>{addressError}</div>
            ) : addresses.length === 0 ? (
              <div>No addresses found.</div>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0 }}>
                {addresses.map(addr => (
                  <li key={addr.id} style={{ marginBottom: 18, padding: 14, background: '#fff5f5', borderRadius: 8, border: '1px solid #ef4444' }}>
                    <div style={{ color: '#111' }}><b>Label:</b> {addr.label || '-'}</div>
                    <div style={{ color: '#111' }}><b>City:</b> {addr.city || '-'}</div>
                    <div style={{ color: '#111' }}><b>Street:</b> {addr.street || '-'}</div>
                    <div style={{ color: '#111' }}><b>State:</b> {addr.state || '-'}</div>
                    <div style={{ color: '#111' }}><b>Zipcode:</b> {addr.zipCode || '-'}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
} 