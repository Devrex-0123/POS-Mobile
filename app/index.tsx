import React, { useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  Animated,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Modal,
} from "react-native";
import { useRouter } from "expo-router";

const { height } = Dimensions.get("window");
const SHEET_HEIGHT = height * 0.8;

export default function RexoraLoginScreen() {
  const router = useRouter();
  const translateY = useRef(new Animated.Value(height)).current;
  const [isOpen, setIsOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [loginStatus, setLoginStatus] = useState("");
  const [showLoginOverlay, setShowLoginOverlay] = useState(false);

  const getLoginUrl = () => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const origin = window.location.origin || "";
      if (/localhost:\d+/.test(origin)) {
        return "http://localhost/REXORA/LoginForm/api/login.php";
      }
      return `${origin}/REXORA/LoginForm/api/login.php`;
    }
    if (Platform.OS === "android") {
      return "http://10.0.2.2/REXORA/LoginForm/api/login.php";
    }
    return "http://localhost/REXORA/LoginForm/api/login.php";
  };

  const openSheet = () => {
    setIsOpen(true);
    Animated.spring(translateY, {
      toValue: height - SHEET_HEIGHT,
      useNativeDriver: true,
    }).start();
  };

  const closeSheet = () => {
    setIsOpen(false);
    Animated.spring(translateY, {
      toValue: height,
      useNativeDriver: true,
    }).start();
  };

  const handleLogin = async () => {
    if (!username || !password) {
      setLoginStatus("Please enter username and password.");
      return;
    }

    setLoading(true);
    setShowLoginOverlay(true);
    setLoginStatus("");

    try {
      const apiUrl = getLoginUrl();
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      let result = null;
      try {
        result = await response.json();
      } catch (e) {
        const text = await response.text().catch(() => "");
        throw new Error(`Server returned ${response.status}. ${text}`);
      }

      setLoading(false);
      setShowLoginOverlay(false);

      if (response.ok && result && result.success) {
        const role = result.user && result.user.role ? String(result.user.role) : "";
        if (role !== "Cashier") {
          setLoginStatus("❌ Only users with role 'Cashier' can login here.");
          return;
        }

        setLoginStatus("✅ Login successful!");
        setShowLoginOverlay(true);

        setTimeout(() => {
          closeSheet();
          router.replace("/(tabs)");
        }, 1200);
      } else {
        const msg =
          result && result.message
            ? result.message
            : `Server error (${response.status})`;
        setLoginStatus("❌ " + msg);
      }
    } catch (error) {
      setLoading(false);
      setShowLoginOverlay(false);

      let errMsg = "Unknown";
      if (error) {
        if (typeof error === "string") errMsg = error;
        else if (typeof error === "object" && "message" in error && (error as any).message)
          errMsg = (error as any).message;
        else errMsg = String(error);
      }
      setLoginStatus("⚠️ Network/server error: " + errMsg);
      console.error("Login error:", error);
    }
  };

  const handleLogout = () => {
    router.replace("/");
  };

  const closeSheetIfOpen = () => {
    if (isOpen) {
      closeSheet();
    }
  };

  return (
    <View style={styles.container}>
      {Platform.OS !== "web" ? (
      (() => {
        const Video = require("react-native-video").default;
        return (
          <Video
            source={require("../assets/videos/bg.mp4")}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            repeat
            muted
          />
        );
      })()
    ) : (
      <video
        autoPlay
        muted
        loop
        playsInline
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          zIndex: -1,
        }}
      >
       <source
      src="http://localhost/REXORA/LoginForm/assets/videos/bg.mp4" 
      type="video/mp4"
      />
      </video>
)}


      <View style={styles.overlayDark} />

      {showLoginOverlay && (
        <Modal transparent animationType="fade">
          <View style={styles.loadingOverlay}>
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#ff6600" />
              <Text style={styles.loadingText}>Logging in...</Text>
            </View>
          </View>
        </Modal>
      )}

      {!isOpen && (
        <View style={styles.overlay}>
          <TouchableOpacity activeOpacity={0.8} onPress={openSheet}>
            <Text style={styles.title}>Welcome to REXORA</Text>
            <Text style={styles.subtitle}>Click to continue</Text>
          </TouchableOpacity>
        </View>
      )}

      <Animated.View style={[styles.loginSheet, { transform: [{ translateY }] }]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <View style={styles.sheetHandle} />
          <Text style={styles.loginTitle}>Hello.</Text>
          <Text style={styles.loginSubtitle}>Welcome back to Rexora!</Text>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Username</Text>
            <TextInput
              style={styles.inputBox}
              placeholder="Enter your username"
              placeholderTextColor="rgba(0,0,0,0.3)"
              value={username}
              onChangeText={setUsername}
            />
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.inputBox}
              placeholder="Enter your password"
              secureTextEntry
              placeholderTextColor="rgba(0,0,0,0.3)"
              value={password}
              onChangeText={setPassword}
            />
          </View>

          {!loading ? (
            <TouchableOpacity style={styles.loginButton} onPress={handleLogin}>
              <Text style={styles.loginText}>Login</Text>
            </TouchableOpacity>
          ) : null}

          {loginStatus ? (
            <Text
              style={{
                textAlign: "center",
                marginTop: 15,
                color: loginStatus.includes("✅") ? "green" : "red",
                fontWeight: "500",
              }}
            >
              {loginStatus}
            </Text>
          ) : null}

          <TouchableOpacity onPress={closeSheet}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  overlayDark: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255, 107, 2, 1)",
  },
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    color: "#fff",
    fontSize: 34,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 10,
    letterSpacing: 1,
  },
  subtitle: {
    color: "#f1f1f1",
    fontSize: 18,
    textAlign: "center",
    opacity: 0.9,
  },
  loginSheet: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    height: SHEET_HEIGHT,
    backgroundColor: "#fff",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 30,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: -3 },
    shadowRadius: 6,
    elevation: 10,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 50,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#ccc",
    marginBottom: 15,
  },
  loginTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#000",
  },
  loginSubtitle: {
    fontSize: 22,
    color: "#ff6600ff",
    marginBottom: 25,
  },
  inputContainer: { width: "100%" },
  label: {
    fontSize: 14,
    color: "#555",
    marginTop: 10,
  },
  inputBox: {
    height: 45,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    marginTop: 5,
    paddingHorizontal: 10,
  },
  loginButton: {
    backgroundColor: "#ff8502ff",
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 30,
  },
  loginText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "600",
    fontSize: 16,
  },
  cancelText: {
    marginTop: 15,
    color: "#e63946",
    fontWeight: "500",
    textAlign: "center",
  },

  // 🌒 Loading overlay styles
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
  },
  loadingText: {
    marginTop: 10,
    color: "#333",
    fontWeight: "600",
  },
});
