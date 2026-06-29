import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, doc, setDoc, getDocs } from 'firebase/firestore';
import { db } from '../src/config/firebase';
import { SafeAreaView } from 'react-native-safe-area-context';

interface CartItem {
    id: string;
    name: string;
    price: string;
    quantity: number;
    restaurant: string;
    selectedOptions?: string[];
    imageUrl?: string;
    image?: string;
}

interface DeliveryAddress {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    instructions: string;
}

export default function CheckoutPage() {
    const router = useRouter();
    const [cartItems, setCartItems] = useState<CartItem[]>([]);
    const [subtotal, setSubtotal] = useState(0);
    const [deliveryFee, setDeliveryFee] = useState(50); // Fixed delivery fee
    const [total, setTotal] = useState(0);
    const [address, setAddress] = useState<DeliveryAddress>({
        street: '',
        city: '',
        state: '',
        zipCode: '',
        instructions: ''
    });

    useEffect(() => {
        loadCart();
        prefillDefaultAddress();
    }, []);

    useEffect(() => {
        calculateTotal();
    }, [cartItems]);

    const loadCart = async () => {
        try {
            const savedCart = await AsyncStorage.getItem('cart');
            if (savedCart) {
                setCartItems(JSON.parse(savedCart));
            }
        } catch (error) {
            console.error('Error loading cart:', error);
        }
    };

    const calculateTotal = () => {
        const itemsTotal = cartItems.reduce((sum, item) => {
            return sum + (typeof item.price === 'string'
                ? parseFloat(item.price.replace('₱', ''))
                : Number(item.price)) * item.quantity;
        }, 0);
        setSubtotal(itemsTotal);
        setTotal(itemsTotal + deliveryFee);
    };

    const validateForm = () => {
        if (!address.street || !address.city || !address.state || !address.zipCode) {
            Alert.alert('Error', 'Please fill in all address fields');
            return false;
        }
        return true;
    };

    const handleCheckout = async () => {
        if (!validateForm()) return;

        try {
            // For now, use a placeholder for customer info
            // const customerId = 'demo-customer';
            // const customerName = 'Demo User';
            // Assume all items are from the same merchant
            const merchantId = cartItems[0]?.restaurant || 'unknown-merchant';

            console.log('Debug Checkout: First cart item:', cartItems[0]); // Debug log
            console.log('Debug Checkout: Derived merchantId:', merchantId); // Debug log

            const orderData = {
                // Use real user info fetched in payment.tsx
                // customerId,
                // customerName,
                merchantId,
                items: cartItems.map(item => ({
                    id: item.id,
                    name: item.name,
                    price: typeof item.price === 'string'
                        ? parseFloat(item.price.replace('₱', ''))
                        : Number(item.price),
                    quantity: item.quantity,
                    image: item.imageUrl || item.image || '',
                })),
                orderType: 'delivery',
                deliveryAddress: {
                    street: address.street,
                    city: address.city,
                    state: address.state,
                    zipCode: address.zipCode,
                    instructions: address.instructions,
                },
                subtotal: subtotal,
                deliveryFee: deliveryFee,
                total: total,
                status: 'pending',
                createdAt: new Date(),
                updatedAt: new Date(),
            };
            router.push({
                pathname: '/payment',
                params: { orderData: JSON.stringify(orderData) }
            });
        } catch (error) {
            console.error('Error processing order:', error);
            Alert.alert('Error', 'Failed to process your order. Please try again.');
        }
    };

    // Prefill address fields with default address if available
    const prefillDefaultAddress = async () => {
        try {
            const userInfo = await AsyncStorage.getItem('userData');
            if (!userInfo) return;
            const user = JSON.parse(userInfo);
            if (!user.uid) return;
            const addressesRef = collection(db, 'users', user.uid, 'addresses');
            const snapshot = await getDocs(addressesRef);
            let foundDefault: any = null;
            snapshot.forEach(docSnap => {
                const addr = docSnap.data();
                if (addr.isDefault) {
                    foundDefault = addr;
                }
            });
            if (foundDefault) {
                setAddress({
                    street: foundDefault.street || '',
                    city: foundDefault.city || '',
                    state: foundDefault.state || '',
                    zipCode: foundDefault.zipCode || '',
                    instructions: foundDefault.instructions || ''
                });
            }
        } catch (error) {
            console.error('Error pre-filling default address:', error);
        }
    };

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
                <Text style={styles.headerTitle}>Checkout</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView style={styles.content}>
                {/* Delivery Address */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Delivery Address</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Street Address"
                        value={address.street}
                        onChangeText={(text) => setAddress({...address, street: text})}
                    />
                    <TextInput
                        style={styles.input}
                        placeholder="City"
                        value={address.city}
                        onChangeText={(text) => setAddress({...address, city: text})}
                    />
                    <TextInput
                        style={styles.input}
                        placeholder="State/Province"
                        value={address.state}
                        onChangeText={(text) => setAddress({...address, state: text})}
                    />
                    <TextInput
                        style={styles.input}
                        placeholder="ZIP Code"
                        value={address.zipCode}
                        onChangeText={(text) => setAddress({...address, zipCode: text})}
                        keyboardType="numeric"
                    />
                    <TextInput
                        style={[styles.input, styles.textArea]}
                        placeholder="Delivery Instructions (Optional)"
                        value={address.instructions}
                        onChangeText={(text) => setAddress({...address, instructions: text})}
                        multiline
                        numberOfLines={3}
                    />
                </View>

                {/* Order Summary */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Order Summary</Text>
                    {cartItems.map((item, index) => (
                        <View key={index} style={styles.summaryItem}>
                            <View style={styles.summaryItemLeft}>
                                <Text style={styles.summaryItemName}>
                                    {item.name} × {item.quantity}
                                </Text>
                                <Text style={styles.summaryItemRestaurant}>
                                    {item.restaurant}
                                </Text>
                                {item.selectedOptions && item.selectedOptions.length > 0 && (
                                    <View style={styles.addOnsContainer}>
                                        <Text style={styles.addOnsTitle}>Add-ons:</Text>
                                        {item.selectedOptions.map((option, optionIndex) => (
                                            <Text key={optionIndex} style={styles.addOnItem}>
                                                • {option}
                                            </Text>
                                        ))}
                                    </View>
                                )}
                            </View>
                            <Text style={styles.summaryItemPrice}>
                                ₱{(
                                    (typeof item.price === 'string'
                                        ? parseFloat(item.price.replace('₱', ''))
                                        : Number(item.price)) * item.quantity
                                ).toFixed(2)}
                            </Text>
                        </View>
                    ))}
                    <View style={styles.divider} />
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Subtotal</Text>
                        <Text style={styles.summaryValue}>₱{subtotal.toFixed(2)}</Text>
                    </View>
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Delivery Fee</Text>
                        <Text style={styles.summaryValue}>₱{deliveryFee.toFixed(2)}</Text>
                    </View>
                    <View style={[styles.summaryRow, styles.totalRow]}>
                        <Text style={styles.totalLabel}>Total</Text>
                        <Text style={styles.totalValue}>₱{total.toFixed(2)}</Text>
                    </View>
                </View>
            </ScrollView>

            {/* Checkout Button */}
            {cartItems.length > 0 && (
            <View style={styles.bottomButton}>
                <TouchableOpacity 
                    style={styles.checkoutButton}
                    onPress={handleCheckout}
                >
                    <Text style={styles.checkoutButtonText}>
                        Continue to Payment - ₱{total.toFixed(2)}
                    </Text>
                </TouchableOpacity>
            </View>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 15,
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
    },
    section: {
        padding: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 15,
    },
    input: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        padding: 12,
        marginBottom: 10,
        fontSize: 16,
    },
    textArea: {
        height: 80,
        textAlignVertical: 'top',
    },
    paymentOption: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 15,
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        marginBottom: 10,
    },
    selectedPayment: {
        borderColor: '#CA0606',
        backgroundColor: '#FFF0F0',
    },
    paymentText: {
        flex: 1,
        marginLeft: 10,
        fontSize: 16,
    },
    selectedPaymentText: {
        color: '#CA0606',
    },
    summaryItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    summaryItemLeft: {
        flex: 1,
    },
    summaryItemName: {
        fontSize: 16,
        marginBottom: 4,
    },
    summaryItemRestaurant: {
        fontSize: 14,
        color: '#666',
    },
    summaryItemPrice: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    divider: {
        height: 1,
        backgroundColor: '#eee',
        marginVertical: 15,
    },
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    summaryLabel: {
        fontSize: 14,
        color: '#666',
    },
    summaryValue: {
        fontSize: 14,
        fontWeight: 'bold',
    },
    totalRow: {
        marginTop: 10,
    },
    totalLabel: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    totalValue: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#CA0606',
    },
    bottomButton: {
        padding: 15,
        borderTopWidth: 1,
        borderTopColor: '#eee',
    },
    checkoutButton: {
        backgroundColor: '#CA0606',
        padding: 15,
        borderRadius: 8,
        alignItems: 'center',
    },
    checkoutButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    },
    addOnsContainer: {
        marginTop: 4,
    },
    addOnsTitle: {
        fontSize: 12,
        color: '#666',
        marginBottom: 2,
    },
    addOnItem: {
        fontSize: 12,
        color: '#666',
        marginLeft: 8,
    },
}); 