"use client";
import styles from './login.module.css';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/config/firebase';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      // 1. Sign in with Firebase Auth
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      // 2. Fetch user doc from Firestore
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists() && userDoc.data().role === 'admin') {
        // 3. Redirect to dashboard if admin
        router.push('/dashboard');
      } else {
        // Not admin: sign out and show error
        await signOut(auth);
        setError('You do not have admin access.');
      }
    } catch (err: any) {
      setError(err.message || 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <form className={styles.form} onSubmit={handleSubmit}>
        <img src="/uff-logo.png" alt="Universal Fast Food Logo" style={{ width: 72, height: 72, objectFit: 'contain', margin: '0 auto 1rem auto', display: 'block' }} />
        <h2 className={styles.title}>Admin Login</h2>
        <div className={styles.inputGroup}>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required className={styles.inputField} value={email} onChange={e => setEmail(e.target.value)} />
        </div>
        <div className={styles.inputGroup}>
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required className={styles.inputField} value={password} onChange={e => setPassword(e.target.value)} />
        </div>
        {error && <div style={{ color: '#b91c1c', textAlign: 'center', marginBottom: 8 }}>{error}</div>}
        <button type="submit" className={styles.button} disabled={loading}>
          {loading ? 'Logging in...' : 'Login'}
        </button>
      </form>
    </div>
  );
} 