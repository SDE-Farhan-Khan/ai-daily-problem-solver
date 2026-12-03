import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Image, Animated } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { FigmaColors } from '@/constants/theme';
import { ensureGuestAuthenticated } from '@/services/auth';
import { ensureUserProfile } from '@/services/user-service';
import { initializeFirebaseAppCheck, verifyAppCheckToken } from '@/services/app-check';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [isSplashVisible, setIsSplashVisible] = useState(true);
  const splashOpacity = React.useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Hide native splash immediately and transition to React Native animated branded splash
    SplashScreen.hideAsync().catch(() => {});

    // Ensure persistent anonymous guest authentication session & user profile on app startup
    ensureGuestAuthenticated()
      .then((uid) => ensureUserProfile(uid))
      .catch((err) => {
        console.warn('[RootLayout] Startup auth/profile initialization error:', err);
      });

    // Initialize Firebase App Check once on startup for Expo Go
    initializeFirebaseAppCheck()
      .then(() => verifyAppCheckToken())
      .then((result) => {
        if (result.success) {
          console.log('[RootLayout] Firebase App Check verified successfully.');
        } else {
          console.warn('[RootLayout] Firebase App Check verification notice:', result.error);
        }
      })
      .catch((err) => {
        console.warn('[RootLayout] App Check startup initialization error:', err?.message || err);
      });

    const timer = setTimeout(() => {
      Animated.timing(splashOpacity, {
        toValue: 0,
        duration: 450,
        useNativeDriver: true,
      }).start(() => {
        setIsSplashVisible(false);
      });
    }, 1100);

    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: FigmaColors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="ask-ai" options={{ animation: 'none' }} />
        <Stack.Screen name="save" options={{ animation: 'none' }} />
        <Stack.Screen name="explore" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="history" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="report-problem" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="terms" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="privacy" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="loading" options={{ animation: 'fade' }} />
        <Stack.Screen name="result" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="upgrade" options={{ animation: 'slide_from_bottom' }} />
      </Stack>

      {/* Branded Splash Screen Overlay (Figma Splash Screen) */}
      {isSplashVisible && (
        <Animated.View style={[styles.splashOverlay, { opacity: splashOpacity }]} pointerEvents="none">
          <View style={styles.splashContent}>
            <View style={styles.splashEmblemCircle}>
              <Image
                source={require('@/assets/branding/logo-brain-wrench.png')}
                style={styles.splashLogo}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.splashTitle}>AI Daily Problem Solver</Text>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FigmaColors.background,
  },
  splashOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: FigmaColors.background,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 99999,
  },
  splashContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  splashEmblemCircle: {
    width: 136,
    height: 136,
    borderRadius: 68,
    backgroundColor: FigmaColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: FigmaColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.32,
    shadowRadius: 18,
    elevation: 10,
  },
  splashLogo: {
    width: 88,
    height: 88,
  },
  splashTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: FigmaColors.text,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
});
