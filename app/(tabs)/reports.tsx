// app/(tabs)/reports.tsx
import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Alert,
  ScrollView,
  Modal,
  Pressable,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useColorScheme } from "react-native";
import * as Print from "expo-print";
import { useFocusEffect } from "@react-navigation/native";

const FILTERS = [
  { label: "Today", value: "today" },
  { label: "Yesterday", value: "yesterday" },
  { label: "Last 7 Days", value: "week" },
  { label: "Custom Range", value: "custom" },
];

export default function Reports() {
  const [filter, setFilter] = useState<"today" | "yesterday" | "week" | "custom">("today");
  const [showCalendar, setShowCalendar] = useState(false);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [selectingStart, setSelectingStart] = useState(true);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const getApiBase = () => {
    if (typeof window !== "undefined") {
      const origin = window.location.origin || "";
      if (/localhost:\d+/.test(origin)) return "http://localhost/REXORA/LoginForm";
      return `${origin}/REXORA/LoginForm`;
    }
    if (Platform.OS === "android") return "http://10.0.2.2/REXORA/LoginForm";
    return "http://localhost/REXORA/LoginForm";
  };

  const fetchReports = useCallback(
    async (sDate?: string | null, eDate?: string | null) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (sDate) params.append("start_date", sDate);
        if (eDate) params.append("end_date", eDate);

        const url =
          getApiBase() + "/api/reports.php" + (params.toString() ? `?${params.toString()}` : "");

        const res = await fetch(url, { credentials: "include" });
        const txt = await res.text();

        let json: any = null;
        try { json = JSON.parse(txt); } catch (_) {}

        if (res.ok && json?.success) {
          setTransactions(json.transactions ?? []);
          setProducts(json.products ?? []);
        } else {
          const msg = json?.message ?? txt ?? `Server ${res.status}`;
          Alert.alert("Reports error", String(msg));
        }
      } catch (err: any) {
        console.error("Fetch reports error", err);
        Alert.alert("Reports error", err?.message ?? String(err));
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      let s: string | null = null;
      let e: string | null = null;
      const today = new Date();

      if (filter === "today") {
        s = e = today.toISOString().slice(0, 10);
      } else if (filter === "yesterday") {
        const y = new Date(today);
        y.setDate(y.getDate() - 1);
        s = e = y.toISOString().slice(0, 10);
      } else if (filter === "week") {
        const w = new Date(today);
        w.setDate(w.getDate() - 6);
        s = w.toISOString().slice(0, 10);
        e = today.toISOString().slice(0, 10);
      } else if (filter === "custom" && startDate && endDate) {
        s = startDate.toISOString().slice(0, 10);
        e = endDate.toISOString().slice(0, 10);
      }

      fetchReports(s, e);
    }, [fetchReports, filter, startDate, endDate])
  );

  const filtered = transactions.filter((t) => {
    const saleDate = new Date(t.datetime);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (filter === "today") return saleDate >= today;
    if (filter === "yesterday") {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      return saleDate >= y && saleDate < today;
    }
    if (filter === "week") {
      const w = new Date(today);
      w.setDate(w.getDate() - 6);
      return saleDate >= w;
    }
    if (filter === "custom" && startDate && endDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      return saleDate >= start && saleDate <= end;
    }
    return false;
  });

  const total = filtered.reduce((a, b) => a + (b.total_amount ?? 0), 0);

  // ———————————————————— ESCAPE HTML ————————————————————
  const escapeHtml = (text: string) => {
    return text.replace(/[&<>"']/g, (m) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[m]!)
    );
  };

  // ———————————————————— PRINT REPORT ————————————————————
  const handlePrint = async () => {
    if (filtered.length === 0) {
      Alert.alert("No reports to print");
      return;
    }

    const now = new Date();
    const dateStr = now.toLocaleString();
    const reportTitle = "REXORA SALES REPORT";
    const backend = getApiBase();
    const logoUrl = `${backend}/assets/images/icon.png`;

    const dateRange =
      filter === "custom" && startDate && endDate
        ? `${startDate.toISOString().slice(0, 10)} to ${endDate.toISOString().slice(0, 10)}`
        : filter === "today" ? "Today"
        : filter === "yesterday" ? "Yesterday"
        : "Last 7 Days";

    const rows = filtered
      .map((t) => {
        // Build product list from `t.items` (assuming API returns it)
        const items = t.items || [];
        const productLines = items
          .map((it: any) => {
            const name = escapeHtml(it.product_name || it.name || "Unknown");
            const qty = it.qty || it.quantity || 0;
            const price = (it.price || 0).toFixed(2);
            return `${name} x${qty} @ ₱${price}`;
          })
          .join("<br/>");

        return `
        <tr>
          <td style="padding:8px 0;font-size:13px;">${t.sale_id}</td>
          <td style="padding:8px 0;font-size:13px;">${t.datetime}</td>
          <td style="padding:8px 0;text-align:right;font-size:13px;">₱${(t.total_amount ?? 0).toFixed(2)}</td>
          <td style="padding:8px 0;font-size:13px;text-align:left;">${productLines || "—"}</td>
        </tr>`;
      })
      .join("");

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sales Report</title>
  <style>
    @page { size: A4; margin: 15mm; }
    body {
      margin: 0; padding: 20px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 13px;
      line-height: 1.5;
      color: #000;
    }
    .header { text-align: center; margin-bottom: 20px; }
    .logo { width: 60px; height: auto; margin-bottom: 8px; }
    .title { font-size: 18px; font-weight: 800; color: #ff6600; margin: 4px 0; }
    .meta { font-size: 11px; color: #555; margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th { background: #ff6600; color: white; padding: 10px 8px; text-align: left; font-weight: 700; font-size: 12px; }
    td { padding: 8px; border-bottom: 1px solid #eee; vertical-align: top; }
    .right { text-align: right; }
    .totals { margin-top: 20px; font-weight: 700; text-align: right; }
    .footer { margin-top: 30px; font-size: 11px; color: #777; text-align: center; }
    @media print {
      body { -webkit-print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="header">
    <img class="logo" src="${logoUrl}" alt="Rexora" />
    <div class="title">${reportTitle}</div>
    <div class="meta">Period: ${dateRange}</div>
    <div class="meta">Printed: ${dateStr}</div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:12%;">Sale ID</th>
        <th style="width:20%;">Date & Time</th>
        <th style="width:15%;" class="right">Total</th>
        <th style="width:53%;">Items</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>

  <div class="totals">
    <div>TOTAL SALES: ₱${total.toFixed(2)}</div>
  </div>

  <div class="footer">
    Thank you for choosing Rexora POS
  </div>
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
    } catch (e: any) {
      console.error("Print error:", e);
      Alert.alert("Print failed", e?.message || "Unknown error");
    }
  };

  // ———————————————————— CALENDAR & UI (unchanged) ————————————————————
  const generateCalendarDays = (year: number, month: number) => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days = [];
    const prevMonthDays = new Date(year, month, 0).getDate();

    for (let i = firstDay - 1; i >= 0; i--) {
      days.push({ day: prevMonthDays - i, currentMonth: false });
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push({ day: i, currentMonth: true });
    }
    const totalCells = Math.ceil(days.length / 7) * 7;
    for (let i = days.length; i < totalCells; i++) {
      days.push({ day: i - days.length + 1, currentMonth: false });
    }
    return days;
  };

  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());

  const handleDateSelect = (day: number) => {
    const selected = new Date(calendarYear, calendarMonth, day);
    if (selectingStart) {
      setStartDate(selected);
      setEndDate(null);
      setSelectingStart(false);
    } else {
      if (selected < startDate!) {
        setStartDate(selected);
        setEndDate(startDate);
      } else {
        setEndDate(selected);
      }
      setSelectingStart(true);
      setFilter("custom");
      setShowCalendar(false);
    }
  };

  const resetCustom = () => {
    setStartDate(null);
    setEndDate(null);
    setFilter("today");
  };

  return (
    <View style={[styles.container, isDark && styles.darkContainer]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Transaction Sales Report</Text>
        <TouchableOpacity style={styles.printIcon} onPress={handlePrint}>
          <MaterialIcons name="print" size={26} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Action Bar */}
      <View style={styles.actionBar}>
        <View style={styles.filterBox}>
          <MaterialIcons name="filter-list" size={20} color="#666" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScrollContent}
            refreshControl={<RefreshControl refreshing={loading} onRefresh={() => fetchReports()} />}
          >
            {FILTERS.map((f) => (
              <TouchableOpacity
                key={f.value}
                style={[styles.filterBtn, filter === f.value && styles.filterBtnActive]}
                onPress={() => {
                  setFilter(f.value as any);
                  if (f.value !== "custom") {
                    setStartDate(null);
                    setEndDate(null);
                  }
                }}
              >
                <Text style={[styles.filterTxt, filter === f.value && styles.filterTxtActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <TouchableOpacity style={styles.calendarBtn} onPress={() => setShowCalendar(true)}>
            <MaterialIcons name="calendar-today" size={22} color="#ff6600" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Custom Range Display */}
      {filter === "custom" && startDate && endDate && (
        <View style={styles.dateRangeDisplay}>
          <Text style={styles.dateRangeText}>
            {startDate.toISOString().slice(0, 10)} to {endDate.toISOString().slice(0, 10)}
          </Text>
          <TouchableOpacity onPress={resetCustom}>
            <MaterialIcons name="close" size={18} color="#666" />
          </TouchableOpacity>
        </View>
      )}

      {/* Summary Card */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>
          {filter === "custom" ? "Filtered" : "Overall"} Transactions ({filtered.length})
        </Text>
        <Text style={styles.summaryAmount}>₱{total.toFixed(2)}</Text>

        <TouchableOpacity style={styles.printBtn} onPress={handlePrint}>
          <MaterialIcons name="print" size={20} color="#fff" />
          <Text style={styles.printText}>Print Report</Text>
        </TouchableOpacity>
      </View>

      {/* Table */}
      <View style={styles.tableCard}>
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="small" color="#ff6600" />
            <Text style={{ marginTop: 8, color: "#666" }}>Loading reports…</Text>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.center}>
            <Text>No transactions in the selected range.</Text>
          </View>
        ) : (
          <ScrollView horizontal>
            <View>
              <View style={styles.thead}>
                <Text style={[styles.th, { width: 80 }]}>ID</Text>
                <Text style={[styles.th, { width: 160 }]}>Date & Time</Text>
                <Text style={[styles.th, { width: 140 }]}>Total (₱)</Text>
                <Text style={[styles.th, { width: 400 }]}>Products</Text>
              </View>

              <FlatList
                data={filtered}
                keyExtractor={(i) => i.sale_id.toString()}
                renderItem={({ item }) => {
                  const items = item.items || [];
                  const productText = items
                    .map((it: any) => `${it.product_name || "Item"} x${it.qty || 0}`)
                    .join(", ");
                  return (
                    <View style={styles.tr}>
                      <Text style={[styles.td, { width: 80 }]}>{item.sale_id}</Text>
                      <Text style={[styles.td, { width: 160 }]}>{item.datetime}</Text>
                      <Text style={[styles.td, { width: 140, textAlign: "right" }]}>
                        ₱{(item.total_amount ?? 0).toFixed(2)}
                      </Text>
                      <Text style={[styles.td, { width: 400, textAlign: "left", paddingLeft: 10 }]}>
                        {productText || "—"}
                      </Text>
                    </View>
                  );
                }}
              />
            </View>
          </ScrollView>
        )}
      </View>

      {/* Calendar Modal */}
      <Modal visible={showCalendar} transparent animationType="slide">
        <Pressable style={styles.modalBackdrop} onPress={() => setShowCalendar(false)}>
          <View style={styles.calendarModal}>
            <View style={styles.calendarHeader}>
              <TouchableOpacity
                onPress={() => {
                  const prev = new Date(calendarYear, calendarMonth - 1);
                  setCalendarYear(prev.getFullYear());
                  setCalendarMonth(prev.getMonth());
                }}
              >
                <MaterialIcons name="chevron-left" size={28} color="#333" />
              </TouchableOpacity>
              <Text style={styles.calendarTitle}>
                {new Date(calendarYear, calendarMonth).toLocaleString("default", {
                  month: "long",
                  year: "numeric",
                })}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  const next = new Date(calendarYear, calendarMonth + 1);
                  setCalendarYear(next.getFullYear());
                  setCalendarMonth(next.getMonth());
                }}
              >
                <MaterialIcons name="chevron-right" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            <View style={styles.weekdays}>
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <Text key={d} style={styles.weekday}>
                  {d}
                </Text>
              ))}
            </View>

            <View style={styles.calendarGrid}>
              {generateCalendarDays(calendarYear, calendarMonth).map((cell, i) => {
                const date = new Date(calendarYear, calendarMonth, cell.day);
                const isSelected =
                  (startDate && date.toDateString() === startDate.toDateString()) ||
                  (endDate && date.toDateString() === endDate.toDateString());
                const isInRange = startDate && endDate && date > startDate && date < endDate;
                const isStart = startDate && date.toDateString() === startDate.toDateString();
                const isEnd = endDate && date.toDateString() === endDate.toDateString();

                return (
                  <TouchableOpacity
                    key={i}
                    disabled={!cell.currentMonth}
                    style={[
                      styles.calendarDay,
                      !cell.currentMonth && styles.disabledDay,
                      isSelected && styles.selectedDay,
                      isInRange && styles.inRangeDay,
                      isStart && styles.rangeStart,
                      isEnd && styles.rangeEnd,
                    ]}
                    onPress={() => cell.currentMonth && handleDateSelect(cell.day)}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        !cell.currentMonth && styles.disabledText,
                        isSelected && styles.selectedText,
                      ]}
                    >
                      {cell.day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.calendarActions}>
              <TouchableOpacity
                style={styles.clearBtn}
                onPress={() => {
                  setStartDate(null);
                  setEndDate(null);
                  setShowCalendar(false);
                }}
              >
                <Text style={styles.clearText}>Clear</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.doneBtn} onPress={() => setShowCalendar(false)}>
                <Text style={styles.doneText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

/* ------------------------------------------------- STYLES (unchanged) ------------------------------------------------- */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f4f4f8" },
  darkContainer: { backgroundColor: "#0f0f1e" },
  header: {
    height: 100,
    paddingHorizontal: 20,
    paddingTop: 40,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#ff6600",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    elevation: 8,
  },
  title: { color: "#fff", fontSize: 22, fontWeight: "800" },
  printIcon: { position: "absolute", right: 20, bottom: 20 },
  actionBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
  },
  filterBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingLeft: 12,
    paddingRight: 8,
    height: 48,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    flex: 1,
    marginRight: 12,
  },
  filterScrollContent: { alignItems: "center", paddingRight: 12 },
  filterBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginHorizontal: 4,
  },
  filterBtnActive: { backgroundColor: "#ff6600" },
  filterTxt: { fontSize: 14, fontWeight: "600", color: "#666" },
  filterTxtActive: { color: "#fff" },
  calendarBtn: { padding: 8 },
  dateRangeDisplay: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 16,
    padding: 12,
    backgroundColor: "#fffbe6",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ffeaa7",
  },
  dateRangeText: { fontWeight: "600", color: "#d35400" },
  summaryCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 20,
    borderRadius: 20,
    backgroundColor: "#fff",
    alignItems: "center",
    elevation: 6,
  },
  summaryLabel: { color: "#666", fontSize: 15, marginBottom: 6 },
  summaryAmount: { fontSize: 36, fontWeight: "900", color: "#222" },
  printBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ff6600",
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: 12,
  },
  printText: { color: "#fff", fontWeight: "700", marginLeft: 6 },
  tableCard: {
    flex: 1,
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: "#fff",
    borderRadius: 20,
    overflow: "hidden",
    elevation: 6,
  },
  thead: {
    flexDirection: "row",
    backgroundColor: "#ff6600",
    paddingVertical: 16,
    paddingHorizontal: 8,
  },
  tr: {
    flexDirection: "row",
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  th: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 15,
    paddingHorizontal: 10,
  },
  td: {
    fontSize: 15,
    color: "#333",
    paddingHorizontal: 10,
    textAlign: "center",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  calendarModal: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 20,
    width: "90%",
    maxHeight: "80%",
    elevation: 10,
  },
  calendarHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  calendarTitle: { fontSize: 18, fontWeight: "700", color: "#333" },
  weekdays: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  weekday: { width: 40, textAlign: "center", fontWeight: "600", color: "#666" },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  calendarDay: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    margin: 2,
    borderRadius: 20,
  },
  disabledDay: { opacity: 0.3 },
  selectedDay: { backgroundColor: "#ff6600" },
  inRangeDay: { backgroundColor: "#ffe5d0" },
  rangeStart: { borderTopLeftRadius: 20, borderBottomLeftRadius: 20 },
  rangeEnd: { borderTopRightRadius: 20, borderBottomRightRadius: 20 },
  dayText: { fontSize: 14, color: "#333" },
  disabledText: { color: "#aaa" },
  selectedText: { color: "#fff", fontWeight: "700" },
  calendarActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
  },
  clearBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#f0f0f0",
  },
  clearText: { color: "#666", fontWeight: "600" },
  doneBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#2a9d8f",
  },
  doneText: { color: "#fff", fontWeight: "700" },
});