import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import * as Permissions from 'expo-permissions';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../../src/config/firebase'; // Adjust path if needed

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
    }),
});

// Define a type for notifications for better structure
interface AppNotification {
    id: string;
    title: string;
    body: string;
    timestamp: number;
    read: boolean;
    // Add any other relevant data you want to store (e.g., orderId, merchantId)
    data?: any;
}

export default function NotificationsScreen() {
    const router = useRouter();
    const [expoPushToken, setExpoPushToken] = useState('');
    const [notifications, setNotifications] = useState<AppNotification[]>([]);
    const notificationListener = useRef<Notifications.Subscription>();
    const responseListener = useRef<Notifications.Subscription>();

    useEffect(() => {
        registerForPushNotificationsAsync().then(token => setExpoPushToken(token || ''));

        // This listener is fired whenever a notification is received while the app is foregrounded
        notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
            console.log('Notification received:', notification);
            // Process and add the new notification to state and storage
            handleNewNotification(notification);
        });

        // This listener is fired whenever a user taps on a notification (whether the app is foregrounded, backgrounded, or killed)
        responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
            console.log('Notification response received:', response);
            // Handle navigation or other actions based on the notification data
            // router.push(...);
        });

        // Load existing notifications from storage on mount
        loadNotifications();

        return () => {
            Notifications.removeNotificationSubscription(notificationListener.current!);
            Notifications.removeNotificationSubscription(responseListener.current!);
        };
    }, []);

    const registerForPushNotificationsAsync = async () => {
        let token;
        if (Constants.isDevice) {
            const { status: existingStatus } = await Notifications.getPermissionsAsync();
            let finalStatus = existingStatus;
            if (existingStatus !== 'granted') {
                const { status } = await Notifications.requestPermissionsAsync();
                finalStatus = status;
            }
            if (finalStatus !== 'granted') {
                Alert.alert('Permission required', 'Push notification permission is needed to receive order updates and other alerts.');
                return null;
            }
            token = (await Notifications.getExpoPushTokenAsync()).data;
            console.log('Expo Push Token:', token);

            // --- SAVE TOKEN TO FIRESTORE ---
            const userInfo = await AsyncStorage.getItem('userData');
            if (userInfo) {
                const user = JSON.parse(userInfo);
                if (user && user.uid) {
                    await setDoc(doc(db, 'users', user.uid), { expoPushToken: token }, { merge: true });
                }
            }
        } else {
            Alert.alert('Not on physical device', 'Must use physical device for Push Notifications');
        }

        if (Platform.OS === 'android') {
            Notifications.setNotificationChannelAsync('default', {
                name: 'default',
                importance: Notifications.AndroidImportance.DEFAULT,
                vibrationPattern: [0, 250, 250, 250],
                lightColor: '#FF231F7C',
            });
        }

        return token;
    };

    const loadNotifications = async () => {
        try {
            const savedNotifications = await AsyncStorage.getItem('appNotifications');
            if (savedNotifications) {
                // Sort notifications by timestamp in descending order
                const loadedNotifications: AppNotification[] = JSON.parse(savedNotifications);
                loadedNotifications.sort((a, b) => b.timestamp - a.timestamp);
                setNotifications(loadedNotifications);
            }
        } catch (error) {
            console.error('Error loading notifications:', error);
        }
    };

    const handleNewNotification = async (notification: Notifications.Notification) => {
        const newNotification: AppNotification = {
            id: notification.request.identifier,
            title: notification.request.content.title || 'New Notification',
            body: notification.request.content.body || '',
            timestamp: Date.now(),
            read: false,
            data: notification.request.content.data,
        };

        const updatedNotifications = [newNotification, ...notifications];
        // Keep only the latest 50 notifications to avoid excessive storage
        const latestNotifications = updatedNotifications.slice(0, 50);

        setNotifications(latestNotifications);
        try {
            await AsyncStorage.setItem('appNotifications', JSON.stringify(latestNotifications));
        } catch (error) {
            console.error('Error saving new notification:', error);
        }
    };

    const markAsRead = async (id: string) => {
        const updatedNotifications = notifications.map(notif => 
            notif.id === id ? { ...notif, read: true } : notif
        );
        setNotifications(updatedNotifications);
        try {
            await AsyncStorage.setItem('appNotifications', JSON.stringify(updatedNotifications));
        } catch (error) {
            console.error('Error marking notification as read:', error);
        }
    };

    const clearNotifications = async () => {
        Alert.alert(
            'Clear Notifications',
            'Are you sure you want to clear all notifications?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Clear',
                    onPress: async () => {
                        setNotifications([]);
                        try {
                            await AsyncStorage.removeItem('appNotifications');
                        } catch (error) {
                            console.error('Error clearing notifications:', error);
                        }
                    },
                },
            ]
        );
    };

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity 
                    style={styles.backButton}
                    onPress={() => router.back()}
                >
                    <Ionicons name="arrow-back" size={24} color="#333" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Notifications</Text>
                 <TouchableOpacity onPress={clearNotifications}>
                     <Text style={styles.clearButtonText}>Clear All</Text>
                 </TouchableOpacity>
            </View>

            <ScrollView style={styles.content}>
                {notifications.length > 0 ? (
                    notifications.map(notif => (
                        <TouchableOpacity 
                            key={notif.id} 
                            style={[styles.notificationItem, notif.read && styles.notificationItemRead]}
                            onPress={() => markAsRead(notif.id)}
                        >
                            <View style={styles.notificationIcon}>
                                <Ionicons 
                                    name={notif.read ? 'mail-open-outline' : 'mail-outline'} 
                                    size={24} 
                                    color={notif.read ? '#666' : '#CA0606'} 
                                />
                            </View>
                            <View style={styles.notificationContent}>
                                <Text style={styles.notificationTitle}>{notif.title}</Text>
                                <Text style={styles.notificationBody}>{notif.body}</Text>
                                <Text style={styles.notificationTimestamp}>{new Date(notif.timestamp).toLocaleString()}</Text>
                            </View>
                        </TouchableOpacity>
                    ))
                ) : (
                    <View style={styles.emptyState}>
                        <Ionicons name="notifications-outline" size={48} color="#ccc" />
                        <Text style={styles.emptyStateText}>No new notifications</Text>
                        <Text style={styles.emptyStateSubtext}>
                            Check back here for updates on your orders and more.
                        </Text>
                    </View>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8f8f8',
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
    backButton: {
        padding: 8,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
    },
    clearButtonText: {
        fontSize: 14,
        color: '#CA0606',
        fontWeight: 'bold',
    },
    content: {
        flex: 1,
        padding: 10,
    },
    notificationItem: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        padding: 15,
        borderRadius: 8,
        marginBottom: 10,
        alignItems: 'flex-start',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 1,
    },
    notificationItemRead: {
        backgroundColor: '#eee',
    },
    notificationIcon: {
        marginRight: 15,
        marginTop: 5,
    },
    notificationContent: {
        flex: 1,
    },
    notificationTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    notificationBody: {
        fontSize: 14,
        color: '#333',
        marginBottom: 4,
    },
    notificationTimestamp: {
        fontSize: 12,
        color: '#666',
    },
    emptyState: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
        marginTop: 50,
    },
    emptyStateText: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#333',
        marginTop: 10,
    },
    emptyStateSubtext: {
        fontSize: 14,
        color: '#666',
        marginTop: 5,
        textAlign: 'center',
    },
}); 