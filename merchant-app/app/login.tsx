import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loginMerchant } from '../src/services/firebase';

export default function LoginScreen() {
    const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const validateEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

    const handleLogin = async () => {
    if (!email || !password) {
                Alert.alert('Error', 'Please fill in all fields');
                return;
            }

    if (!validateEmail(email)) {
      Alert.alert('Error', 'Please enter a valid email address');
      return;
    }

    setLoading(true);
    try {
      const userData = await loginMerchant(email, password);
      await AsyncStorage.setItem('userToken', userData.uid);
      await AsyncStorage.setItem('userData', JSON.stringify(userData));
      router.replace('/merchant/dashboard');
    } catch (error: any) {
      Alert.alert('Login Error', error.message || 'Failed to login');
    } finally {
      setLoading(false);
        }
    };

    return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer}>
            <View style={styles.header}>
          <Text style={styles.title}>Merchant Login</Text>
          <Text style={styles.subtitle}>Welcome back to your merchant dashboard</Text>
            </View>

                <View style={styles.form}>
                    <TextInput
                        style={styles.input}
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
                        keyboardType="email-address"
                        autoCapitalize="none"
            autoComplete="email"
                    />

                    <TextInput
                        style={styles.input}
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
                        secureTextEntry
            autoCapitalize="none"
                    />

                    <TouchableOpacity 
            style={[styles.button, loading && styles.buttonDisabled]}
                        onPress={handleLogin}
            disabled={loading}
                    >
            <Text style={styles.buttonText}>
              {loading ? 'Logging in...' : 'Login'}
            </Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                        style={styles.registerLink}
                        onPress={() => router.push('/register')}
                    >
            <Text style={styles.registerText}>
              Don't have an account? Register here
            </Text>
                    </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
  scrollContainer: {
    flexGrow: 1,
    padding: 20,
  },
    header: {
    marginTop: 60,
    marginBottom: 40,
        alignItems: 'center',
    },
  title: {
    fontSize: 28,
        fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
    },
    subtitle: {
        fontSize: 16,
        color: '#666',
        textAlign: 'center',
    },
    form: {
    width: '100%',
    },
    input: {
    backgroundColor: '#f5f5f5',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
        fontSize: 16,
    },
  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
        alignItems: 'center',
    marginTop: 10,
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
    },
  buttonText: {
        color: '#fff',
        fontSize: 16,
    fontWeight: 'bold',
    },
    registerLink: {
    marginTop: 20,
        alignItems: 'center',
    },
  registerText: {
    color: '#007AFF',
    fontSize: 16,
    },
}); 