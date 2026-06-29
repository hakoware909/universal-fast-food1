import React, { useState, useRef } from 'react';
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
  FlatList,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerMerchant } from '../src/services/firebase';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';

type NominatimSuggestion = {
  place_id: number;
  display_name: string;
};

export default function RegisterScreen() {
    const router = useRouter();
  const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        email: '',
    password: '',
    confirmPassword: '',
    displayName: '',
        businessName: '',
    address: '',
    phone: '',
    description: '',
  });
  const [addressSuggestions, setAddressSuggestions] = useState<NominatimSuggestion[]>([]);
  const [addressLoading, setAddressLoading] = useState(false);
  const debounceTimeout = useRef<NodeJS.Timeout | null>(null);

  // Fetch address suggestions from Nominatim
  const fetchAddressSuggestions = async (query: string) => {
    if (!query || query.length < 3) {
      setAddressSuggestions([]);
      return;
    }
    setAddressLoading(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&addressdetails=1`,
        {
          headers: {
            'User-Agent': 'universal-fast-food-app/1.0 (your@email.com)',
            'Accept-Language': 'en',
          },
        }
      );
      const data = await response.json();
      console.log('Nominatim suggestions:', data); // Debug log
      setAddressSuggestions(data);
    } catch (error) {
      console.log('Nominatim fetch error:', error); // Debug log
      setAddressSuggestions([]);
    } finally {
      setAddressLoading(false);
    }
  };

  const validateForm = () => {
    if (!formData.email || !formData.password || !formData.confirmPassword || 
        !formData.displayName || !formData.businessName || !formData.address || !formData.phone) {
      Alert.alert('Error', 'Please fill in all required fields');
      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      Alert.alert('Error', 'Please enter a valid email address');
      return false;
    }

    if (formData.password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long');
      return false;
    }

    if (formData.password !== formData.confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return false;
    }

    if (!/^\+?[\d\s-]{10,}$/.test(formData.phone)) {
      Alert.alert('Error', 'Please enter a valid phone number');
      return false;
    }

    return true;
  };

    const handleRegister = async () => {
    if (!validateForm()) return;

    setLoading(true);
    try {
      const userData = await registerMerchant(
        formData.email,
        formData.password,
        formData.displayName,
        {
          businessName: formData.businessName,
          address: formData.address,
          phone: formData.phone,
          description: formData.description || undefined,
        }
      );

      await AsyncStorage.setItem('userToken', userData.uid);
      await AsyncStorage.setItem('userData', JSON.stringify(userData));
      router.replace('/confirmation');
    } catch (error: any) {
      if (error.code === 'auth/email-already-in-use') {
        Alert.alert('Error', 'This email is already registered. Please log in or use a different email.');
      } else {
        Alert.alert('Registration Error', error.message || 'Failed to register');
      }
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
          <Text style={styles.title}>Merchant Registration</Text>
          <Text style={styles.subtitle}>Create your merchant account</Text>
            </View>

                <View style={styles.form}>
                    <TextInput
                        style={styles.input}
            placeholder="Email *"
                        value={formData.email}
            onChangeText={(text) => setFormData({ ...formData, email: text })}
                        keyboardType="email-address"
                        autoCapitalize="none"
            autoComplete="email"
                    />

          <TextInput
            style={styles.input}
            placeholder="Password *"
            value={formData.password}
            onChangeText={(text) => setFormData({ ...formData, password: text })}
            secureTextEntry
            autoCapitalize="none"
          />

                    <TextInput
                        style={styles.input}
            placeholder="Confirm Password *"
            value={formData.confirmPassword}
            onChangeText={(text) => setFormData({ ...formData, confirmPassword: text })}
            secureTextEntry
            autoCapitalize="none"
          />

                    <TextInput
                        style={styles.input}
            placeholder="Full Name *"
            value={formData.displayName}
            onChangeText={(text) => setFormData({ ...formData, displayName: text })}
                    />

                    <TextInput
                        style={styles.input}
            placeholder="Business Name *"
            value={formData.businessName}
            onChangeText={(text) => setFormData({ ...formData, businessName: text })}
                    />

  {/* OSM Nominatim Autocomplete for Business Address */}
  <TextInput
    style={styles.input}
    placeholder="Business Address *"
    value={formData.address}
    onChangeText={async (text) => {
      setFormData({ ...formData, address: text });
      if (debounceTimeout.current) clearTimeout(debounceTimeout.current);
      debounceTimeout.current = setTimeout(() => {
        fetchAddressSuggestions(text);
      }, 500);
    }}
    autoCapitalize="none"
    autoCorrect={false}
  />
  {/* Suggestions count removed for cleaner UI */}
  {addressSuggestions.length > 0 && (
    <View style={{
      maxHeight: 180,
      backgroundColor: '#fff',
      borderWidth: 1,
      borderColor: '#ccc',
      marginBottom: 10,
      borderRadius: 4,
      overflow: 'hidden',
    }}>
      <FlatList
        data={addressSuggestions}
        keyExtractor={(item) => item.place_id.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={{ padding: 10, borderBottomWidth: 1, borderBottomColor: '#eee' }}
            onPress={() => {
              setFormData({ ...formData, address: item.display_name });
              setAddressSuggestions([]);
            }}
          >
            <Text>{item.display_name}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  )}

                    <TextInput
                        style={styles.input}
            placeholder="Phone Number *"
            value={formData.phone}
            onChangeText={(text) => setFormData({ ...formData, phone: text })}
                        keyboardType="phone-pad"
                    />

          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Business Description (optional)"
            value={formData.description}
            onChangeText={(text) => setFormData({ ...formData, description: text })}
            multiline
            numberOfLines={4}
          />

                    <TouchableOpacity 
            style={[styles.button, loading && styles.buttonDisabled]}
                        onPress={handleRegister}
            disabled={loading}
                    >
            <Text style={styles.buttonText}>
              {loading ? 'Registering...' : 'Register'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.loginLink}
            onPress={() => router.push('/login')}
          >
            <Text style={styles.loginText}>
              Already have an account? Login here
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
  textArea: {
    height: 100,
    textAlignVertical: 'top',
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
  loginLink: {
    marginTop: 20,
    alignItems: 'center',
  },
  loginText: {
    color: '#007AFF',
    fontSize: 16,
    },
}); 