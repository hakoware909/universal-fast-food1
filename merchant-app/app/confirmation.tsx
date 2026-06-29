import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../src/config/firebase';

export default function ConfirmationScreen() {
  const router = useRouter();
  const [approved, setApproved] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let interval: NodeJS.Timeout;
    let isMounted = true;
    const checkApproval = async () => {
      setChecking(true);
      setError('');
      try {
        const uid = await AsyncStorage.getItem('userToken');
        if (!uid) {
          setError('No registration found.');
          setChecking(false);
          return;
        }
        const docRef = doc(db, 'merchants', uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.isApproved) {
            if (isMounted) setApproved(true);
            setChecking(false);
            return;
          }
        }
      } catch (err) {
        setError('Failed to check approval status.');
      }
      setChecking(false);
    };
    checkApproval();
    interval = setInterval(checkApproval, 4000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{approved ? 'Your registration has been confirmed!' : 'Please wait for the admin to confirm your registration.'}</Text>
      {checking && !approved && <ActivityIndicator size="large" color="#007AFF" style={{ marginVertical: 20 }} />}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <TouchableOpacity
        style={[styles.button, !approved && styles.buttonDisabled]}
        disabled={!approved}
        onPress={() => router.replace('/login')}
      >
        <Text style={styles.buttonText}>{approved ? 'Go to Login' : 'Please wait'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 24,
    textAlign: 'center',
  },
  error: {
    color: '#b91c1c',
    marginBottom: 16,
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    width: '100%',
    maxWidth: 300,
    marginTop: 24,
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
}); 