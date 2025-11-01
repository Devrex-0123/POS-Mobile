// app/(tabs)/order.tsx
import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Image,
  SafeAreaView,
  Dimensions,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useColorScheme } from "react-native";
import * as Print from "expo-print";
import { Image as RNImage } from "react-native";

const { width } = Dimensions.get("window");
const ITEM_WIDTH = (width - 48 - 16) / 2;

export default function OrderScreen() {
  const [cart, setCart] = useState<any[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "gcash">("cash");
  const [amountPaid, setAmountPaid] = useState("");
  const [previewVisible, setPreviewVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const brands = React.useMemo(() => {
    const s = new Set<string>();
    for (const p of products) if (p?.brand) s.add(String(p.brand));
    return Array.from(s);
  }, [products]);

  const getApiBase = () => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const origin = window.location.origin || "";
      return /localhost:\d+/.test(origin)
        ? "http://localhost/REXORA/LoginForm"
        : `${origin}/REXORA/LoginForm`;
    }
    return Platform.OS === "android"
      ? "http://10.0.2.2/REXORA/LoginForm"
      : "http://localhost/REXORA/LoginForm";
  };

  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;

    (async () => {
      if (mounted) setLoadingProducts(true);
      try {
        const res = await fetch(getApiBase() + "/api/products.php", { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (mounted && json?.success && Array.isArray(json.products)) {
          const normalized = json.products.map((p: any) => ({
            id: String(p.product_id ?? p.id ?? ""),
            name: p.product_name ?? p.name ?? "",
            price: Number(p.price ?? p.product_price ?? 0),
            image: p.photo_url ?? p.image ?? null,
            brand: p.brand_name ?? p.brand ?? "",
            stock: Number(p.quantity ?? p.stock ?? 0),
          }));
          setProducts(normalized);
        }
      } catch (err: any) {
        if (err.name !== "AbortError") console.warn("Failed loading products:", err);
      } finally {
        if (mounted) setLoadingProducts(false);
      }
    })();

    return () => {
      mounted = false;
      controller.abort();
    };
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesBrand = selectedBrands.length === 0 || selectedBrands.includes(product.brand);
      return matchesSearch && matchesBrand;
    });
  }, [products, searchQuery, selectedBrands]);

  const toggleBrand = (brand: string) => {
    setSelectedBrands((prev) =>
      prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand]
    );
  };

  const addToCart = (product: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCart((c) => {
      const existing = c.find((x) => x.id === product.id);
      if (existing) {
        if (existing.qty >= product.stock) {
          Alert.alert("Stock Limit", `Only ${product.stock} units available.`);
          return c;
        }
        return c.map((x) => (x.id === product.id ? { ...x, qty: x.qty + 1 } : x));
      }
      if (product.stock <= 0) {
        Alert.alert("Out of stock", `${product.name} is out of stock.`);
        return c;
      }
      return [...c, { ...product, qty: 1 }];
    });
  };

  const updateCartQuantity = (id: string, delta: number) => {
    setCart((c) =>
      c
        .map((item) => {
          if (item.id === id) {
            const newQty = item.qty + delta;
            if (newQty < 1) return null;
            if (newQty > item.stock) {
              Alert.alert("Stock Limit", `Only ${item.stock} units available.`);
              return item;
            }
            return { ...item, qty: newQty };
          }
          return item;
        })
        .filter(Boolean)
    );
  };

  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const itemCount = cart.reduce((sum, item) => sum + item.qty, 0);

  // ———————————————————— FULL RECEIPT PRINTING ————————————————————
  const printReceipt = async (
    cartItems: any[],
    totalAmount: number,
    method: string,
    paidAmount: string,
    changeAmount: number
  ) => {
    const now = new Date();
    const dateStr = now.toLocaleString();
    const orderId = `R-${now.getFullYear()}${(now.getMonth() + 1)
      .toString()
      .padStart(2, "0")}${now.getDate().toString().padStart(2, "0")}-${now.getTime()}`;

    const backend = getApiBase();
    const logoUrl = `${backend}/assets/images/icon.png`;

    const rows = (cartItems || [])
      .map(
        (it) => `
        <tr>
          <td style="padding:4px 0;font-size:13px;">${escapeHtml(it.name)}</td>
          <td style="padding:4px 0;text-align:center;font-size:13px;">${it.qty}</td>
          <td style="padding:4px 0;text-align:right;font-size:13px;">₱${(it.price * it.qty).toFixed(2)}</td>
        </tr>`
      )
      .join("");

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Receipt</title>
  <style>
    @page { size: 80mm auto; margin:0; }
    body {
      margin:0; padding:8px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size:13px;
      line-height:1.4;
      color:#000;
      width:80mm;
      box-sizing:border-box;
    }
    .center { text-align:center; }
    .right  { text-align:right; }
    .logo   { display:block; margin:0 auto 6px; max-width:50mm; height:auto; }
    .title  { font-weight:800; font-size:16px; margin:4px 0; color:#ff6600; }
    .meta   { font-size:11px; color:#555; margin:2px 0; }
    table   { width:100%; border-collapse:collapse; margin-top:8px; }
    th      { font-weight:700; font-size:12px; padding:3px 0; border-bottom:1px solid #ccc; }
    td      { padding:3px 0; }
    .totals { margin-top:8px; font-weight:700; }
    .totals div { display:flex; justify-content:space-between; margin:2px 0; }
    .footer { margin-top:12px; font-size:11px; color:#777; text-align:center; }
    @media print {
      body { -webkit-print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="center">
    <img class="logo" src="${logoUrl}" alt="Rexora" />
    <div class="title">Rexora POS</div>
    <div class="meta">Order: ${orderId}</div>
    <div class="meta">Date: ${dateStr}</div>
    <div class="meta">Payment: ${method === "cash" ? "Cash" : "GCash"}</div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="text-align:left;">Item</th>
        <th style="width:15%;">Qty</th>
        <th style="width:25%;" class="right">Price</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="totals">
    <div><span>Subtotal</span><span>₱${totalAmount.toFixed(2)}</span></div>
    <div><span>Paid</span><span>₱${paidAmount || "0.00"}</span></div>
    <div><span>Change</span><span>₱${changeAmount.toFixed(2)}</span></div>
  </div>

  <div class="footer">Thank you for your purchase!</div>
</body>
</html>`;

    try {
      if (Platform.OS === "web" && typeof window !== "undefined") {
        const w = window.open("", "_blank");
        if (!w) {
          await Print.printAsync({ html });
          return;
        }
        w.document.open();
        w.document.write(html);
        w.document.close();
        w.focus();
        return;
      }
      await Print.printAsync({ html });
    } catch (e) {
      console.warn("Print error:", e);
      Alert.alert("Print failed", String(e));
    }
  };

  function escapeHtml(text: string) {
    return text.replace(/[&<>"']/g, (m) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[m]!)
    );
  }
  // ———————————————————— END RECEIPT ————————————————————

  const showContinueDialog = (title: string, message: string, onContinue: () => void) => {
    if (Platform.OS === "web") {
      if (window.confirm(`${title}\n\n${message}`)) onContinue();
      return;
    }
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel" },
      { text: "Continue", onPress: onContinue },
    ]);
  };

  const handleConfirmPayment = async () => {
    if (paymentMethod === "cash") {
      const paid = parseFloat(amountPaid || "0");
      if (isNaN(paid) || paid < total) {
        Alert.alert("Insufficient amount", "Please enter an amount equal to or greater than the total.");
        return;
      }
      const change = paid - total;
      showContinueDialog(
        "Continue to print receipt?",
        `Total: ₱${total.toFixed(2)}\nPaid: ₱${paid.toFixed(2)}\nChange: ₱${change.toFixed(2)}`,
        () => performCheckout(paymentMethod, paid)
      );
      return;
    }
    showContinueDialog(
      "GCash Payment",
      "Confirm payment received via GCash?",
      () => performCheckout(paymentMethod, 0)
    );
  };

  const performCheckout = async (paymentMethodParam: string, paidAmountParam: number) => {
    if (!cart.length) {
      Alert.alert("Cart empty", "Add items before checkout.");
      return;
    }

    const payload = {
      items: cart.map((it) => ({ id: Number(it.id), qty: Number(it.qty), price: Number(it.price) })),
      total: Number(total),
      payment_method: paymentMethodParam,
      paid_amount: Number(paidAmountParam),
    };

    try {
      const res = await fetch(getApiBase() + "/api/checkout.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const text = await res.text();
      let json: any = null;
      try { json = text ? JSON.parse(text) : null; } catch {}

      if (!res.ok || !json?.success) {
        Alert.alert("Checkout failed", json?.message || text || `Server error ${res.status}`);
        return;
      }

      const paidStr = paymentMethodParam === "cash" ? String(paidAmountParam) : "0";
      const change = paymentMethodParam === "cash" ? Math.max(0, paidAmountParam - total) : 0;
      await printReceipt(cart, total, paymentMethodParam, paidStr, change);

      setCart([]);
      setModalVisible(false);
      setAmountPaid("");
      Alert.alert("Payment successful", `Sale recorded (ID: ${json.sale_id}). Change: ₱${change.toFixed(2)}`);

      const refresh = await fetch(getApiBase() + "/api/products.php");
      const j2 = await refresh.json();
      if (j2?.success) {
        setProducts(j2.products.map((p: any) => ({
          id: String(p.product_id ?? p.id ?? ""),
          name: p.product_name ?? p.name ?? "",
          price: Number(p.price ?? p.product_price ?? 0),
          image: p.photo_url ?? p.image ?? null,
          brand: p.brand_name ?? p.brand ?? "",
          stock: Number(p.quantity ?? p.stock ?? 0),
        })));
      }
    } catch (err) {
      Alert.alert("Checkout failed", String(err));
    }
  };

  const openCartModal = () => {
    if (cart.length === 0) {
      Alert.alert("Cart empty", "Please add products first.");
      return;
    }
    setModalVisible(true);
  };

  return (
    <SafeAreaView style={[styles.container, isDark && styles.darkContainer]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Rexora POS</Text>
        <TouchableOpacity onPress={openCartModal} style={styles.cartIconContainer}>
          <MaterialIcons name="shopping-cart" size={28} color="#fff" />
          {itemCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{itemCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Search & Filter */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputWrapper}>
          <MaterialIcons name="search" size={20} color="#666" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search products..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <MaterialIcons name="clear" size={20} color="#666" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Brand Filter */}
      <View style={styles.filterContainer}>
        <Text style={styles.filterLabel}>Filter by Brand:</Text>
        <View style={styles.brandChips}>
          {brands.length > 0 ? brands.map((brand) => (
            <TouchableOpacity
              key={brand}
              style={[styles.brandChip, selectedBrands.includes(brand) && styles.brandChipActive]}
              onPress={() => toggleBrand(brand)}
            >
              <Text
                style={[styles.brandChipText, selectedBrands.includes(brand) && styles.brandChipTextActive]}
              >
                {brand}
                {selectedBrands.includes(brand) && <Ionicons name="checkmark" size={16} color="#fff" style={{ marginLeft: 4 }} />}
              </Text>
            </TouchableOpacity>
          )) : (
            <Text style={{ color: "#666", paddingVertical: 6 }}>Loading brands…</Text>
          )}
        </View>
      </View>

      {/* Product Grid */}
      <FlatList
        data={filteredProducts}
        numColumns={2}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.grid}
        ListEmptyComponent={
          loadingProducts ? (
            <View style={styles.emptyContainer}><Text style={styles.emptyText}>Loading products…</Text></View>
          ) : (
            <View style={styles.emptyContainer}><Text style={styles.emptyText}>No products found</Text></View>
          )
        }
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.productCard} activeOpacity={0.9} onPress={() => addToCart(item)}>
            <Image source={typeof item.image === "string" && item.image ? { uri: item.image } : item.image} style={styles.productImage} />
            <View style={styles.productInfo}>
              <Text style={styles.productBrand}>{item.brand}</Text>
              <Text style={styles.productName} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.productPrice}>₱{item.price.toFixed(2)}</Text>
              <Text style={styles.productStock}>Stock: {item.stock}</Text>
            </View>
            <View style={styles.addButton}>
              <MaterialIcons name="add" size={20} color="#fff" />
            </View>
          </TouchableOpacity>
        )}
      />

      {/* Checkout Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={modalStyles.backdrop}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={modalStyles.centered}>
            <View style={modalStyles.modal}>
              <Text style={modalStyles.modalTitle}>Checkout</Text>

              <ScrollView style={{ maxHeight: 280 }}>
                {cart.map((it) => (
                  <View key={it.id} style={modalStyles.modalRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={modalStyles.modalItem}>{it.name}</Text>
                      <Text style={modalStyles.modalItemSmall}>₱{it.price.toFixed(2)} each</Text>
                    </View>
                    <View style={modalStyles.qtyControl}>
                      <TouchableOpacity onPress={() => updateCartQuantity(it.id, -1)} style={modalStyles.qtyBtn}>
                        <MaterialIcons name="remove" size={18} color="#666" />
                      </TouchableOpacity>
                      <Text style={modalStyles.qtyText}>{it.qty}</Text>
                      <TouchableOpacity onPress={() => updateCartQuantity(it.id, +1)} style={modalStyles.qtyBtn}>
                        <MaterialIcons name="add" size={18} color="#666" />
                      </TouchableOpacity>
                    </View>
                    <Text style={modalStyles.modalItem}>₱{(it.price * it.qty).toFixed(2)}</Text>
                  </View>
                ))}
              </ScrollView>

              <View style={{ marginTop: 8 }}>
                <View style={modalStyles.totalRow}>
                  <Text style={modalStyles.totalLabel}>Total</Text>
                  <Text style={modalStyles.totalAmount}>₱{total.toFixed(2)}</Text>
                </View>

                <View style={modalStyles.paymentMethods}>
                  <TouchableOpacity
                    style={[modalStyles.payBtn, paymentMethod === "cash" && modalStyles.payBtnActive]}
                    onPress={() => setPaymentMethod("cash")}
                  >
                    <Text style={paymentMethod === "cash" ? modalStyles.payTextActive : modalStyles.payText}>Cash</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[modalStyles.payBtn, paymentMethod === "gcash" && modalStyles.payBtnActive]}
                    onPress={() => setPaymentMethod("gcash")}
                  >
                    <Text style={paymentMethod === "gcash" ? modalStyles.payTextActive : modalStyles.payText}>GCash</Text>
                  </TouchableOpacity>
                </View>

                {paymentMethod === "cash" && (
                  <TextInput
                    style={modalStyles.input}
                    placeholder="Enter amount paid"
                    keyboardType="numeric"
                    value={amountPaid}
                    onChangeText={setAmountPaid}
                  />
                )}

                {paymentMethod === "cash" && (
                  <View style={modalStyles.changeRow}>
                    <Text style={modalStyles.changeLabel}>Change</Text>
                    <Text style={modalStyles.changeValue}>
                      ₱{Math.max(0, (parseFloat(amountPaid || "0") - total) || 0).toFixed(2)}
                    </Text>
                  </View>
                )}
              </View>

              <View style={modalStyles.actionsRow}>
                <TouchableOpacity style={modalStyles.closeBtn} onPress={() => setModalVisible(false)}>
                  <Text style={modalStyles.closeText}>Close</Text>
                </TouchableOpacity>
                <TouchableOpacity style={modalStyles.confirmBtn} onPress={handleConfirmPayment}>
                  <Text style={modalStyles.confirmText}>Confirm</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: "#f8f9fa" 
  },
  darkContainer: { 
    backgroundColor: "#0f0f1e" 
  },
  header: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center", 
    padding: 16, 
    backgroundColor: "#ff6600" 
  },
  title: { 
    fontSize: 20, 
    fontWeight: "800", 
    color: "#fff" 
  },
  cartIconContainer: { 
    position: "relative" 
  },
  badge: { position: "absolute", 
    top: -6, right: -6, 
    backgroundColor: "#ff6600", 
    borderRadius: 10, minWidth: 20, 
    height: 20, justifyContent: "center", 
    alignItems: "center" 
  },
  badgeText: { 
    color: "#fff", 
    fontSize: 12, 
    fontWeight: "700" 
  },
  searchContainer: { 
    paddingHorizontal: 16, 
    paddingTop: 12 
  },
  searchInputWrapper: { 
    flexDirection: "row", 
    alignItems: "center", 
    backgroundColor: "#fff", 
    borderRadius: 12, 
    paddingHorizontal: 12, 
    elevation: 2 
  },
  searchIcon: { 
    marginRight: 8 
  },
  searchInput: { 
    flex: 1, 
    paddingVertical: 12, 
    fontSize: 16 
  },
  filterContainer: { 
    paddingHorizontal: 16, 
    paddingVertical: 8 
  },
  filterLabel: { 
    fontSize: 14, 
    fontWeight: "600", 
    color: "#444", 
    marginBottom: 6 
  },
  brandChips: { 
    flexDirection: "row", 
    flexWrap: "wrap", 
    gap: 8 
  },
  brandChip: { 
    flexDirection: "row", 
    alignItems: "center", 
    paddingHorizontal: 12, 
    paddingVertical: 6, 
    backgroundColor: "#f0f0f0", 
    borderRadius: 20, 
    borderWidth: 1, 
    borderColor: "#ddd" 
  },
  brandChipActive: { 
    backgroundColor: "#ff6600", 
    borderColor: "#ff6600" 
  },
  brandChipText: { 
    fontSize: 13, 
    fontWeight: "600", 
    color: "#444" 
  },
  brandChipTextActive: { 
    color: "#fff" 
  },
  grid: { 
    padding: 16 
  },
  emptyContainer: { 
    flex: 1, 
    justifyContent: "center", 
    alignItems: "center", 
    paddingTop: 60 
  },
  emptyText: { 
    fontSize: 16, 
    color: "#888" 
  },
  productCard: { 
    width: ITEM_WIDTH, 
    backgroundColor: "#fff", 
    borderRadius: 16, 
    marginBottom: 16, 
    marginHorizontal: 8, 
    elevation: 4, 
    shadowColor: "#000", 
    shadowOffset: { width: 0, height: 2 }, 
    shadowOpacity: 0.08, 
    shadowRadius: 8, 
    overflow: "hidden" 
  },
  productImage: { 
    width: "100%", 
    height: 140, 
    resizeMode: "cover" 
  },
  productInfo: { 
    padding: 12 
  },
  productBrand: { 
    fontSize: 12, 
    color: "#ff6600", 
    fontWeight: "600", 
    marginBottom: 2 
  },
  productName: { 
    fontSize: 14, 
    fontWeight: "600", 
    color: "#222" 
  },
  productPrice: { 
    fontSize: 16, 
    fontWeight: "700", 
    color: "#ff6600", 
    marginTop: 4 
  },
  productStock: { 
    fontSize: 11, 
    color: "#666", 
    marginTop: 2 
  },
  addButton: { 
    position: "absolute", 
    bottom: 12, 
    right: 12, 
    backgroundColor: "#ff6600", 
    width: 36, 
    height: 36, 
    borderRadius: 18, 
    justifyContent: "center", 
    alignItems: "center", 
    elevation: 3 
  },
});

const modalStyles = StyleSheet.create({
  backdrop: { 
    flex: 1, 
    backgroundColor: "rgba(0,0,0,0.45)", 
    justifyContent: "flex-end" 
  },
  centered: { 
    justifyContent: "flex-end", 
    flex: 1 
  },
  modal: { 
    backgroundColor: "#fff", 
    borderTopLeftRadius: 16, 
    borderTopRightRadius: 16, 
    padding: 16 
  },
  modalTitle: { 
    fontSize: 18, 
    fontWeight: "800", 
    marginBottom: 12 
  },
  modalRow: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center", 
    paddingVertical: 10, 
    borderBottomWidth: 1, 
    borderBottomColor: "#f2f2f2" 
  },
  modalItem: { 
    fontSize: 14, 
    color: "#333", 
    fontWeight: "600" 
  },
  modalItemSmall: { 
    fontSize: 12, 
    color: "#666" 
  },
  qtyControl: { 
    flexDirection: "row", 
    alignItems: "center", 
    backgroundColor: "#f8f9fa", 
    borderRadius: 20, 
    paddingHorizontal: 4 
  },
  qtyBtn: { 
    padding: 6 
  },
  qtyText: { 
    marginHorizontal: 12, 
    fontWeight: "700", 
    minWidth: 20, 
    textAlign: "center" 
  },
  totalRow: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    marginTop: 8 
  },
  totalLabel: { 
    fontSize: 16, 
    fontWeight: "700" 
  },
  totalAmount: { 
    fontSize: 18, 
    fontWeight: "900", 
    color: "#222" 
  },
  paymentMethods: { 
    flexDirection: "row", 
    marginTop: 12, 
    gap: 8 
  },
  payBtn: { 
    paddingVertical: 10, 
    paddingHorizontal: 16, 
    borderRadius: 10, 
    backgroundColor: "#f2f2f2" 
  },
  payBtnActive: { 
    backgroundColor: "#ff6600" 
  },
  payText: { 
    color: "#333", 
    fontWeight: "700" 
  },
  payTextActive: { 
    color: "#fff", 
    fontWeight: "800" 
  },
  input: { 
    marginTop: 10, 
    borderWidth: 1, 
    borderColor: "#eee", 
    padding: 10, 
    borderRadius: 8 
  },
  changeRow: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    marginTop: 10 
  },
  changeLabel: { 
    color: "#666" 
  },
  changeValue: { 
    fontWeight: "800" 
  },
  actionsRow: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    marginTop: 12 
  },
  closeBtn: { 
    padding: 12, 
    borderRadius: 10, 
    backgroundColor: "#eee", 
    flex: 1, 
    marginRight: 8, 
    alignItems: "center" 
  },
  closeText: { 
    color: "#333", 
    fontWeight: "700"
   },
  confirmBtn: { 
    padding: 12, 
    borderRadius: 10, 
    backgroundColor: "#2a9d8f", 
    flex: 1, marginLeft: 8, 
    alignItems: "center" 
  },
  confirmText: { 
    color: "#fff", 
    fontWeight: "800" 
  },
});