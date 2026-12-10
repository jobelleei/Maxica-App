import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions, type CameraType } from "expo-camera";
import { useRouter } from "expo-router";
import { File } from "expo-file-system";
import { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const LOGO_ICON = require("../../assets/images/icon.png");

// Replace with your Mac's current LAN IP if it changes.
const YOLO_API_URL = "http://192.168.1.13:8000/predict";

// Minimum acceptable detection confidence aligned with validation precision (75%).
const MIN_CONFIDENCE = 0.75;

// Request timeout to prevent an indefinitely stuck scan.
const REQUEST_TIMEOUT_MS = 45000;

type WasteDetection = {
  label: string;
  confidence: number;
  class_id: number;
  box: number[];
};

type WasteAnalysis = {
  success: boolean;
  label: string;
  confidence: number;
  detections: WasteDetection[];
  image_width?: number;
  image_height?: number;
};

const COLORS = {
  background: "#DCEDFC",
  navy: "#1A1A8C",
  white: "#FFFFFF",
  scanTint: "rgba(26, 26, 140, 0.22)",
  scanLine: "#7FE0FF",
};

function isValidDetection(detection: WasteDetection): boolean {
  return (
    typeof detection.label === "string" &&
    detection.label.trim().length > 0 &&
    Number.isFinite(detection.confidence) &&
    detection.confidence >= 0 &&
    detection.confidence <= 1
  );
}

async function analyzeWaste(photoUri?: string): Promise<WasteAnalysis> {
  if (!photoUri) {
    throw new Error("No photo was captured. Please try again.");
  }

  const photoFile = new File(photoUri);
  const formData = new FormData();
  formData.append("file", photoFile);

  const controller = new AbortController();

  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    console.log("Sending scan request to:", YOLO_API_URL);

    const response = await fetch(YOLO_API_URL, {
      method: "POST",
      body: formData,
      signal: controller.signal,
    });

    console.log("YOLO response status:", response.status);

    if (!response.ok) {
      let errorMessage = `Server error (${response.status}).`;

      try {
        const errorData = await response.json();

        if (typeof errorData.detail === "string") {
          errorMessage = errorData.detail;
        }
      } catch {
        // Keep the default error message if the response is not valid JSON.
      }

      throw new Error(errorMessage);
    }

    const result = (await response.json()) as WasteAnalysis;

    console.log("YOLO prediction response:", result);

    if (result.success !== true || !Array.isArray(result.detections)) {
      throw new Error("The server returned an invalid prediction response.");
    }

    return result;
  } catch (error) {
    console.error("YOLO request error:", error);

    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(
        "Scanning took too long. Check your connection and try again."
      );
    }

    if (error instanceof TypeError) {
      throw new Error(
        "Cannot connect to the YOLO server. Check your network connection and server address."
      );
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

export default function ScanScreen() {
  const router = useRouter();
  const cameraRef = useRef<CameraView>(null);

  const [permission, requestPermission] = useCameraPermissions();

  const [facing, setFacing] = useState<CameraType>("back");

  const [flashOn, setFlashOn] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [camHeight, setCamHeight] = useState(0);
  const [walkthroughVisible, setWalkthroughVisible] = useState(false);
  const [walkthroughStep, setWalkthroughStep] = useState(0);
  const [uncertainConfidence, setUncertainConfidence] = useState<number | null>(
    null
  );

  const scanAnim = useRef(new Animated.Value(0)).current;

  const walkthroughSteps = [
    {
      title: "Welcome to Maxica Scan",
      description:
        "This quick guide will show you how to scan a waste item and get the best result.",
      icon: "scan-outline" as const,
    },
    {
      title: "Position your item",
      description:
        "Place only one waste item in the camera frame. Keep the whole item visible and use a plain background when possible.",
      icon: "camera-outline" as const,
    },
    {
      title: "Check the lighting",
      description:
        "Use a bright, well-lit area and avoid shadows or glare. Hold your phone steady and make sure the item is in focus.",
      icon: "sunny-outline" as const,
    },
    {
      title: "Capture and scan",
      description:
        "Tap the large button at the bottom to take a photo. Wait while Maxica analyzes the image, then review the detected category and guidance.",
      icon: "scan-circle-outline" as const,
    },
  ];

  useEffect(() => {
    let active = true;

    const checkFirstScan = async () => {
      try {
        const hasSeenWalkthrough = await AsyncStorage.getItem(
          "maxica_scan_walkthrough_seen"
        );
        if (active && hasSeenWalkthrough !== "true") {
          setWalkthroughVisible(true);
        }
      } catch (error) {
        if (active) setWalkthroughVisible(true);
      }
    };

    checkFirstScan();
    return () => {
      active = false;
    };
  }, []);

  const finishWalkthrough = async () => {
    setWalkthroughVisible(false);
    setWalkthroughStep(0);
    try {
      await AsyncStorage.setItem("maxica_scan_walkthrough_seen", "true");
    } catch (error) {
      console.warn("Could not save scan walkthrough status:", error);
    }
  };

  const goToNextWalkthroughStep = () => {
    if (walkthroughStep < walkthroughSteps.length - 1) {
      setWalkthroughStep((step) => step + 1);
    } else {
      void finishWalkthrough();
    }
  };

  const goToPreviousWalkthroughStep = () => {
    setWalkthroughStep((step) => Math.max(0, step - 1));
  };

  // Animated scan line.
  useEffect(() => {
    if (!scanning) {
      scanAnim.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanAnim, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    loop.start();

    return () => loop.stop();
  }, [scanning, scanAnim]);

  const onCameraLayout = (event: LayoutChangeEvent) => {
    setCamHeight(event.nativeEvent.layout.height);
  };

  const toggleFacing = () => {
    if (scanning) return;

    if (facing === "back") {
      setFlashOn(false);
      setFacing("front");
    } else {
      setFacing("back");
    }
  };

  const toggleFlash = () => {
    if (scanning || facing === "front") return;

    setFlashOn((previous) => !previous);
  };

  const handleCapture = async () => {
    if (scanning || !cameraRef.current) return;

    setScanning(true);

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 1,
      });

      if (!photo?.uri) {
        throw new Error("The camera could not capture an image.");
      }

      const result = await analyzeWaste(photo.uri);

      const validDetections = result.detections
        .filter(isValidDetection)
        .sort((a, b) => b.confidence - a.confidence);

      if (validDetections.length === 0) {
        Alert.alert(
          "No Item Detected",
          "Maxica could not identify a waste item. Please position one item clearly in the camera frame, improve the lighting, and scan again.",
          [{ text: "Scan Again" }]
        );
        return;
      }

      const bestDetection = validDetections[0];
      const confidencePercent = Math.round(bestDetection.confidence * 100);

      // Block navigation and show an in-app warning for confidence below 75%.
      if (bestDetection.confidence < MIN_CONFIDENCE) {
        setUncertainConfidence(confidencePercent);
        return;
      }

      // Only detections with confidence of 75% or higher proceed to the Result Screen.
      router.push({
        pathname: "/result" as any,
        params: {
          imageUri: photo.uri,
          label: bestDetection.label,
          confidence: String(bestDetection.confidence),
          uncertain: "false",
        },
      });
    } finally {
      setScanning(false);
    }
  };

  if (!permission) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={COLORS.navy} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.permissionText}>
          Maxica needs camera access to scan waste items.
        </Text>

        <Pressable
          style={styles.permissionButton}
          onPress={() => requestPermission()}
        >
          <Text style={styles.permissionButtonText}>Allow camera</Text>
        </Pressable>
      </View>
    );
  }

  const lineTranslateY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, Math.max(camHeight - 4, 0)],
  });

  const flashDisabled = scanning || facing === "front";

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <Modal
        visible={walkthroughVisible}
        transparent
        animationType="fade"
        onRequestClose={() => void finishWalkthrough()}
        statusBarTranslucent
      >
        <View style={styles.walkthroughBackdrop}>
          <View style={styles.walkthroughCard}>
            <View style={styles.walkthroughIconCircle}>
              <Ionicons
                name={walkthroughSteps[walkthroughStep].icon}
                size={34}
                color={COLORS.navy}
              />
            </View>

            <Text style={styles.walkthroughStepCount}>
              STEP {walkthroughStep + 1} OF {walkthroughSteps.length}
            </Text>
            <Text style={styles.walkthroughTitle}>
              {walkthroughSteps[walkthroughStep].title}
            </Text>
            <Text style={styles.walkthroughDescription}>
              {walkthroughSteps[walkthroughStep].description}
            </Text>

            <View style={styles.walkthroughProgressRow}>
              {walkthroughSteps.map((step, index) => (
                <View
                  key={step.title}
                  style={[
                    styles.walkthroughProgressDot,
                    index === walkthroughStep &&
                      styles.walkthroughProgressDotActive,
                  ]}
                />
              ))}
            </View>

            <View style={styles.walkthroughActions}>
              <Pressable
                onPress={() => void finishWalkthrough()}
                style={styles.walkthroughTextButton}
                accessibilityRole="button"
              >
                <Text style={styles.walkthroughTextButtonLabel}>Skip</Text>
              </Pressable>

              {walkthroughStep > 0 ? (
                <Pressable
                  onPress={goToPreviousWalkthroughStep}
                  style={styles.walkthroughBackButton}
                  accessibilityRole="button"
                >
                  <Text style={styles.walkthroughBackButtonLabel}>Back</Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={goToNextWalkthroughStep}
                style={styles.walkthroughNextButton}
                accessibilityRole="button"
              >
                <Text style={styles.walkthroughNextButtonLabel}>
                  {walkthroughStep === walkthroughSteps.length - 1
                    ? "Start scanning"
                    : "Next"}
                </Text>
                <Ionicons
                  name={
                    walkthroughStep === walkthroughSteps.length - 1
                      ? "checkmark"
                      : "arrow-forward"
                  }
                  size={17}
                  color={COLORS.white}
                />
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Uncertain detection warning */}
      <Modal
        visible={uncertainConfidence !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setUncertainConfidence(null)}
        statusBarTranslucent
      >
        <View style={styles.walkthroughBackdrop}>
          <View style={styles.uncertainCard}>
            <View style={styles.uncertainIconCircle}>
              <Ionicons name="alert-circle-outline" size={38} color="#D97706" />
            </View>

            <Text style={styles.uncertainTitle}>Uncertain Detection</Text>
            <Text style={styles.uncertainDescription}>
              Maxica could not confidently identify this item
              {uncertainConfidence !== null
                ? ` (${uncertainConfidence}% confidence; minimum ${Math.round(
                    MIN_CONFIDENCE * 100
                  )}% required).`
                : "."}
              {"\n\n"}
              Please scan again for a more reliable result.
            </Text>

            <View style={styles.uncertainTips}>
              <Text style={styles.uncertainTipsTitle}>For a better result:</Text>
              <Text style={styles.uncertainTipsText}>
                - Make sure only one waste item is visible.{"\n"}
                - Keep the entire item inside the camera frame.{"\n"}
                - Use bright lighting and avoid shadows.{"\n"}
                - Keep your phone steady and the item in focus.{"\n"}
                - Use a plain background when possible.
              </Text>
            </View>

            <Pressable
              onPress={() => setUncertainConfidence(null)}
              style={styles.uncertainButton}
              accessibilityRole="button"
            >
              <Text style={styles.uncertainButtonText}>Scan Again</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <SafeAreaView style={styles.safeArea}>
        {/* Top bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            disabled={scanning}
            hitSlop={12}
            style={styles.backButton}
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={26} color={COLORS.navy} />
          </Pressable>

          <View style={styles.logoBadge}>
            <Image
              source={LOGO_ICON}
              style={styles.logoImage}
              resizeMode="cover"
            />
          </View>
        </View>

        {/* Camera and controls */}
        <View style={styles.content}>
          <View style={styles.cameraWrapper} onLayout={onCameraLayout}>
            <CameraView
              ref={cameraRef}
              style={styles.camera}
              facing={facing}
              enableTorch={flashOn && facing === "back"}
            />

            {scanning && (
              <View style={styles.scanOverlay} pointerEvents="none">
                <Animated.View
                  style={[
                    styles.scanLine,
                    {
                      transform: [{ translateY: lineTranslateY }],
                    },
                  ]}
                />

                <View style={styles.scanPill}>
                  <ActivityIndicator size="small" color={COLORS.white} />

                  <Text style={styles.scanPillText}>Analyzing image...</Text>
                </View>
              </View>
            )}
          </View>

          <View style={styles.instructionCard}>
            <Text style={styles.instructionTitle}>Tips for a better scan</Text>
            <Text style={styles.instructionText}>
              - Center only one waste item in the frame.{"\n"}
              - Make sure the whole item is visible.{"\n"}
              - Use good lighting and avoid shadows.{"\n"}
              - Keep the camera steady and the item in focus.{"\n"}
              - Use a plain background when possible.
            </Text>
          </View>

          {/* Camera controls */}
          <View style={styles.controls}>
            <Pressable
              onPress={toggleFacing}
              disabled={scanning}
              style={[styles.sideButton, scanning && styles.disabled]}
              accessibilityLabel="Flip camera"
            >
              <Ionicons
                name="camera-reverse-outline"
                size={26}
                color={COLORS.navy}
              />
            </Pressable>

            <Pressable
              onPress={handleCapture}
              disabled={scanning}
              style={({ pressed }) => [
                styles.captureRing,
                pressed && styles.capturePressed,
                scanning && styles.disabled,
              ]}
              accessibilityLabel="Capture and scan"
            >
              <View style={styles.captureInner}>
                {scanning && (
                  <ActivityIndicator size="small" color={COLORS.navy} />
                )}
              </View>
            </Pressable>

            <Pressable
              onPress={toggleFlash}
              disabled={flashDisabled}
              style={[
                styles.sideButton,
                flashOn && styles.sideButtonActive,
                flashDisabled && styles.disabled,
              ]}
              accessibilityLabel="Toggle flash"
            >
              <Ionicons
                name={flashOn ? "flash" : "flash-off-outline"}
                size={26}
                color={flashOn ? COLORS.white : COLORS.navy}
              />
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  walkthroughBackdrop: {
    flex: 1,
    backgroundColor: "rgba(12, 18, 55, 0.62)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  walkthroughCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    elevation: 12,
    shadowColor: "#000000",
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  uncertainCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    elevation: 12,
    shadowColor: "#000000",
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  uncertainIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#FEF3C7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  uncertainTitle: {
    color: COLORS.navy,
    fontSize: 21,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 10,
  },
  uncertainDescription: {
    color: "#454866",
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  uncertainTips: {
    width: "100%",
    backgroundColor: "#F5F7FC",
    borderRadius: 14,
    padding: 14,
    marginTop: 16,
  },
  uncertainTipsTitle: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 6,
  },
  uncertainTipsText: {
    color: "#454866",
    fontSize: 12,
    lineHeight: 19,
  },
  uncertainButton: {
    width: "100%",
    backgroundColor: COLORS.navy,
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 18,
  },
  uncertainButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
  },
  walkthroughIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  walkthroughStepCount: {
    color: "#666A8A",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  walkthroughTitle: {
    color: COLORS.navy,
    fontSize: 21,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 10,
  },
  walkthroughDescription: {
    color: "#454866",
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  walkthroughProgressRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    marginTop: 22,
    marginBottom: 22,
  },
  walkthroughProgressDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#D5D9E7",
  },
  walkthroughProgressDotActive: {
    width: 22,
    backgroundColor: COLORS.navy,
  },
  walkthroughActions: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  walkthroughTextButton: {
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  walkthroughTextButtonLabel: {
    color: "#666A8A",
    fontSize: 14,
    fontWeight: "600",
  },
  walkthroughBackButton: {
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: "#F0F2F8",
  },
  walkthroughBackButtonLabel: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: "700",
  },
  walkthroughNextButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderRadius: 12,
    backgroundColor: COLORS.navy,
  },
  walkthroughNextButtonLabel: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    gap: 20,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: 20,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  logoBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    overflow: "hidden",
  },
  logoImage: {
    width: 44,
    height: 44,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    paddingBottom: 32,
  },
  cameraWrapper: {
    width: "100%",
    aspectRatio: 0.85,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#000000",
  },
  camera: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  scanOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.scanTint,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 16,
  },
  scanLine: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: COLORS.scanLine,
    shadowColor: COLORS.scanLine,
    shadowOpacity: 1,
    shadowRadius: 10,
    shadowOffset: {
      width: 0,
      height: 0,
    },
    elevation: 6,
  },
  scanPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.navy,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  scanPillText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "600",
  },
  instructionCard: {
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.75)",
  },
  instructionTitle: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 6,
  },
  instructionText: {
    color: COLORS.navy,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "left",
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 24,
    paddingHorizontal: 8,
  },
  captureRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 8,
    borderColor: COLORS.navy,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  captureInner: {
    flex: 1,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
  },
  capturePressed: {
    transform: [{ scale: 0.94 }],
  },
  sideButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  sideButtonActive: {
    backgroundColor: COLORS.navy,
  },
  disabled: {
    opacity: 0.4,
  },
  permissionText: {
    color: COLORS.navy,
    fontSize: 16,
    textAlign: "center",
    lineHeight: 23,
  },
  permissionButton: {
    backgroundColor: COLORS.navy,
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 999,
  },
  permissionButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
  },
});