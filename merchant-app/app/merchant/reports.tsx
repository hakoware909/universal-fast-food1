import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { db } from '../../src/config/firebase'; // Match your dashboard import
import { collection, query, where, getDocs, Timestamp } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface SalesData {
    date: string;
    totalSales: number;
    orderCount: number;
    averageOrderValue: number;
    topItems: Array<{
        name: string;
        quantity: number;
        revenue: number;
    }>;
}

export default function Reports() {
    const router = useRouter();
    const [timeframe, setTimeframe] = useState<'daily' | 'weekly' | 'monthly'>('daily');
    const [salesData, setSalesData] = useState<SalesData[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchSalesData();
    }, [timeframe]);

    const getMerchantId = async () => {
        const token = await AsyncStorage.getItem('userToken');
        return token;
    };

    const fetchSalesData = async () => {
        setLoading(true);
        setSalesData([]); // Clear while loading
        const merchantId = await getMerchantId();
        if (!merchantId) {
            setLoading(false);
            return;
        }

        // Get date range based on timeframe
        const now = new Date();
        let start: Date, end: Date;
        if (timeframe === 'daily') {
            // Last 7 days
            end = new Date(now);
            end.setHours(23, 59, 59, 999);
            start = new Date(now);
            start.setDate(now.getDate() - 6);
            start.setHours(0, 0, 0, 0);
        } else if (timeframe === 'weekly') {
            // Last 4 weeks
            end = new Date(now);
            end.setHours(23, 59, 59, 999);
            start = new Date(now);
            start.setDate(now.getDate() - 27);
            start.setHours(0, 0, 0, 0);
        } else {
            // Last 3 months
            end = new Date(now);
            end.setHours(23, 59, 59, 999);
            start = new Date(now);
            start.setMonth(now.getMonth() - 2);
            start.setDate(1);
            start.setHours(0, 0, 0, 0);
        }

        // Query Firestore
        const ordersRef = collection(db, 'orders');
        const q = query(
            ordersRef,
            where('merchantId', '==', merchantId),
            where('status', '==', 'completed'),
            where('createdAt', '>=', Timestamp.fromDate(start)),
            where('createdAt', '<=', Timestamp.fromDate(end))
        );
        const snapshot = await getDocs(q);
        const orders: any[] = snapshot.docs.map(doc => doc.data());

        // Group orders by day/week/month
        const groupKey = (date: any): string => {
            const d = new Date(date.seconds ? date.seconds * 1000 : date);
            if (timeframe === 'daily') {
                return d.toISOString().slice(0, 10); // YYYY-MM-DD
            } else if (timeframe === 'weekly') {
                // Get ISO week string (start of week)
                const firstDayOfWeek = new Date(d);
                firstDayOfWeek.setDate(d.getDate() - d.getDay());
                return firstDayOfWeek.toISOString().slice(0, 10);
            } else {
                // Month string
                return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}`;
            }
        };

        const grouped: { [key: string]: any[] } = {};
        orders.forEach((order: any) => {
            const key = groupKey(order.createdAt);
            if (!grouped[key]) grouped[key] = [];
            grouped[key].push(order);
        });

        // Aggregate for each group
        const result = Object.entries(grouped)
            .sort((a, b) => b[0].localeCompare(a[0])) // Descending by date
            .map(([date, orders]) => {
                let totalSales = 0;
                let orderCount = orders.length;
                let productMap: { [key: string]: { quantity: number; revenue: number } } = {};
                (orders as any[]).forEach((order: any) => {
                    // Use order.totalAmount for sales and ensure it's a number
                    const amount = Number(order.totalAmount ?? 0);
                    if (!isNaN(amount)) {
                        totalSales += amount;
                    }
                    (order.items || []).forEach((item: any) => {
                        if (!productMap[item.name]) {
                            productMap[item.name] = { quantity: 0, revenue: 0 };
                        }
                        productMap[item.name].quantity += item.quantity;
                        productMap[item.name].revenue += (item.price || 0) * item.quantity;
                    });
                });
                const topItems = Object.entries(productMap)
                    .map(([name, data]) => ({ name, ...data }))
                    .sort((a, b) => b.quantity - a.quantity)
                    .slice(0, 3);

                return {
                    date,
                    totalSales,
                    orderCount,
                    averageOrderValue: orderCount ? totalSales / orderCount : 0,
                    topItems,
                };
            });

        setSalesData(result);
        setLoading(false);
    };

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={24} color="#333" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Sales Reports</Text>
                <View style={{ width: 24 }} />
            </View>

            <View style={styles.timeframeSelector}>
                {(['daily', 'weekly', 'monthly'] as const).map((period) => (
                    <TouchableOpacity
                        key={period}
                        style={[styles.timeframeButton, timeframe === period && styles.activeTimeframe]}
                        onPress={() => setTimeframe(period)}
                    >
                        <Text style={[
                            styles.timeframeText,
                            timeframe === period && styles.activeTimeframeText
                        ]}>
                            {period.charAt(0).toUpperCase() + period.slice(1)}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            <ScrollView style={styles.content}>
                {loading && (
                    <Text style={{ textAlign: 'center', marginVertical: 20 }}>Loading...</Text>
                )}
                {!loading && salesData.length === 0 && (
                    <Text style={{ textAlign: 'center', marginVertical: 20 }}>No sales data found.</Text>
                )}
                {salesData.map((data, index) => (
                    <View key={index} style={styles.reportCard}>
                        <Text style={styles.dateText}>
                            {new Date(data.date).toLocaleDateString('en-US', {
                                weekday: 'long',
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric'
                            })}
                        </Text>

                        <View style={styles.statsGrid}>
                            <View style={styles.statBox}>
                                <Text style={styles.statValue}>₱{data.totalSales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                                <Text style={styles.statLabel}>Total Sales</Text>
                            </View>
                            <View style={styles.statBox}>
                                <Text style={styles.statValue}>{data.orderCount}</Text>
                                <Text style={styles.statLabel}>Orders</Text>
                            </View>
                            <View style={styles.statBox}>
                                <Text style={styles.statValue}>₱{data.averageOrderValue.toFixed(2)}</Text>
                                <Text style={styles.statLabel}>Avg. Order</Text>
                            </View>
                        </View>

                        <View style={styles.topItemsSection}>
                            <Text style={styles.sectionTitle}>Top Items</Text>
                            {data.topItems.map((item, itemIndex) => (
                                <View key={itemIndex} style={styles.topItemRow}>
                                    <Text style={styles.itemName}>{item.name}</Text>
                                    <View style={styles.itemStats}>
                                        <Text style={styles.itemQuantity}>{item.quantity} sold</Text>
                                        <Text style={styles.itemRevenue}>₱{item.revenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                                    </View>
                                </View>
                            ))}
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
    timeframeSelector: {
        flexDirection: 'row',
        padding: 15,
        gap: 10,
    },
    timeframeButton: {
        flex: 1,
        padding: 10,
        borderRadius: 8,
        backgroundColor: '#f5f5f5',
        alignItems: 'center',
    },
    activeTimeframe: {
        backgroundColor: '#CA0606',
    },
    timeframeText: {
        color: '#666',
        fontSize: 14,
        fontWeight: '600',
    },
    activeTimeframeText: {
        color: '#fff',
    },
    content: {
        flex: 1,
        padding: 15,
    },
    reportCard: {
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
    dateText: {
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 15,
    },
    statsGrid: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    statBox: {
        flex: 1,
        alignItems: 'center',
        padding: 10,
    },
    statValue: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#CA0606',
    },
    statLabel: {
        fontSize: 12,
        color: '#666',
        marginTop: 5,
    },
    topItemsSection: {
        borderTopWidth: 1,
        borderTopColor: '#eee',
        paddingTop: 15,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 10,
    },
    topItemRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#f5f5f5',
    },
    itemName: {
        fontSize: 14,
        flex: 1,
    },
    itemStats: {
        flexDirection: 'row',
        gap: 15,
    },
    itemQuantity: {
        fontSize: 14,
        color: '#666',
    },
    itemRevenue: {
        fontSize: 14,
        fontWeight: '500',
        color: '#CA0606',
    },
}); 