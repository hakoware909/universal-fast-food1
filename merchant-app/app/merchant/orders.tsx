import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { collection, query, where, getDocs, orderBy, doc, updateDoc, Timestamp, onSnapshot } from 'firebase/firestore';
import { db } from '../../src/config/firebase'; // Assuming db is exported from here
import { auth } from '../../src/config/firebase'; // Assuming auth is exported from here
import AsyncStorage from '@react-native-async-storage/async-storage';
import { onAuthStateChanged } from 'firebase/auth';

interface OrderItem {
    name: string;
    quantity: number;
    price: number;
    restaurant?: string;
    selectedOptions?: string[];
}

interface Order {
    id: string;
    orderNumber: string;
    customerId: string;
    customerName: string;
    customerEmail?: string;
    customerPhone?: string;
    merchantId: string;
    items: OrderItem[];
    subtotal: number;
    deliveryFee: number;
    totalAmount: number;
    deliveryAddress?: {
        street?: string;
        city?: string;
        state?: string;
        zipCode?: string;
        instructions?: string;
    };
    paymentMethod: {
        id: string;
        type: 'cash' | 'card' | 'gcash' | 'maya';
        isDefault: boolean;
    };
    status: 'processing' | 'confirmed' | 'preparing' | 'delivering' | 'completed' | 'cancelled';
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export default function Orders() {
    const router = useRouter();
    const [orders, setOrders] = useState<Order[]>([]);
    const [activeTab, setActiveTab] = useState<'pending' | 'preparing' | 'ready' | 'delivered'>('pending');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [merchantId, setMerchantId] = useState<string | null>(null);
    const [actionLoading, setActionLoading] = useState<string | null>(null);

    useEffect(() => {
        // Fetch merchantId first
        const checkAuth = async () => {
            const token = await AsyncStorage.getItem('userToken');
            console.log('Merchant userToken from AsyncStorage:', token); // Debug log
            if (token) {
                setMerchantId(token);
            } else {
                // Handle case where merchant is not logged in
                setLoading(false);
                setError('Please log in to view orders.');
            }
        };
        checkAuth();
    }, []);

    useEffect(() => {
        if (!merchantId) return; // Only set up listener if merchantId is available

        setLoading(true); // Set loading when starting to fetch/listen
        setError(null);

        console.log('Setting up real-time listener for merchant ID:', merchantId, 'tab:', activeTab); // Debug log

        const ordersRef = collection(db, 'orders');

        // Map merchant tab statuses to Firestore statuses
        let firestoreStatuses: Order['status'][];
        switch (activeTab) {
            case 'pending':
                firestoreStatuses = ['processing', 'confirmed'];
                break;
            case 'preparing':
                firestoreStatuses = ['preparing'];
                break;
            case 'ready':
                firestoreStatuses = ['delivering'];
                break;
            case 'delivered':
                firestoreStatuses = ['completed'];
                break;
            default:
                firestoreStatuses = []; // Should not happen with strict types
        }
         console.log('Mapping tab status to Firestore statuses for listener:', activeTab, '->', firestoreStatuses); // Debug log

        const q = query(
            ordersRef,
            where('merchantId', '==', merchantId),
            where('status', 'in', firestoreStatuses), // Filter by status array
            orderBy('createdAt', 'desc')
        );

        // Set up the real-time listener
        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            console.log('Firestore onSnapshot update - documents fetched:', querySnapshot.docs.length); // Debug log
            const fetchedOrders = querySnapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    orderNumber: data.orderNumber,
                    customerId: data.customerId,
                    customerName: data.customerName,
                    customerEmail: data.customerEmail,
                    customerPhone: data.customerPhone,
                    merchantId: data.merchantId,
                    items: data.items,
                    subtotal: data.subtotal,
                    deliveryFee: data.deliveryFee,
                    totalAmount: data.totalAmount,
                    deliveryAddress: data.deliveryAddress,
                    paymentMethod: data.paymentMethod,
                    status: data.status,
                    createdAt: data.createdAt as Timestamp,
                    updatedAt: data.updatedAt as Timestamp,
                } as Order;
            });

