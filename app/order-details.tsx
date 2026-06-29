import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../src/config/firebase';
import { Timestamp } from 'firebase/firestore';
import { SafeAreaView } from 'react-native-safe-area-context';

interface OrderItem {
    id: string;
    name: string;
    price: number; // Store price as number
    quantity: number;
    restaurant: string;
    selectedOptions?: string[];
    image?: string;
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
    totalAmount: number; // Changed from total
    deliveryAddress?: { // Make optional
        street?: string;
        city?: string;
        state?: string;
        zipCode?: string;
        instructions?: string;
    };
    paymentMethod: { // Stored as an object
        id: string;
        type: 'cash' | 'card' | 'gcash' | 'maya';
        isDefault: boolean;
    };
    status: 'processing' | 'confirmed' | 'preparing' | 'delivering' | 'completed' | 'cancelled';
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export default function OrderDetailsPage() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const { orderId } = params;

    const [order, setOrder] = useState<Order | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (orderId && typeof orderId === 'string') {
            fetchOrderDetails(orderId);
        } else {
            setError('Invalid Order ID.');
            setLoading(false);
        }
    }, [orderId]);

    const fetchOrderDetails = async (id: string) => {
        setLoading(true);
        setError(null);
        try {
            const orderDocRef = doc(db, 'orders', id);
            const orderDoc = await getDoc(orderDocRef);

            if (orderDoc.exists()) {
                setOrder({ id: orderDoc.id, ...orderDoc.data() } as Order);
                setLoading(false);
            } else {
                setError('Order not found.');
                setLoading(false);
            }
        } catch (error) {
            console.error('Error fetching order details:', error);
            setError('Failed to load order details.');
            setLoading(false);
        }
    };

    const getStatusColor = (status: Order['status']) => {
        switch (status) {
            case 'processing':
                return '#f39c12';
            case 'confirmed':
                return '#3498db';
            case 'preparing':
                return '#e67e22';
            case 'delivering':
                return '#2ecc71';
            case 'completed':
                return '#27ae60';
            case 'cancelled':
                return '#e74c3c';
            default:
                return '#95a5a6';
        }
    };

    const formatDate = (timestamp: Timestamp | undefined) => {
        if (!timestamp || !timestamp.toDate) return 'N/A';
        const date = timestamp.toDate();
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
        });
    };

    const getPaymentLabel = (paymentMethod: Order['paymentMethod'] | undefined) => {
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
            <View style={[styles.container, styles.centered]}>
                <ActivityIndicator size="large" color="#CA0606" />
                <Text style={styles.loadingText}>Loading Order Details...</Text>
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

    if (!order) {
        return (
            <View style={[styles.container, styles.centered]}>
                <Text style={styles.errorText}>Order details not available.</Text>
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity 
                    style={styles.backButton}
                    onPress={() => router.back()}
                >
                    <Ionicons name="arrow-back" size={24} color="#333" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Order Details</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView style={styles.content}>
                <View style={styles.summaryCard}>
                    <Text style={styles.summaryTitle}>Order Summary</Text>
                    
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Order #:</Text>
                        <Text style={styles.summaryValue}>{order.orderNumber}</Text>
                    </View>
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Date Placed:</Text>
                        <Text style={styles.summaryValue}>{formatDate(order.createdAt)}</Text>
                    </View>
                    <View style={styles.summaryRow}>
                         <Text style={styles.summaryLabel}>Status:</Text>
                         <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.status) }]}>
                             <Text style={styles.statusText}>{order.status.charAt(0).toUpperCase() + order.status.slice(1)}</Text>
                         </View>
                    </View>
                </View>

                <View style={styles.itemsCard}>
                    <Text style={styles.itemsTitle}>Items</Text>
                    {order.items.map((item, index) => (
                        <View key={index} style={styles.itemRow}>
                            {item.image ? (
                                <Image source={{ uri: item.image }} style={styles.itemImage} />
                            ) : null}
                            <View style={styles.itemDetails}>
                                <Text style={styles.itemName}>{item.name}</Text>
                                <Text style={styles.itemQuantity}>Quantity: {item.quantity}</Text>
                                {item.restaurant ? (
                                    <Text style={styles.itemRestaurant}>From: {item.restaurant}</Text>
                                ) : null}
                                {item.selectedOptions && item.selectedOptions.length > 0 && (
                                    <View>
                                        <Text style={styles.optionsTitle}>Options:</Text>
                                        {item.selectedOptions.map((option, optIndex) => (
                                            <Text key={optIndex} style={styles.optionText}>- {option}</Text>
                                        ))}
                                    </View>
                                )}
                            </View>
                            <Text style={styles.itemTotalPrice}>₱{(Number(item.price ?? 0) * Number(item.quantity ?? 0))?.toFixed(2) || '0.00'}</Text>
                        </View>
                    ))}
                </View>

                {order.deliveryAddress && ( // Only show if delivery address exists
                    <View style={styles.deliveryCard}>
                        <Text style={styles.cardTitle}>Delivery Information</Text>
                        <View style={styles.infoRow}>
                             <Ionicons name="location-outline" size={20} color="#666" />
                             <View style={styles.infoDetails}>
                                <Text style={styles.infoLabel}>Address:</Text>
                                <Text style={styles.infoValue}>
                                    {[order.deliveryAddress.street, order.deliveryAddress.city, order.deliveryAddress.state, order.deliveryAddress.zipCode].filter(Boolean).join(', ')}
                                </Text>
                                {order.deliveryAddress.instructions ? (
                                     <Text style={styles.infoValue}>Instructions: {order.deliveryAddress.instructions}</Text>
                                ) : null}
                             </View>
                        </View>
                    </View>
                )}

                <View style={styles.paymentCard}>
                    <Text style={styles.cardTitle}>Payment Information</Text>
                     <View style={styles.infoRow}>
                         <Ionicons name="card-outline" size={20} color="#666" />
                         <View style={styles.infoDetails}>
                             <Text style={styles.infoLabel}>Method:</Text>
                             <Text style={styles.infoValue}>{getPaymentLabel(order.paymentMethod)}</Text>
                         </View>
                     </View>
                </View>

                <View style={styles.totalCard}>
                     <Text style={styles.cardTitle}>Total</Text>
                     <View style={styles.summaryRow}>
                         <Text style={styles.summaryLabel}>Subtotal:</Text>
                         <Text style={styles.summaryValue}>₱{order.subtotal?.toFixed(2) || '0.00'}</Text>
                     </View>
                     {order.deliveryFee > 0 && (
                          <View style={styles.summaryRow}>
                             <Text style={styles.summaryLabel}>Delivery Fee:</Text>
                             <Text style={styles.summaryValue}>₱{order.deliveryFee?.toFixed(2) || '0.00'}</Text>
                         </View>
                     )}
                     <View style={styles.divider} />
                     <View style={[styles.summaryRow, styles.totalRow]}>
                         <Text style={styles.summaryLabel}>Order Total:</Text>
                         <Text style={styles.totalAmountValue}>₱{order.totalAmount?.toFixed(2) || '0.00'}</Text>
                     </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    centered: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 10,
        fontSize: 16,
        color: '#666',
    },
    errorText: {
        fontSize: 16,
        color: '#e74c3c',
        textAlign: 'center',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 15,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    backButton: {
        padding: 8,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: 'bold',
    },
    content: {
        flex: 1,
        padding: 15,
    },
    // Card Styles
    summaryCard: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 15,
        marginBottom: 15,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    itemsCard: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 15,
        marginBottom: 15,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    deliveryCard: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 15,
        marginBottom: 15,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    paymentCard: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 15,
        marginBottom: 15,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    totalCard: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 15,
        marginBottom: 15,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    // Titles
    summaryTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 10,
        paddingBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
     itemsTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 10,
        paddingBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    cardTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 10,
        paddingBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    // Summary Rows
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    summaryLabel: {
        fontSize: 16,
        color: '#666',
    },
    summaryValue: {
        fontSize: 16,
        fontWeight: '600',
        color: '#333',
    },
    // Status Badge (reused from orders.tsx)
    statusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 15,
        minWidth: 80,
        alignItems: 'center',
        marginLeft: 10,
    },
    statusText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: 'bold',
    },
    // Item Row
    itemRow: {
        flexDirection: 'row',
        alignItems: 'flex-start', // Align items to top
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
        marginBottom: 8,
    },
    itemImage: {
        width: 60,
        height: 60,
        borderRadius: 8,
        marginRight: 10,
        backgroundColor: '#eee', // Placeholder background
    },
    itemDetails: {
        flex: 1,
        marginRight: 10,
    },
    itemName: {
        fontSize: 16,
        fontWeight: '600',
        color: '#333',
        marginBottom: 4,
    },
    itemQuantity: {
        fontSize: 14,
        color: '#666',
        marginBottom: 4,
    },
    itemRestaurant: {
        fontSize: 12,
        color: '#999',
    },
    optionsTitle: {
        fontSize: 12,
        fontWeight: '600',
        color: '#666',
    },
    optionText: {
        fontSize: 12,
        color: '#666',
    },
    itemTotalPrice: {
        fontSize: 16,
        fontWeight: '600',
        color: '#333',
    },
    // Delivery Card
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    infoDetails: {
        flex: 1,
        marginLeft: 10,
    },
    infoLabel: {
        fontSize: 16,
        color: '#666',
    },
    infoValue: {
        fontSize: 16,
        color: '#333',
    },
    // Grand Total Row
    grandTotalRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 8,
    },
    grandTotalLabel: {
        fontSize: 16,
        fontWeight: '600',
        color: '#333',
    },
    grandTotalValue: {
        fontSize: 16,
        fontWeight: '600',
        color: '#333',
    },
    divider: {
        height: 1,
        backgroundColor: '#eee',
        marginVertical: 10,
    },
    totalRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 8,
    },
    totalAmountValue: {
        fontSize: 16,
        fontWeight: '600',
        color: '#333',
    },
}); 