import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image, TextInput, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { addProduct as addProductToFirestore, getMerchantProducts, updateProduct, softDeleteProduct } from '../../src/services/firebase';

interface Product {
    id: string;
    name: string;
    description: string;
    price: number;
    category: string;
    image: string;
    isAvailable: boolean;
    isDeleted?: boolean;
}

const CATEGORY_OPTIONS = [
    'Meal',
    'Dessert',
    'Best Selling',
    'Combo Meal',
    'Beverage',
    'Appetizer',
    'Snack',
    'Other',
];

export default function ProductManagement() {
    const router = useRouter();
    const [products, setProducts] = useState<Product[]>([]);
    const [isAddingProduct, setIsAddingProduct] = useState(false);
    const [newProduct, setNewProduct] = useState({
        name: '',
        description: '',
        price: '',
        category: '',
        image: ''
    });
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);
    const [editFields, setEditFields] = useState({
        name: '',
        description: '',
        price: '',
        category: '',
        isAvailable: true,
    });

    useEffect(() => {
        fetchProducts();
    }, []);

    const fetchProducts = async () => {
        try {
            const uid = await AsyncStorage.getItem('userToken');
            if (!uid) throw new Error('No merchant ID found');
            const productsFromFirestore = await getMerchantProducts(uid);
            setProducts(productsFromFirestore.filter((p: any) => !p.isDeleted).map((p: any) => ({ ...p, image: p.imageUrl })));
        } catch (error) {
            console.error('Error fetching products:', error);
        }
    };

    const handlePickImage = async () => {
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
                name: asset.fileName || 'product.jpg',
            };
        }
        setUploading(true);
        setError('');
        try {
            const data = new FormData();
            data.append('file', fileToUpload);
            data.append('upload_preset', 'unsigned_preset');
            const res = await fetch('https://api.cloudinary.com/v1_1/ddhc6knlo/image/upload', {
                method: 'POST',
                body: data,
            });
            const result = await res.json();
            if (!result.secure_url) throw new Error('Upload failed');
            setNewProduct({ ...newProduct, image: result.secure_url });
        } catch (err) {
            setError('Failed to upload image');
        } finally {
            setUploading(false);
        }
    };

    const handleAddProduct = async () => {
        setUploading(true);
        setError('');
        try {
            const uid = await AsyncStorage.getItem('userToken');
            if (!uid) throw new Error('No merchant ID found');
            if (!newProduct.image) throw new Error('Please upload a product image');
            const product = {
                merchantId: uid,
                name: newProduct.name,
                description: newProduct.description,
                price: parseFloat(newProduct.price),
                category: newProduct.category,
                imageUrl: newProduct.image,
                isAvailable: true,
            };
            const saved = await addProductToFirestore(product);
            setProducts([...products, { ...saved, image: saved.imageUrl }]);
            setIsAddingProduct(false);
            setNewProduct({
                name: '',
                description: '',
                price: '',
                category: '',
                image: ''
            });
            Alert.alert('Success', 'Product added successfully!');
        } catch (error: any) {
            setError(error.message || 'Failed to add product');
            Alert.alert('Error', error.message || 'Failed to add product');
        } finally {
            setUploading(false);
        }
    };

    const toggleProductAvailability = async (productId: string) => {
        try {
            // In a real app, update in your backend
            setProducts(products.map(product => 
                product.id === productId 
                    ? { ...product, isAvailable: !product.isAvailable }
                    : product
            ));
        } catch (error) {
            console.error('Error updating product:', error);
        }
    };

    const handleEditProduct = (product: Product) => {
        setEditingProduct(product);
        setEditFields({
            name: product.name,
            description: product.description,
            price: product.price.toString(),
            category: product.category,
            isAvailable: product.isAvailable,
        });
    };

    const handleSaveEdit = async () => {
        if (!editingProduct) return;
        setUploading(true);
        setError('');
        try {
            await updateProduct(editingProduct.id, {
                name: editFields.name,
                description: editFields.description,
                price: parseFloat(editFields.price),
                category: editFields.category,
                isAvailable: editFields.isAvailable,
            });
            setProducts(products.map(p =>
                p.id === editingProduct.id
                    ? { ...p, ...editFields, price: parseFloat(editFields.price) }
                    : p
            ));
            setEditingProduct(null);
            Alert.alert('Success', 'Product updated successfully!');
        } catch (error: any) {
            setError(error.message || 'Failed to update product');
            Alert.alert('Error', error.message || 'Failed to update product');
        } finally {
            setUploading(false);
        }
    };

    const handleCancelEdit = () => {
        setEditingProduct(null);
        setError('');
    };

    const handleDeleteProduct = (productId: string) => {
        Alert.alert(
            'Delete Product',
            'Are you sure you want to delete this product? It will be marked as inactive.',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await softDeleteProduct(productId);
                            // Update local state to remove the product
                            setProducts(products.filter(product => product.id !== productId));
                            Alert.alert('Success', 'Product marked as deleted.');
                        } catch (error: any) {
                            console.error('Error deleting product:', error);
                            Alert.alert('Error', error.message || 'Failed to delete product.');
                        }
                    },
                },
            ]
        );
    };

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={24} color="#333" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Manage Products</Text>
                <TouchableOpacity onPress={() => setIsAddingProduct(true)}>
                    <Ionicons name="add-circle-outline" size={24} color="#CA0606" />
                </TouchableOpacity>
            </View>

            {isAddingProduct ? (
                <ScrollView style={styles.content}>
                    <View style={styles.form}>
                        <Text style={styles.label}>Product Name</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Enter product name"
                            value={newProduct.name}
                            onChangeText={(text) => setNewProduct({...newProduct, name: text})}
                        />

                        <Text style={styles.label}>Description</Text>
                        <TextInput
                            style={[styles.input, styles.textArea]}
                            placeholder="Enter product description"
                            value={newProduct.description}
                            onChangeText={(text) => setNewProduct({...newProduct, description: text})}
                            multiline
                            numberOfLines={3}
                        />

                        <Text style={styles.label}>Price</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Enter price"
                            value={newProduct.price}
                            onChangeText={(text) => setNewProduct({...newProduct, price: text})}
                            keyboardType="numeric"
                        />

                        <Text style={styles.label}>Category</Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                            {CATEGORY_OPTIONS.map(option => (
                                <TouchableOpacity
                                    key={option}
                                    style={{
                                        backgroundColor: newProduct.category === option ? '#CA0606' : '#f0f0f0',
                                        paddingHorizontal: 14,
                                        paddingVertical: 8,
                                        borderRadius: 16,
                                        marginRight: 8,
                                        marginBottom: 8,
                                    }}
                                    onPress={() => setNewProduct({ ...newProduct, category: option })}
                                >
                                    <Text style={{ color: newProduct.category === option ? '#fff' : '#333', fontWeight: 'bold' }}>{option}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <Text style={styles.label}>Product Image</Text>
                        {newProduct.image ? (
                            <Image source={{ uri: newProduct.image }} style={{ width: 100, height: 100, borderRadius: 8, marginBottom: 10 }} />
                        ) : null}
                        <TouchableOpacity 
                            style={[styles.submitButton, uploading && { opacity: 0.6 }]}
                            onPress={handlePickImage}
                            disabled={uploading}
                        >
                            <Text style={styles.submitButtonText}>{uploading ? 'Uploading...' : 'Pick Image'}</Text>
                        </TouchableOpacity>
                        {error ? <Text style={{ color: 'red', marginTop: 5 }}>{error}</Text> : null}
                        <TouchableOpacity 
                            style={[styles.submitButton, uploading && { opacity: 0.6 }]}
                            onPress={handleAddProduct}
                            disabled={uploading}
                        >
                            <Text style={styles.submitButtonText}>{uploading ? 'Adding...' : 'Add Product'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity 
                            style={styles.cancelButton}
                            onPress={() => setIsAddingProduct(false)}
                            disabled={uploading}
                        >
                            <Text style={styles.cancelButtonText}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            ) : editingProduct ? (
                <ScrollView style={styles.content}>
                    <View style={styles.form}>
                        <Text style={styles.label}>Edit Product</Text>
                        <Text style={styles.label}>Product Name</Text>
                        <TextInput
                            style={styles.input}
                            value={editFields.name}
                            onChangeText={text => setEditFields({ ...editFields, name: text })}
                        />
                        <Text style={styles.label}>Description</Text>
                        <TextInput
                            style={[styles.input, styles.textArea]}
                            value={editFields.description}
                            onChangeText={text => setEditFields({ ...editFields, description: text })}
                            multiline
                            numberOfLines={3}
                        />
                        <Text style={styles.label}>Price</Text>
                        <TextInput
                            style={styles.input}
                            value={editFields.price}
                            onChangeText={text => setEditFields({ ...editFields, price: text })}
                            keyboardType="numeric"
                        />
                        <Text style={styles.label}>Category</Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                            {CATEGORY_OPTIONS.map(option => (
                                <TouchableOpacity
                                    key={option}
                                    style={{
                                        backgroundColor: editFields.category === option ? '#CA0606' : '#f0f0f0',
                                        paddingHorizontal: 14,
                                        paddingVertical: 8,
                                        borderRadius: 16,
                                        marginRight: 8,
                                        marginBottom: 8,
                                    }}
                                    onPress={() => setEditFields({ ...editFields, category: option })}
                                >
                                    <Text style={{ color: editFields.category === option ? '#fff' : '#333', fontWeight: 'bold' }}>{option}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <Text style={styles.label}>Availability</Text>
                        <TouchableOpacity
                            style={[styles.availabilityButton, editFields.isAvailable ? styles.available : styles.unavailable]}
                            onPress={() => setEditFields({ ...editFields, isAvailable: !editFields.isAvailable })}
                        >
                            <Text style={styles.availabilityText}>
                                {editFields.isAvailable ? 'Available' : 'Unavailable'}
                            </Text>
                        </TouchableOpacity>
                        {error ? <Text style={{ color: 'red', marginTop: 5 }}>{error}</Text> : null}
                        <TouchableOpacity 
                            style={[styles.submitButton, uploading && { opacity: 0.6 }]}
                            onPress={handleSaveEdit}
                            disabled={uploading}
                        >
                            <Text style={styles.submitButtonText}>{uploading ? 'Saving...' : 'Save Changes'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity 
                            style={styles.cancelButton}
                            onPress={handleCancelEdit}
                            disabled={uploading}
                        >
                            <Text style={styles.cancelButtonText}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            ) : (
                <ScrollView style={styles.content}>
                    {products.map(product => (
                        <View key={product.id} style={styles.productCard}>
                            <Image 
                                source={{ uri: product.image }} 
                                style={styles.productImage}
                            />
                            <View style={styles.productInfo}>
                                <Text style={styles.productName}>{product.name}</Text>
                                <Text style={styles.productDescription}>{product.description}</Text>
                                <Text style={styles.productPrice}>₱{product.price}</Text>
                                <Text style={styles.productCategory}>{product.category}</Text>
                            </View>
                            <TouchableOpacity 
                                style={[
                                    styles.availabilityButton,
                                    product.isAvailable ? styles.available : styles.unavailable
                                ]}
                                onPress={() => toggleProductAvailability(product.id)}
                            >
                                <Text style={styles.availabilityText}>
                                    {product.isAvailable ? 'Available' : 'Unavailable'}
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={{ marginLeft: 10 }}
                                onPress={() => handleEditProduct(product)}
                            >
                                <Ionicons name="create-outline" size={22} color="#CA0606" />
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={{ marginLeft: 10 }}
                                onPress={() => handleDeleteProduct(product.id)}
                            >
                                <Ionicons name="trash-outline" size={22} color="#CA0606" />
                            </TouchableOpacity>
                        </View>
                    ))}
                </ScrollView>
            )}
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
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
    },
    content: {
        flex: 1,
        padding: 20,
    },
    form: {
        gap: 15,
    },
    label: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 5,
    },
    input: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        padding: 12,
        fontSize: 16,
    },
    textArea: {
        height: 100,
        textAlignVertical: 'top',
    },
    submitButton: {
        backgroundColor: '#CA0606',
        padding: 16,
        borderRadius: 8,
        alignItems: 'center',
        marginTop: 20,
    },
    submitButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    cancelButton: {
        backgroundColor: '#fff',
        padding: 16,
        borderRadius: 8,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#ddd',
        marginTop: 10,
    },
    cancelButtonText: {
        color: '#333',
        fontSize: 16,
        fontWeight: '600',
    },
    productCard: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        padding: 15,
        borderRadius: 10,
        marginBottom: 15,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    productImage: {
        width: 80,
        height: 80,
        borderRadius: 8,
    },
    productInfo: {
        flex: 1,
        marginLeft: 15,
    },
    productName: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    productDescription: {
        fontSize: 14,
        color: '#666',
        marginTop: 5,
    },
    productPrice: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#CA0606',
        marginTop: 5,
    },
    productCategory: {
        fontSize: 14,
        color: '#666',
        marginTop: 5,
    },
    availabilityButton: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 15,
        alignSelf: 'flex-start',
        marginTop: 5,
    },
    available: {
        backgroundColor: '#E8F5E9',
    },
    unavailable: {
        backgroundColor: '#FFEBEE',
    },
    availabilityText: {
        fontSize: 12,
        fontWeight: '600',
    },
}); 