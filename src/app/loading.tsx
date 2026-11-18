import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Image,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { FigmaColors, BottomTabInset } from '@/constants/theme';

const STATUS_STEPS = [
  'Checking safety & cost ...',
  'Analyzing problem context & photo ...',
  'Diagnosing probable root causes ...',
  'Synthesizing step-by-step fix ...',
  'Finalizing tools and cautions ...',
];

export default function LoadingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ prompt?: string; category?: string }>();
  const [statusIndex, setStatusIndex] = useState(0);

  // Animation values for concentric radar pulsing rings
  const pulseAnim1 = useRef(new Animated.Value(0.85)).current;
  const pulseAnim2 = useRef(new Animated.Value(0.7)).current;
  const opacityAnim1 = useRef(new Animated.Value(0.7)).current;
  const opacityAnim2 = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    // Pulse animation loop
    const pulseLoop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulseAnim1, { toValue: 1.25, duration: 900, useNativeDriver: true }),
          Animated.timing(pulseAnim1, { toValue: 0.85, duration: 900, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(opacityAnim1, { toValue: 0.25, duration: 900, useNativeDriver: true }),
          Animated.timing(opacityAnim1, { toValue: 0.7, duration: 900, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(pulseAnim2, { toValue: 1.45, duration: 1200, useNativeDriver: true }),
          Animated.timing(pulseAnim2, { toValue: 0.7, duration: 1200, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(opacityAnim2, { toValue: 0.15, duration: 1200, useNativeDriver: true }),
          Animated.timing(opacityAnim2, { toValue: 0.5, duration: 1200, useNativeDriver: true }),
        ]),
      ])
    );
    pulseLoop.start();

    // Cycle status text every 700ms
    const statusTimer = setInterval(() => {
      setStatusIndex((prev) => (prev < STATUS_STEPS.length - 1 ? prev + 1 : prev));
    }, 650);

    // Transition to Result Screen after ~2.8s
    const navTimer = setTimeout(() => {
      router.replace({
        pathname: '/result',
        params: {
          prompt: params.prompt || 'My Dishwasher leaves white spots on all my dishes and glasses.',
          category: params.category || 'Household',
        },
      });
    }, 2800);

    return () => {
      pulseLoop.stop();
      clearInterval(statusTimer);
      clearTimeout(navTimer);
    };
  }, []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.container}>
        {/* Title & Subtitle */}
        <View style={styles.header}>
          <Text style={styles.mainTitle}>Working on your{'\n'}solution</Text>
          <Text style={styles.subtitle}>
            Analyzing your prompt & photo{'\n'}this usually takes a few seconds.
          </Text>
        </View>

        {/* Central Radar Pulse Graphic */}
        <View style={styles.radarContainer}>
          {/* Outer Pulsing Ring 2 */}
          <Animated.View
            style={[
              styles.radarRingOuter,
              {
                transform: [{ scale: pulseAnim2 }],
                opacity: opacityAnim2,
              },
            ]}
          />

          {/* Middle Pulsing Ring 1 */}
          <Animated.View
            style={[
              styles.radarRingMiddle,
              {
                transform: [{ scale: pulseAnim1 }],
                opacity: opacityAnim1,
              },
            ]}
          />

          {/* Solid Central Teal Disc with Brain Graphic */}
          <View style={styles.radarCoreDisc}>
            <View style={styles.radarInnerDisc}>
              <Image
                source={require('@/assets/branding/brain-circuit.png')}
                style={styles.brainGlyph}
                resizeMode="contain"
              />
            </View>
          </View>
        </View>

        {/* Dynamic Status Text */}
        <View style={styles.statusWrapper}>
          <Text style={styles.statusText}>{STATUS_STEPS[statusIndex]}</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: FigmaColors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 36,
    paddingBottom: BottomTabInset + 40,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  header: {
    alignItems: 'center',
    gap: 12,
  },
  mainTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: FigmaColors.text,
    textAlign: 'center',
    lineHeight: 34,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 14,
    color: FigmaColors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  radarContainer: {
    width: 240,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 20,
  },
  radarRingOuter: {
    position: 'absolute',
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: 'rgba(0, 177, 160, 0.12)',
  },
  radarRingMiddle: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(0, 177, 160, 0.22)',
  },
  radarCoreDisc: {
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: FigmaColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: FigmaColors.primary,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.35,
        shadowRadius: 14,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  radarInnerDisc: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: '#0FA293',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brainGlyph: {
    width: 52,
    height: 52,
    tintColor: '#FFFFFF',
  },
  statusWrapper: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#D4E2E0',
    alignItems: 'center',
    minWidth: 260,
    marginBottom: 40,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  statusText: {
    fontSize: 14,
    fontWeight: '700',
    color: FigmaColors.textSecondary,
    textAlign: 'center',
  },
});
