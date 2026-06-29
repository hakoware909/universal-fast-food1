import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from '../src/config/firebase'; // Assuming auth is exported from here
import { collection, query, where, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { db } from '../src/config/firebase'; // Assuming db is exported from here
import { SafeAreaView } from 'react-native-safe-area-context'; // Import SafeAreaView

interface OrderItem {
    id: string;
    name: string;
    price: string;
    quantity: number;
    restaurant: string;
    selectedOptions?: string[];
    image?: string; // Assuming image URL might be here
}

interface Order {
    id: string; // Firestore document ID
    orderNumber: string; // The UFF- timestamp ID
    customerId: string;
    customerName: string;
    customerEmail?: string;
    customerPhone?: string;
    merchantId: string; // ID of the merchant
    items: OrderItem[];
    subtotal: number;
    deliveryFee: number;
    totalAmount: number; // Changed from total
    deliveryAddress: { // Matches Firestore structure
        street?: string;
        city?: string;
        state?: string;
        zipCode?: string;
        instructions?: string;
    };
    paymentMethod: { // Stored as an object in Firestore
        id: string;
        type: 'cash' | 'card' | 'gcash' | 'maya';
        isDefault: boolean;
    };
    status: 'processing' | 'confirmed' | 'preparing' | 'delivering' | 'completed' | 'cancelled'; // Updated statuses
    createdAt: Timestamp; // Firestore Timestamp
    updatedAt: Timestamp; // Firestore Timestamp
}

export default function OrdersPage() {
    const router = useRouter();
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        loadOrders();
    }, []);

    const loadOrders = async () => {
        setLoading(true);
        setError(null);
        try {
            const user = auth.currentUser;
            if (!user) {
                // User is not logged in, redirect or show message
                setLoading(false);
                // router.replace('/login'); // Optional: redirect to login
                setError('Please log in to view your orders.');
                setOrders([]); // Clear any old orders
                return;
            }

            const ordersRef = collection(db, 'orders');
            const q = query(
                ordersRef,
                where('customerId', '==', user.uid),
                orderBy('createdAt', 'desc')
            );

            const querySnapshot = await getDocs(q);
            const fetchedOrders = querySnapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id, // Explicitly set id to doc.id
                    orderNumber: data.orderNumber,
                    customerId: data.customerId,
                    customerName: data.customerName,
                    customerEmail: data.customerEmail,
                    customerPhone: data.customerPhone,
                    merchantId: data.merchantId,
                    items: data.items,
                    subtotal: data.subtotal,
                    deliveryFee: data.deliveryFee,
                    totalAmount: data.totalAmount, // Changed from data.total
                    deliveryAddress: data.deliveryAddress,
                    paymentMethod: data.paymentMethod,
                    status: data.status,
                    createdAt: data.createdAt as Timestamp,
                    updatedAt: data.updatedAt as Timestamp,
                } as Order; // Cast the final object to Order
            });

            setOrders(fetchedOrders);
            setLoading(false);

        } catch (error) {
            console.error('Error loading orders:', error);
            setError('Failed to load orders. Please try again.');
            setLoading(false);
            setOrders([]); // Clear orders on error
        }
    };

    const getStatusColor = (status: Order['status']) => {
        switch (status) {
            case 'processing':
                return '#f39c12';
            case 'confirmed':
                return '#3498db'; // Or a different shade of blue
            case 'preparing':
                return '#e67e22'; // Orange/brown
            case 'delivering':
                return '#2ecc71'; // Green
            case 'completed':
                return '#27ae60'; // Darker green
            case 'cancelled':
                return '#e74c3c'; // Red
            default:
                return '#95a5a6'; // Grey
        }
    };

    const formatDate = (timestamp: Timestamp) => {
        if (!timestamp || !timestamp.toDate) return 'Invalid Date';
        const date = timestamp.toDate();
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true, // Added hour12 for AM/PM
        });
    };

    const getPaymentLabel = (paymentMethod: Order['paymentMethod']) => {
        if (!paymentMethod) return 'N/A';
        switch (paymentMethod.type) {
            case 'cash': return 'Cash on Delivery';
            case 'card': return 'Credit/Debit Card';
            case 'gcash': return 'GCash';
            case 'maya': return 'Maya';
            default: return paymentMethod.type || 'Other';
        }
    };

    if (loading) {
        return (
            <View style={styles.container}>
                <Text>Loading Orders...</Text>
            </View>
        );
    }

    if (error) {
         return (
             <View style={styles.emptyContainer}>
                <Ionicons name="receipt-outline" size={80} color="#ccc" />
                <Text style={styles.emptyTextTitle}>No Orders Found</Text>
                <Text style={styles.emptyText}>You don't have any past orders.</Text>
                {auth.currentUser ? (
                    <TouchableOpacity style={styles.loginButton} onPress={loadOrders}>
                        <Text style={styles.loginButtonText}>Refresh</Text>
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity style={styles.loginButton} onPress={() => router.push('/login')}>
                        <Text style={styles.loginButtonText}>Login to see your orders</Text>
                    </TouchableOpacity>
                )}
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity 
                    style={styles.backButton}
                    onPress={() => router.back()}
                >
                    <Ionicons name="arrow-back" size={24} color="#333" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>My Orders</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView style={styles.content}>
                {orders.length > 0 ? (
                    orders.map((order) => (
                        <TouchableOpacity 
                            key={order.id} 
                            style={styles.orderCard} 
                            onPress={() => router.push({ pathname: '/order-details', params: { orderId: order.id } })}
                        >
                            <View style={styles.orderHeader}>
                                <View>
                                    <Text style={styles.orderId}>Order #{order.orderNumber}</Text>
                                    <Text style={styles.orderDate}>
                                        {formatDate(order.createdAt)}
                                    </Text>
                                </View>
                                <View style={[
                                    styles.statusBadge,
                                    { backgroundColor: getStatusColor(order.status) }
                                ]}>
                                    <Text style={styles.statusText}>
                                        {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                                    </Text>
                                </View>
                            </View>

                            <View style={styles.orderItems}>
                                {order.items.map((item, index) => (
                                    <View key={index} style={styles.orderItem}>
                                        <View style={styles.itemInfo}>
                                            <Text style={styles.itemName}>
                                                {item.name} × {item.quantity}
                                            </Text>
                                            {item.restaurant ? (
                                                <Text style={styles.itemRestaurant}>
                                                    {item.restaurant}
                                                </Text>
                                            ) : null}
                                        </View>
                                        <Text style={styles.itemPriceTotal}>
                                            ₱{((typeof item.price === 'string' ? parseFloat(item.price.replace('₱', '')) : Number(item.price ?? 0)) * (item.quantity ?? 0))?.toFixed(2) || '0.00'}
                                        </Text>
                                    </View>
                                ))}
                            </View>

                            <View style={styles.divider} />

                            <View style={styles.orderDetails}>
                                {order.deliveryAddress && (
                                     <View style={styles.detailRow}>
                                        <Text style={styles.detailLabel}>Delivery Address</Text>
                                        <Text style={[styles.addressDetailValue, { flexShrink: 1 }]}>
                                            {[order.deliveryAddress.street, order.deliveryAddress.city, order.deliveryAddress.state, order.deliveryAddress.zipCode].filter(Boolean).join(', ')}
                                            {order.deliveryAddress.instructions ? ` (${order.deliveryAddress.instructions})` : ''}
                                        </Text>
                                    </View>
                                )}
                                <View style={styles.detailRow}>
                                    <Text style={styles.detailLabel}>Payment Method</Text>
                                    <Text style={styles.detailValue}>
                                        {getPaymentLabel(order.paymentMethod)}
                                    </Text>
                                </View>
                                 <View style={styles.detailRow}>
                                    <Text style={styles.detailLabel}>Total</Text>
                                    <Text style={styles.totalAmount}>
                                        ₱{order.totalAmount.toFixed(2)}
                                    </Text>
                                </View>
                            </View>
                        </TouchableOpacity>
                    ))
                ) : (
                    <View style={styles.emptyContainer}>
                        <Ionicons name="receipt-outline" size={80} color="#ccc" />
                        <Text style={styles.emptyTextTitle}>No Orders Found</Text>
                        <Text style={styles.emptyText}>You don't have any past orders. Start ordering now!</Text>
                        <TouchableOpacity style={styles.loginButton} onPress={() => router.push('/')}>
                             <Text style={styles.loginButtonText}>Browse Restaurants</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8f8f8',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 15,
        paddingHorizontal: 15,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    backButton: {
        position: 'absolute',
        left: 15,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#333',
    },
    content: {
        flex: 1,
        paddingHorizontal: 15,
        paddingTop: 10,
    },
    orderCard: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 15,
        marginBottom: 15,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 5,
        elevation: 3,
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
        color: '#333',
    },
    orderDate: {
        fontSize: 13,
        color: '#666',
        marginTop: 4,
    },
    statusBadge: {
        paddingVertical: 5,
        paddingHorizontal: 12,
        borderRadius: 15,
    },
    statusText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: 'bold',
    },
    orderItems: {
        marginBottom: 10,
    },
    orderItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 8,
    },
    itemInfo: {
        flex: 1,
    },
    itemName: {
        fontSize: 15,
        color: '#333',
        fontWeight: '500',
    },
    itemRestaurant: {
        fontSize: 13,
        color: '#888',
        marginTop: 2,
    },
    itemPriceTotal: {
        fontSize: 15,
        fontWeight: 'bold',
        color: '#333',
    },
    divider: {
        height: 1,
        backgroundColor: '#eee',
        marginVertical: 10,
    },
    orderDetails: {
    },
    detailRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 8,
        alignItems: 'center', // Align items for better layout
    },
    detailLabel: {
        fontSize: 14,
        color: '#666',
        fontWeight: '500',
    },
    detailValue: {
        fontSize: 14,
        color: '#333',
        fontWeight: 'bold',
    },
    addressDetailValue: {
        fontSize: 14,
        color: '#333',
        fontWeight: '500',
        textAlign: 'right', // Align to the right
        flex: 1, // Take available space
        marginLeft: 10,
    },
    totalAmount: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#CA0606', // Use a prominent color
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
        backgroundColor: '#fff',
    },
    emptyTextTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#333',
        marginTop: 20,
        marginBottom: 10,
    },
    emptyText: {
        fontSize: 16,
        color: '#666',
        textAlign: 'center',
        marginBottom: 25,
    },
    loginButton: {
        backgroundColor: '#CA0606',
        paddingVertical: 12,
        paddingHorizontal: 30,
        borderRadius: 25,
    },
    loginButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    },
}); 