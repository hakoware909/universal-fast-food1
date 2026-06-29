import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import * as Facebook from 'expo-auth-session/providers/facebook';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from '../src/config/firebase';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../src/config/firebase';
import { SafeAreaView } from 'react-native-safe-area-context';

WebBrowser.maybeCompleteAuthSession();

export default function LoginPage() {
    const router = useRouter();

    const [googleRequest, googleResponse, promptGoogleAsync] = Google.useAuthRequest({
        clientId: '387396870574-7v2hh8t2vmc3cp0ri3mmonr204v9ips9.apps.googleusercontent.com',
        scopes: ['profile', 'email'],
        responseType: 'id_token',
    });

    const [fbRequest, fbResponse, promptFacebookAsync] = Facebook.useAuthRequest({
        clientId: 'YOUR_FACEBOOK_APP_ID',
    });

    useEffect(() => {
        handleAuthResponse(googleResponse, 'google');
    }, [googleResponse]);

    useEffect(() => {
        handleAuthResponse(fbResponse, 'facebook');
    }, [fbResponse]);

    const handleAuthResponse = async (response: any, provider: string) => {
        if (provider === 'google' && response?.type === 'success') {
            const { id_token } = response.params;
            try {
                const credential = GoogleAuthProvider.credential(id_token);
                const userCredential = await signInWithCredential(auth, credential);
                const user = userCredential.user;
                await AsyncStorage.setItem('userToken', user.uid);
                // Fetch latest user info from Firestore
                const userDoc = await getDoc(doc(db, 'users', user.uid));
                if (userDoc.exists()) {
                    await AsyncStorage.setItem('userData', JSON.stringify(userDoc.data()));
                } else {
                    // fallback: store basic info if user doc doesn't exist
                    await AsyncStorage.setItem('userData', JSON.stringify({
                        uid: user.uid,
                        email: user.email,
                        displayName: user.displayName || '',
                        phone: user.phoneNumber || '',
                        profileImage: user.photoURL || '',
                    }));
                }
                // Remove old userInfo key if present
                await AsyncStorage.removeItem('userInfo');
                router.replace('/');
            } catch (error) {
                console.error('Google Auth error:', error);
                alert('Google authentication failed. Please try again.');
            }
            return;
        }
        if (provider === 'facebook' && response?.type === 'success') {
            // You can implement Facebook login with Firebase here if desired
        }
    };

    const handleGoogleLogin = async () => {
        try {
            await promptGoogleAsync();
        } catch (error) {
            console.error('Google login error:', error);
        }
    };

    const handleFacebookLogin = async () => {
        try {
            await promptFacebookAsync();
        } catch (error) {
            console.error('Facebook login error:', error);
        }
    };

    const handleEmailLogin = () => {
        router.push('/email-login');
    };

    return (
        <SafeAreaView style={styles.container}>
            <TouchableOpacity 
                style={styles.backButton}
                onPress={() => router.back()}
            >
                <Ionicons name="arrow-back" size={24} color="#333" />
            </TouchableOpacity>

            <View style={styles.content}>
                <Image
                    source={require('../assets/images/uff-logo.png')}
                    style={styles.mascot}
                />
                
                <Text style={styles.title}>Welcome to FastFood</Text>
                <Text style={styles.subtitle}>Sign in to continue</Text>

                <TouchableOpacity 
                    style={[styles.socialButton, styles.googleButton]}
                    onPress={handleGoogleLogin}
                >
                    <Ionicons name="logo-google" size={24} color="#EA4335" />
                    <Text style={styles.socialButtonText}>Continue with Google</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                    style={[styles.socialButton, styles.facebookButton]}
                    onPress={handleFacebookLogin}
                >
                    <Ionicons name="logo-facebook" size={24} color="#1877F2" />
                    <Text style={styles.socialButtonText}>Continue with Facebook</Text>
                </TouchableOpacity>

                <View style={styles.divider}>
                    <View style={styles.dividerLine} />
                    <Text style={styles.dividerText}>or</Text>
                    <View style={styles.dividerLine} />
                </View>

                <TouchableOpacity 
                    style={[styles.socialButton, styles.emailButton]}
                    onPress={handleEmailLogin}
                >
                    <Ionicons name="mail" size={24} color="#333" />
                    <Text style={styles.socialButtonText}>Continue with Email</Text>
                </TouchableOpacity>

                <Text style={styles.terms}>
                    By continuing, you agree to our{' '}
                    <Text style={styles.termsLink}>Terms of Service</Text>
                    {' '}and{' '}
                    <Text style={styles.termsLink}>Privacy Policy</Text>
                </Text>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    backButton: {
        position: 'absolute',
        left: 20,
        zIndex: 1,
        padding: 8,
    },
    content: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
    },
    mascot: {
        width: 120,
        height: 120,
        marginBottom: 20,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 10,
    },
    subtitle: {
        fontSize: 16,
        color: '#666',
        marginBottom: 30,
    },
    socialButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        padding: 16,
        borderRadius: 12,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#ddd',
    },
    googleButton: {
        backgroundColor: '#fff',
    },
    facebookButton: {
        backgroundColor: '#fff',
    },
    emailButton: {
        backgroundColor: '#fff',
    },
    socialButtonText: {
        marginLeft: 12,
        fontSize: 16,
        fontWeight: '600',
    },
    divider: {
        flexDirection: 'row',
        alignItems: 'center',
        width: '100%',
        marginVertical: 20,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: '#ddd',
    },
    dividerText: {
        marginHorizontal: 10,
        color: '#666',
    },
    terms: {
        fontSize: 12,
        color: '#666',
        textAlign: 'center',
        marginTop: 20,
    },
    termsLink: {
        color: '#CA0606',
    },
}); 