            setOrders(fetchedOrders);
            setLoading(false); // Set loading to false after receiving the first snapshot and subsequent updates
            setError(null); // Clear any previous errors on successful data fetch

        }, (err) => {
            console.error('Firestore onSnapshot error:', err);
            setError('Failed to load orders in real-time.');
            setLoading(false); // Stop loading on error
            setOrders([]); // Clear orders on error
        });

        // Unsubscribe from the listener when the component unmounts or dependencies change
        return () => {
             console.log('Unsubscribing from Firestore listener.'); // Debug log
             unsubscribe();
        };

    }, [merchantId, activeTab]); // Re-run effect when merchantId or activeTab changes

    const handleUpdateStatus = async (orderId: string, newStatusMerchant: 'preparing' | 'ready' | 'delivered' | 'cancelled') => {
         // No need to set loading state globally here, as onSnapshot handles updates
         // setLoading(true); 
         setActionLoading(orderId); // Use a separate state for action loading if needed per item
         setError(null);
         try {
            const orderRef = doc(db, 'orders', orderId);
            let newStatusFirestore: Order['status'];

            // Map merchant status updates to Firestore statuses
            switch (newStatusMerchant) {
                case 'preparing':
                    newStatusFirestore = 'preparing';
                    break;
                case 'ready':
                    newStatusFirestore = 'delivering'; // 'Ready' in merchant app maps to 'delivering' in user app
                    break;
                case 'delivered':
                    newStatusFirestore = 'completed'; // 'Delivered' in merchant app maps to 'completed' in user app
                    break;
                case 'cancelled':
                    newStatusFirestore = 'cancelled';
                    break;
                default:
                    // Should not happen, but handle defensively
                    console.warn('Attempted to update to unhandled status:', newStatusMerchant);
                     setActionLoading(null); // Clear action loading on unhandled status
                    return;
            }

            await updateDoc(orderRef, {
                status: newStatusFirestore,
                updatedAt: new Date(), // Update the timestamp
            });

            // No need to re-fetch orders here, onSnapshot will handle the update automatically
            // if (merchantId) {
            //     fetchOrders(merchantId, activeTab); // Re-fetch orders for the current tab
            // }

             Alert.alert('Success', `Order ${orderId} status updated to ${newStatusMerchant}`);

         } catch (error) {
             console.error('Error updating order status:', error);
             Alert.alert('Error', 'Failed to update order status.');
             setActionLoading(null); // Clear action loading on error
         }
         setActionLoading(null); // Clear action loading on success
    };

    const getStatusColor = (status: Order['status']) => {
        switch (status) {
            case 'processing':
            case 'confirmed':
                 return '#FFA000'; // Pending/Confirmed (Orange)
            case 'preparing':
                 return '#1976D2'; // Preparing (Blue)
            case 'delivering':
                 return '#43A047'; // Delivering (Green - Ready in merchant app)
            case 'completed':
                 return '#757575'; // Completed (Grey - Delivered in merchant app)
            case 'cancelled':
                 return '#D32F2F'; // Cancelled (Red)
            default:
                 return '#666'; // Default (Grey)
        }
    };

    const getFirestoreStatusForMerchantTab = (statusTab: 'pending' | 'preparing' | 'ready' | 'delivered') => {
        switch (statusTab) {
            case 'pending': return 'Pending Orders';
            case 'preparing': return 'Preparing Orders';
            case 'ready': return 'Ready for Pickup/Delivery';
            case 'delivered': return 'Completed Orders';
            default: return 'Orders';
        }
    };

    if (loading) {
        return (
            <View style={[styles.container, styles.centered]}>
                <ActivityIndicator size="large" color="#CA0606" />
                <Text>Loading Orders...</Text>
            </View>
        );
    }

    if (error) {
         return (
            <View style={[styles.container, styles.centered]}>
                <Text style={styles.errorText}>{error}</Text>
            </View>
        );
    }

    if (!merchantId) {
         return (
            <View style={[styles.container, styles.centered]}>
                <Text>Please log in as a merchant to view orders.</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={24} color="#333" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Orders ({getFirestoreStatusForMerchantTab(activeTab)})</Text>
                <View style={{ width: 24 }} />
            </View>

            <View style={styles.tabs}>
                {(['pending', 'preparing', 'ready', 'delivered'] as const).map((tab) => (
                    <TouchableOpacity
                        key={tab}
                        style={[styles.tab, activeTab === tab && styles.activeTab]}
                        onPress={() => setActiveTab(tab)}
                    >
                        <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
                            {tab.charAt(0).toUpperCase() + tab.slice(1)}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            <ScrollView style={styles.content}>
                {orders.map(order => (
                    <View key={order.id} style={styles.orderCard}>
                        <View style={styles.orderHeader}>
                            <View>
                                <Text style={styles.orderId}>Order #{order.orderNumber}</Text>
                                <Text style={styles.orderTime}>
                                    {order.createdAt.toDate().toLocaleString()}
                                </Text>
                            </View>
                            <Text style={[styles.orderStatus, { color: getStatusColor(order.status) }]}>
                                {order.status.toUpperCase()}
                            </Text>
                        </View>

                        <View style={styles.customerInfo}>
                            <Text style={styles.customerName}>{order.customerName}</Text>
                        </View>

                        <View style={styles.itemsList}>
                            {order.items.map((item, index) => (
                                <View key={index} style={styles.orderItem}>
                                    <Text style={styles.itemName}>{item.name}</Text>
                                    <Text style={styles.itemQuantity}>x{item.quantity}</Text>
                                    <Text style={styles.itemPrice}>₱{item.price?.toFixed(2) || '0.00'}</Text>
                                </View>
                            ))}
                        </View>

                        <View style={styles.orderFooter}>
                            <Text style={styles.totalAmount}>Total: ₱{order.totalAmount?.toFixed(2) || '0.00'}</Text>
                            <View style={styles.actions}>
                                {order.status === 'processing' || order.status === 'confirmed' ? (
                                    <>
                                        <TouchableOpacity 
                                            style={[styles.actionButton, styles.acceptButton]}
                                            onPress={() => handleUpdateStatus(order.id, 'preparing')}
                                        >
                                            <Text style={styles.actionButtonText}>Accept</Text>
                                        </TouchableOpacity>
                                    </>
                                ) : null}
                                {order.status === 'preparing' && (
                                    <TouchableOpacity 
                                        style={[styles.actionButton, styles.readyButton]}
                                        onPress={() => handleUpdateStatus(order.id, 'ready')}
                                    >
                                        <Text style={styles.actionButtonText}>Mark as Ready (Delivering)</Text>
                                    </TouchableOpacity>
                                )}
                                {order.status === 'delivering' && (
                                    <TouchableOpacity 
                                        style={[styles.actionButton, styles.completeButton]}
                                        onPress={() => handleUpdateStatus(order.id, 'delivered')}
                                    >
                                        <Text style={styles.actionButtonText}>Complete (Delivered)</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>
                    </View>
                ))}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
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
    tabs: {
        flexDirection: 'row',
        padding: 10,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    tab: {
        flex: 1,
        padding: 10,
        alignItems: 'center',
    },
    activeTab: {
        borderBottomWidth: 2,
        borderBottomColor: '#CA0606',
    },
    tabText: {
        color: '#666',
        fontSize: 14,
        fontWeight: '500',
    },
    activeTabText: {
        color: '#CA0606',
        fontWeight: '600',
    },
    content: {
        flex: 1,
        padding: 15,
    },
    orderCard: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 15,
        marginBottom: 15,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    orderHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 10,
    },
    orderId: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    orderTime: {
        fontSize: 12,
        color: '#666',
        marginTop: 2,
    },
    orderStatus: {
        fontSize: 12,
        fontWeight: '600',
    },
    customerInfo: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 15,
    },
    customerName: {
        fontSize: 14,
        fontWeight: '500',
    },
    itemsList: {
        marginBottom: 15,
    },
    orderItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 5,
    },
    itemName: {
        flex: 1,
        fontSize: 14,
    },
    itemQuantity: {
        fontSize: 14,
        color: '#666',
        marginHorizontal: 10,
    },
    itemPrice: {
        fontSize: 14,
        fontWeight: '500',
    },
    orderFooter: {
        borderTopWidth: 1,
        borderTopColor: '#eee',
        paddingTop: 15,
    },
    totalAmount: {
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 10,
    },
    actions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 10,
    },
    actionButton: {
        paddingHorizontal: 15,
        paddingVertical: 8,
        borderRadius: 5,
        minWidth: 100,
        alignItems: 'center',
    },
    actionButtonText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '600',
    },
    acceptButton: {
        backgroundColor: '#43A047',
    },
    readyButton: {
        backgroundColor: '#1976D2',
    },
    completeButton: {
        backgroundColor: '#43A047',
    },
    centered: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    errorText: {
        color: '#D32F2F',
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 20,
    },
}); 