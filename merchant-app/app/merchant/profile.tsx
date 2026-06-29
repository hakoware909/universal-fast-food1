import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image, TextInput, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getMerchantProfile } from '../../src/services/firebase';
import * as ImagePicker from 'expo-image-picker';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../src/config/firebase';

const CLOUDINARY_URL = 'https://api.cloudinary.com/v1_1/ddhc6knlo/image/upload';
const CLOUDINARY_UPLOAD_PRESET = 'unsigned_preset';

export default function Profile() {
    const router = useRouter();
    const [isEditing, setIsEditing] = useState(false);
    const [loading, setLoading] = useState(true);
    const [profile, setProfile] = useState<any>(null);
    const [editedProfile, setEditedProfile] = useState<any>(null);
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        const fetchProfile = async () => {
            setLoading(true);
            try {
                const uid = await AsyncStorage.getItem('userToken');
                if (!uid) throw new Error('No user found');
                const data = await getMerchantProfile(uid);
                setProfile(data);
                setEditedProfile({
                    ...data,
                    ...data.merchantDetails,
                });
            } catch (error) {
                Alert.alert('Error', 'Failed to load profile');
            } finally {
                setLoading(false);
            }
        };
        fetchProfile();
    }, []);

    const handleSave = async () => {
        // Implement update logic if needed
        setProfile(editedProfile);
        setIsEditing(false);
        Alert.alert('Success', 'Profile updated successfully');
    };

    const handlePickLogo = async () => {
        const uid = await AsyncStorage.getItem('userToken');
        if (!uid) return;
        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissionResult.granted) {
            Alert.alert('Permission required', 'Permission to access media library is required!');
            return;
        }
        const pickerResult = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: 'images',
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.7,
        });
        if (pickerResult.canceled) return;
        const asset = pickerResult.assets && pickerResult.assets[0];
        if (!asset) return;

        let fileToUpload: any;
        if (asset.file) {
            fileToUpload = asset.file;
        } else {
            fileToUpload = {
                uri: asset.uri,
                type: asset.mimeType || 'image/jpeg',
                name: asset.fileName || 'logo.jpg',
            };
        }

        setUploading(true);
        try {
            const data = new FormData();
            data.append('file', fileToUpload);
            data.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

            const res = await fetch(CLOUDINARY_URL, {
                method: 'POST',
                body: data,
            });
            const result = await res.json();
            if (!result.secure_url) throw new Error('Upload failed');
            await updateDoc(doc(db, 'merchants', uid), { logo: result.secure_url });
            setProfile((prev: any) => ({ ...prev, logo: result.secure_url }));
            Alert.alert('Success', 'Logo updated!');
        } catch (err) {
            Alert.alert('Error', 'Failed to upload logo');
        } finally {
            setUploading(false);
        }
    };

    if (loading || !profile) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#CA0606" />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.replace('/merchant/dashboard')}>
                    <Ionicons name="arrow-back" size={24} color="#333" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Business Profile</Text>
                <TouchableOpacity onPress={() => isEditing ? handleSave() : setIsEditing(true)}>
                    <Ionicons 
                        name={isEditing ? "checkmark" : "create-outline"} 
                        size={24} 
                        color="#CA0606" 
                    />
                </TouchableOpacity>
            </View>

            <ScrollView style={styles.content}>
                <View style={styles.profileHeader}>
                    <View style={{ position: 'relative' }}>
                        <Image
                            source={{ uri: profile.logo || 'https://placehold.co/100x100?text=Logo' }}
                            style={styles.logo}
                        />
                        <TouchableOpacity
                            style={styles.editLogoBtn}
                            onPress={handlePickLogo}
                            disabled={uploading}
                        >
                            <Ionicons name="camera" size={22} color="#fff" />
                        </TouchableOpacity>
                    </View>
                    <View style={styles.businessInfo}>
                        <Text style={styles.businessName}>{profile.displayName || '-'}</Text>
                        <View style={styles.verifiedBadge}>
                            <Ionicons name="checkmark-circle" size={16} color="#43A047" />
                            <Text style={styles.verifiedText}>{profile.isApproved ? 'Verified Business' : 'Pending Approval'}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Business Information</Text>
                    <View style={styles.formGroup}><Text style={styles.label}>Email</Text><Text style={styles.value}>{profile.email || '-'}</Text></View>
                    <View style={styles.formGroup}><Text style={styles.label}>Display Name</Text><Text style={styles.value}>{profile.displayName || '-'}</Text></View>
                    <View style={styles.formGroup}><Text style={styles.label}>Business Name</Text><Text style={styles.value}>{profile.merchantDetails?.businessName || '-'}</Text></View>
                    <View style={styles.formGroup}><Text style={styles.label}>Address</Text><Text style={styles.value}>{profile.merchantDetails?.address || '-'}</Text></View>
                    <View style={styles.formGroup}><Text style={styles.label}>Phone</Text><Text style={styles.value}>{profile.merchantDetails?.phone || '-'}</Text></View>
                    <View style={styles.formGroup}><Text style={styles.label}>Description</Text><Text style={styles.value}>{profile.merchantDetails?.description || '-'}</Text></View>
                    <View style={styles.formGroup}><Text style={styles.label}>Role</Text><Text style={styles.value}>{profile.role || '-'}</Text></View>
                    <View style={styles.formGroup}><Text style={styles.label}>Status</Text><Text style={styles.value}>{profile.isApproved ? 'Approved' : 'Pending'}</Text></View>
                    <View style={styles.formGroup}><Text style={styles.label}>Member Since</Text><Text style={styles.value}>{profile.createdAt ? new Date(profile.createdAt.seconds ? profile.createdAt.seconds * 1000 : profile.createdAt).toLocaleDateString() : '-'}</Text></View>
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#fff',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        paddingTop: 60,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
    },
    content: {
        flex: 1,
    },
    profileHeader: {
        alignItems: 'center',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    logo: {
        width: 100,
        height: 100,
        borderRadius: 50,
        marginBottom: 10,
    },
    editLogoBtn: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        backgroundColor: '#CA0606',
        borderRadius: 16,
        padding: 6,
        borderWidth: 2,
        borderColor: '#fff',
        zIndex: 2,
    },
    businessInfo: {
        alignItems: 'center',
    },
    businessName: {
        fontSize: 24,
        fontWeight: 'bold',
    },
    verifiedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
    },
    verifiedText: {
        color: '#43A047',
        marginLeft: 4,
        fontWeight: '600',
    },
    section: {
        marginTop: 24,
        paddingHorizontal: 20,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 12,
    },
    formGroup: {
        marginBottom: 12,
    },
    label: {
        color: '#888',
        fontSize: 14,
        marginBottom: 2,
    },
    value: {
        color: '#222',
        fontSize: 16,
        fontWeight: '500',
    },
}); 