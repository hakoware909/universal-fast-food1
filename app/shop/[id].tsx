import React, { useState, useEffect } from 'react';
import { View, Text, Image, ScrollView, StyleSheet, TouchableOpacity, Alert, Animated } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getMerchantProducts } from '../../src/services/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../src/config/firebase';
import { SafeAreaView } from 'react-native-safe-area-context';

interface CartItem {
    id: string;
    name: string;
    price: string | number;
    image: any;
    imageUrl?: string;
    quantity: number;
    restaurant: string;
    selectedOptions?: string[];
}

export default function ShopPage() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const [cartItemCount, setCartItemCount] = useState(0);
    const badgeScale = new Animated.Value(1);
    const [merchant, setMerchant] = useState<any>(null);
    const [products, setProducts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('');

    // Load cart count on mount and when it changes
    useEffect(() => {
        loadCartCount();
        const interval = setInterval(loadCartCount, 1000);
        return () => clearInterval(interval);
    }, []);

    // Load merchant and products on mount
    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            setError('');
            try {
                const merchantDoc = await getDoc(doc(db, 'merchants', id as string));
                if (!merchantDoc.exists()) throw new Error('Merchant not found');
                setMerchant({ id, ...merchantDoc.data() });
                const prods = await getMerchantProducts(id as string);
                setProducts(prods);
            } catch (err: any) {
                setError(err.message || 'Failed to load shop');
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [id]);

    const loadCartCount = async () => {
        try {
            const savedCart = await AsyncStorage.getItem('cart');
            if (savedCart) {
                const cart = JSON.parse(savedCart);
                const totalItems = cart.reduce((sum: number, item: any) => sum + item.quantity, 0);
                setCartItemCount(totalItems);
            }
        } catch (error) {
            console.error('Error loading cart count:', error);
        }
    };

    const animateCartBadge = () => {
        Animated.sequence([
            Animated.timing(badgeScale, {
                toValue: 1.3,
                duration: 150,
                useNativeDriver: true,
            }),
            Animated.timing(badgeScale, {
                toValue: 1,
                duration: 150,
                useNativeDriver: true,
            }),
        ]).start();
    };

    const addToCart = async (item: any) => {
        try {
            const itemId = `${id}-${item.name.toLowerCase().replace(/\s+/g, '-')}`;
            const savedCart = await AsyncStorage.getItem('cart');
            let cart: CartItem[] = savedCart ? JSON.parse(savedCart) : [];
            
            const existingItemIndex = cart.findIndex(cartItem => cartItem.id === itemId);
            
            if (existingItemIndex >= 0) {
                cart[existingItemIndex].quantity += 1;
                Alert.alert('Success', 'Item quantity updated in cart');
            } else {
                cart.push({
                    id: itemId,
                    name: item.name,
                    price: item.price,
                    imageUrl: item.imageUrl || item.image || '',
                    image: item.imageUrl || item.image || '',
                    quantity: 1,
                    restaurant: merchant.id
                });
                Alert.alert('Success', 'Item added to cart');
            }
            
            await AsyncStorage.setItem('cart', JSON.stringify(cart));
            await loadCartCount();
            animateCartBadge();
        } catch (error) {
            console.error('Error adding to cart:', error);
            Alert.alert('Error', 'Failed to add item to cart');
        }
    };

    // Extract unique categories from products
    const categories = Array.from(new Set(products.map((p: any) => p.category).filter(Boolean)));
    // Filter products by selected category
    const filteredProducts = selectedCategory ? products.filter((p: any) => p.category === selectedCategory) : products;

    if (loading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <Text>Loading shop...</Text>
            </View>
        );
    }
    if (error || !merchant) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <Text>{error || 'Shop not found.'}</Text>
            </View>
        );
    }

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
            {/* Header with Background */}
            <View style={styles.headerBackground}>
                <View style={styles.header}>
                    <TouchableOpacity 
                        style={styles.backButton}
                        onPress={() => router.back()}
                    >
                        <Ionicons name="arrow-back" size={24} color="#fff" />
                    </TouchableOpacity>
                    <TouchableOpacity 
                        style={styles.cartButton}
                        onPress={() => router.push('/cart')}
                    >
                        <View>
                            <Ionicons name="cart-outline" size={24} color="#fff" />
                            {cartItemCount > 0 && (
                                <Animated.View 
                                    style={[
                                        styles.cartBadge,
                                        { transform: [{ scale: badgeScale }] }
                                    ]}
                                >
                                    <Text style={styles.cartBadgeText}>{cartItemCount}</Text>
                                </Animated.View>
                            )}
                        </View>
                    </TouchableOpacity>
                </View>
                
                {/* Shop Info */}
                <View style={styles.shopInfo}>
                    <Image source={{ uri: merchant.logo }} style={styles.shopLogo} />
                    <Text style={styles.shopName}>
                        {merchant.displayName || merchant.businessName || merchant.name}
                    </Text>
                    <View style={styles.shopStats}>
                        <View style={styles.stat}>
                            <Ionicons name="star" size={16} color="#FFD700" />
                            <Text style={styles.statText}>{merchant.rating}</Text>
                        </View>
                        <View style={styles.stat}>
                            <Ionicons name="time-outline" size={16} color="#fff" />
                            <Text style={styles.statText}>{merchant.deliveryTime}</Text>
                        </View>
                    </View>
                </View>
            </View>

            <ScrollView style={styles.content}>
                {/* Description */}
                <View style={styles.section}>
                    <Text style={styles.description}>{merchant.description}</Text>
                </View>

                {/* Special Offers */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Special Offers</Text>
                    {(merchant.specialOffers ?? []).map((offer: string, index: number) => (
                        <View key={index} style={styles.offerCard}>
                            <Ionicons name="gift-outline" size={24} color="#CA0606" />
                            <Text style={styles.offerText}>{offer}</Text>
                        </View>
                    ))}
                </View>

                {/* Categories */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Categories</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoriesContainer}>
                        <TouchableOpacity
                            style={[styles.categoryButton, !selectedCategory && { backgroundColor: '#CA0606' }]}
                            onPress={() => setSelectedCategory('')}
                        >
                            <Text style={[styles.categoryText, !selectedCategory && { color: '#fff', fontWeight: 'bold' }]}>All</Text>
                        </TouchableOpacity>
                        {categories.map((category: string, index: number) => (
                            <TouchableOpacity
                                key={index}
                                style={[styles.categoryButton, selectedCategory === category && { backgroundColor: '#CA0606' }]}
                                onPress={() => setSelectedCategory(category)}
                            >
                                <Text style={[styles.categoryText, selectedCategory === category && { color: '#fff', fontWeight: 'bold' }]}>{category}</Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>

                {/* Popular Items */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Popular Items</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.popularItemsContainer}>
                        {filteredProducts.map((item: any, index: number) => (
                            <View key={index} style={styles.popularItemCard}>
                                <Image source={{ uri: item.imageUrl || item.image }} style={styles.itemImage} />
                                <Text style={styles.itemName}>{item.name}</Text>
                                <Text style={styles.itemPrice}>
                                    ₱{(
                                        typeof item.price === 'string'
                                            ? parseFloat(item.price.replace('₱', ''))
                                            : Number(item.price)
                                    ).toFixed(2)}
                                </Text>
                                <Text style={styles.itemDescription} numberOfLines={2}>
                                    {item.description}
                                </Text>
                                <TouchableOpacity 
                                    style={styles.addToCartButton}
                                    onPress={() => addToCart(item)}
                                >
                                    <Ionicons name="cart-outline" size={20} color="#fff" />
                                    <Text style={styles.addToCartText}>Add to Cart</Text>
                                </TouchableOpacity>
                            </View>
                        ))}
                    </ScrollView>
                </View>

                {/* Full Menu */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Full Menu</Text>
                    {filteredProducts.map((item: any, index: number) => (
                         <View key={index} style={styles.menuItemCard}>
                            <View style={styles.itemDetails}>
                                <Text style={styles.itemName}>{item.name}</Text>
                                <Text style={styles.itemDescription} numberOfLines={2}>
                                    {item.description}
                                </Text>
                                <Text style={styles.itemPrice}>
                                    ₱{(
                                        typeof item.price === 'string'
                                            ? parseFloat(item.price.replace('₱', ''))
                                            : Number(item.price)
                                    ).toFixed(2)}
                                </Text>
                            </View>
                            <View style={styles.itemImageContainer}>
                                 <Image source={{ uri: item.imageUrl || item.image }} style={styles.menuItemImage} />
                                <TouchableOpacity
                                    style={styles.addToCartButtonAbsolute}
                                    onPress={() => addToCart(item)}
                                >
                                    <Ionicons name="add-circle-outline" size={24} color="#CA0606" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    ))}
                </View>

                {/* Padding at the bottom */}
                <View style={{ height: 20 }} />

            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    headerBackground: {
        backgroundColor: '#CA0606',
        paddingBottom: 20,
    },
    header: {
        height: 60,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 15,
        justifyContent: 'space-between',
    },
    backButton: {
        padding: 8,
    },
    cartButton: {
        padding: 8,
    },
    cartBadge: {
        position: 'absolute',
        right: -8,
        top: -8,
        backgroundColor: '#fff',
        borderRadius: 10,
        minWidth: 20,
        height: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cartBadgeText: {
        color: '#CA0606',
        fontSize: 12,
        fontWeight: 'bold',
    },
    content: {
        flex: 1,
        backgroundColor: '#fff',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        marginTop: -20,
        paddingHorizontal: 15,
    },
    shopInfo: {
        alignItems: 'center',
        padding: 20,
    },
    shopLogo: {
        width: 70,
        height: 70,
        borderRadius: 35,
        marginBottom: 8,
        backgroundColor: '#fff',
        borderWidth: 2,
        borderColor: '#fff',
    },
    shopName: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 8,
        color: '#fff',
        textAlign: 'center',
    },
    shopStats: {
        flexDirection: 'row',
        gap: 20,
    },
    stat: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    statText: {
        color: '#fff',
        fontSize: 14,
    },
    section: {
        padding: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    description: {
        fontSize: 14,
        color: '#666',
        lineHeight: 20,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 15,
        color: '#333',
    },
    offerCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        padding: 15,
        borderRadius: 10,
        marginBottom: 10,
        gap: 10,
        borderWidth: 1,
        borderColor: '#eee',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    offerText: {
        fontSize: 14,
        color: '#333',
        flex: 1,
    },
    categoriesContainer: {
        flexDirection: 'row',
    },
    categoryButton: {
        paddingHorizontal: 20,
        paddingVertical: 10,
        backgroundColor: '#f0f0f0',
        borderRadius: 20,
        marginRight: 10,
    },
    categoryText: {
        fontSize: 14,
        color: '#333',
    },
    popularItemsContainer: {
        flexDirection: 'row',
    },
    popularItemCard: {
        width: 220,
        backgroundColor: '#fff',
        borderRadius: 20,
        padding: 16,
        marginRight: 20,
        borderWidth: 1,
        borderColor: '#eee',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
        alignItems: 'center',
    },
    itemImage: {
        width: 120,
        height: 120,
        borderRadius: 60,
        marginBottom: 10,
        backgroundColor: '#f0f0f0',
    },
    itemName: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 5,
        textAlign: 'center',
    },
    itemPrice: {
        fontSize: 16,
        color: '#CA0606',
        fontWeight: 'bold',
        marginBottom: 5,
        textAlign: 'center',
    },
    itemDescription: {
        fontSize: 13,
        color: '#666',
        marginBottom: 10,
        textAlign: 'center',
    },
    addToCartButton: {
        backgroundColor: '#CA0606',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 8,
        gap: 5,
        marginTop: 8,
        width: '100%',
    },
    addToCartText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: 'bold',
        textAlign: 'center',
    },
    menuItemCard: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    itemDetails: {
        flex: 1,
        marginRight: 15,
    },
    itemImageContainer: {
        position: 'relative',
    },
    menuItemImage: {
        width: 80,
        height: 80,
        borderRadius: 8,
    },
    addToCartButtonAbsolute: {
        position: 'absolute',
        bottom: -5,
        right: -5,
        backgroundColor: '#fff',
        borderRadius: 15,
        padding: 2,
    },
}); 