// app/(tabs)/dashboard.tsx
import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Animated,
  Platform,
  Alert,
  ActivityIndicator,
  Modal,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import { LineChart } from "react-native-chart-kit";
import { MaterialIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useColorScheme } from "react-native";
import { useFocusEffect } from "@react-navigation/native";

const { width } = Dimensions.get("window");
const chartWidth = width - 48;

export default function Dashboard({ onLogout }: { onLogout?: () => void }) {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 8, useNativeDriver: true }),
    ]).start();
  }, []);

  // States
  const [sales, setSales] = useState<any[]>([]);
  const [stats, setStats] = useState({
    today_sales: 0,
    brand_total: 0,
    product_total: 0,
    stock_total: 0,
  });
  const [chart, setChart] = useState<{ labels: string[]; totals: number[] }>({
    labels: [],
    totals: [],
  });
  const [loading, setLoading] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // API base
  const getApiBase = () => {
    if (typeof window !== "undefined") {
      const origin = window.location.origin || "";
      if (/localhost:\d+/.test(origin)) return "http://localhost/REXORA/LoginForm";
      return `${origin}/REXORA/LoginForm`;
    }
    if (Platform.OS === "android") return "http://10.0.2.2/REXORA/LoginForm";
    return "http://localhost/REXORA/LoginForm";
  };

  // FETCH DASHBOARD DATA
  const loadDashboard = useCallback(async (isPull = false) => {
    if (!isPull) setLoading(true);
    try {
      const res = await fetch(getApiBase() + "/api/dashboard_sales.php");
      const data = await res.json();
      if (data.success) {
        setSales(data.sales);
        setStats(data.stats);
        setChart(data.chart || { labels: [], totals: [] });
      }
    } catch (err) {
      console.error("Fetch dashboard error", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  // LOGOUT HANDLER (FIXED)
  const performLogout = async () => {
    setLogoutLoading(true);

    try {
      // Optional: Call backend logout to destroy session
      await fetch(getApiBase() + "/api/logout.php", { method: "POST" });
    } catch (e) {
      console.warn("Logout API failed", e);
    }

    // Call parent onLogout (e.g., clear local state)
    if (onLogout) onLogout();

    const delay = Platform.OS === "web" ? 800 : 300;

    setTimeout(() => {
      setLogoutLoading(false);

      if (Platform.OS === "web") {
        // FULL REDIRECT + RELOAD (clears React state & session)
        window.location.href = "/";
      } else {
        router.replace("/");
      }
    }, delay);
  };

  const handleLogout = () => {
    if (Platform.OS === "web") {
      setShowLogoutConfirm(true);
    } else {
      Alert.alert(
        "Logout",
        "Are you sure you want to log out?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Yes",
            onPress: () => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              performLogout();
            },
          },
        ],
        { cancelable: true }
      );
    }
  };

  const chartConfig = {
    backgroundGradientFrom: isDark ? "#1a1a2e" : "#ffffff",
    backgroundGradientTo: isDark ? "#16213e" : "#f9f9f9",
    decimalPlaces: 0,
    color: (opacity = 1) =>
      isDark ? `rgba(255, 255, 255, ${opacity})` : `rgba(0, 0, 0, ${opacity})`,
    labelColor: () => (isDark ? "#ccc" : "#666"),
    propsForDots: { r: "6", strokeWidth: "2", stroke: "#ff6600" },
  };

  const chartData = {
    labels: chart.labels.length ? chart.labels : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    datasets: [
      {
        data: chart.totals.length ? chart.totals : [0, 0, 0, 0, 0, 0, 0],
        color: () => "#ff6600",
        strokeWidth: 3,
      },
    ],
  };

  return (
    <View style={{ flex: 1 }}>
      {/* Logout Loading */}
      {logoutLoading && (
        <Modal transparent animationType="fade">
          <View style={styles.loadingOverlay}>
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#ff6600" />
              <Text style={styles.loadingText}>Logging out...</Text>
            </View>
          </View>
        </Modal>
      )}

      {/* Web Confirm Modal */}
      {showLogoutConfirm && (
        <Modal transparent animationType="fade">
          <View style={styles.loadingOverlay}>
            <View style={styles.loadingBox}>
              <Text style={{ fontSize: 16, fontWeight: "700", marginBottom: 12 }}>
                Confirm Logout
              </Text>
              <Text>Are you sure you want to log out?</Text>
              <View style={{ flexDirection: "row", marginTop: 20, gap: 12 }}>
                <TouchableOpacity
                  onPress={() => setShowLogoutConfirm(false)}
                  style={[styles.logoutBtn, { backgroundColor: "#ddd" }]}
                >
                  <Text style={{ color: "#333" }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setShowLogoutConfirm(false);
                    performLogout();
                  }}
                  style={styles.logoutBtn}
                >
                  <Text style={styles.logoutText}>Yes, Logout</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      <ScrollView
        style={[styles.container, isDark && styles.darkContainer]}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => loadDashboard(true)} />
        }
      >
        <Animated.View style={{ opacity: fadeAnim, transform: [{ scale: scaleAnim }] }}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Rexora POS</Text>
            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
              <Text style={styles.logoutText}>Logout</Text>
            </TouchableOpacity>
          </View>

          {/* Today's Sales */}
          <View style={styles.salesCard}>
            <Text style={styles.salesLabel}>Today's Sales</Text>
            <Text style={styles.salesAmount}>₱{stats.today_sales.toFixed(2)}</Text>
          </View>

          {/* Stats Row */}
          <View style={styles.statsRow}>
            {[
              { value: stats.brand_total, label: "Brands", icon: "category" },
              { value: stats.product_total, label: "Products", icon: "inventory" },
              { value: stats.stock_total, label: "Stock", icon: "inbox" },
            ].map((stat, i) => (
              <View key={i} style={styles.statCard}>
                <MaterialIcons name={stat.icon as any} size={28} color="#ff6600" />
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>

          {/* Chart */}
          <View style={styles.chartContainer}>
            <Text style={styles.sectionTitle}>Sales This Week</Text>
            {chart.labels.length === 0 ? (
              <Text style={{ color: "#888", textAlign: "center" }}>
                No weekly sales data.
              </Text>
            ) : (
              <LineChart
                data={chartData}
                width={chartWidth}
                height={220}
                chartConfig={chartConfig}
                bezier
                style={styles.chart}
              />
            )}
          </View>

          {/* Recent Sales */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Sales</Text>
            {loading ? (
              <View style={{ padding: 20, alignItems: "center" }}>
                <ActivityIndicator size="small" color="#ff6600" />
                <Text style={{ marginTop: 8, color: "#666" }}>Loading...</Text>
              </View>
            ) : sales.length === 0 ? (
              <Text style={{ textAlign: "center", color: "#888", padding: 20 }}>
                No recent sales.
              </Text>
            ) : (
              <ScrollView horizontal>
                <View>
                  <View style={styles.tableHeader}>
                    <Text style={[styles.th, { width: 80 }]}>ID</Text>
                    <Text style={[styles.th, { width: 180 }]}>Date</Text>
                    <Text style={[styles.th, { width: 300 }]}>Products</Text>
                    <Text style={[styles.th, { width: 120 }]}>Total (₱)</Text>
                  </View>
                  {sales.map((s) => (
                    <View key={s.sale_id} style={styles.tableRow}>
                      <Text style={[styles.td, { width: 80 }]}>{s.sale_id}</Text>
                      <Text style={[styles.td, { width: 180 }]}>{s.sale_date}</Text>
                      <Text style={[styles.td, { width: 300 }]} numberOfLines={1}>
                        {s.products}
                      </Text>
                      <Text style={[styles.td, { width: 120 }]}>
                        ₱{s.total_amount.toFixed(2)}
                      </Text>
                    </View>
                  ))}
                </View>
              </ScrollView>
            )}
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

/* ------------------------- STYLES ------------------------- */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f4f4f8" },
  darkContainer: { backgroundColor: "#0f0f1e" },
  header: {
    height: 100,
    paddingHorizontal: 20,
    paddingTop: 40,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#ff6600",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    elevation: 8,
  },
  title: { color: "#fff", fontSize: 22, fontWeight: "800" },
  logoutBtn: {
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    elevation: 4,
  },
  logoutText: { color: "#ff6600", fontWeight: "700", fontSize: 14 },
  salesCard: {
    margin: 16,
    padding: 20,
    borderRadius: 20,
    backgroundColor: "#ff9a56",
    alignItems: "center",
    elevation: 6,
  },
  salesLabel: { color: "#fff", fontSize: 15, opacity: 0.9 },
  salesAmount: { color: "#fff", fontSize: 36, fontWeight: "900", marginVertical: 6 },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  statCard: {
    backgroundColor: "#fff",
    flex: 1,
    marginHorizontal: 6,
    padding: 16,
    borderRadius: 16,
    alignItems: "center",
    elevation: 4,
  },
  statValue: { fontSize: 28, fontWeight: "800", color: "#222", marginTop: 8 },
  statLabel: { fontSize: 12, color: "#777", marginTop: 4 },
  chartContainer: {
    backgroundColor: "#fff",
    margin: 16,
    borderRadius: 20,
    padding: 16,
    elevation: 4,
  },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: "#333", marginBottom: 12 },
  chart: { borderRadius: 16 },
  section: {
    backgroundColor: "#fff",
    margin: 16,
    borderRadius: 20,
    padding: 16,
    elevation: 4,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#ff6600",
    paddingVertical: 10,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    paddingVertical: 10,
  },
  th: { color: "#fff", fontWeight: "700", textAlign: "center" },
  td: { color: "#333", textAlign: "center", fontSize: 14 },

  loadingOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingBox: {
    backgroundColor: "#fff",
    padding: 24,
    borderRadius: 16,
    alignItems: "center",
    width: 280,
  },
  loadingText: {
    marginTop: 10,
    color: "#333",
    fontWeight: "600",
  },
});