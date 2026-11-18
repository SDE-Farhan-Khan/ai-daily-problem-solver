import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Image, Animated } from 'react-native';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import CustomBottomTabBar from '@/components/custom-bottom-tab-bar';
import { FigmaColors } from '@/constants/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [isSplashVisible, setIsSplashVisible] = useState(true);
  const splashOpacity = React.useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Hide native splash immediately and transition to React Native animated branded splash
    SplashScreen.hideAsync().catch(() => {});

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
      <Tabs
        tabBar={(props) => <CustomBottomTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: FigmaColors.background },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
          }}
        />
        <Tabs.Screen
          name="ask-ai"
          options={{
            title: 'ASK AI',
          }}
        />
        <Tabs.Screen
          name="save"
          options={{
            title: 'Save',
          }}
        />
        <Tabs.Screen
          name="explore"
          options={{
            href: null,
            title: 'Explore More',
          }}
        />
        <Tabs.Screen
          name="history"
          options={{
            href: null,
            title: 'Prompt History',
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            href: null,
            title: 'Settings',
          }}
        />
        <Tabs.Screen
          name="loading"
          options={{
            href: null,
            title: 'Loading',
          }}
        />
        <Tabs.Screen
          name="result"
          options={{
            href: null,
            title: 'Plan Result',
          }}
        />
      </Tabs>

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
