import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Image,
  Platform,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors, Shadows } from '@/constants/theme';
import { requestSolution, ResponseLevel, OutputFormat } from '@/services/solution-service';
import { setLatestSolution, setLatestImageUri } from '@/services/solution-store';
import { saveConversation } from '@/services/history-service';

const STATUS_STEPS = [
  'Initializing AI solver...',
  'Checking service configuration...',
  'Analyzing problem context...',
  'Preparing step-by-step plan...',
];

const STATUS_STEPS_IMAGE = [
  'Processing attached photo...',
  'Analyzing visual details with Gemini...',
  'Synthesizing tailored diagnosis...',
  'Finalizing step-by-step solution...',
];

const STATUS_STEPS_WEB = [
  'Connecting to live web search...',
  'Retrieving current sources via Tavily...',
  'Grounding facts with Gemini AI...',
  'Finalizing verified solution plan...',
];

export default function LoadingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    prompt?: string;
    category?: string;
    responseLevel?: ResponseLevel;
    format?: OutputFormat;
    attachedImage?: string;
    useInternet?: string;
  }>();

  const isWebSearch = params.useInternet === 'true';
  const hasImage = Boolean(params.attachedImage);
  const activeStatusSteps = isWebSearch
    ? STATUS_STEPS_WEB
    : hasImage
    ? STATUS_STEPS_IMAGE
    : STATUS_STEPS;

  const [statusIndex, setStatusIndex] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Animation values for concentric radar pulsing rings
  const pulseAnim1 = useRef(new Animated.Value(0.85)).current;
  const pulseAnim2 = useRef(new Animated.Value(0.7)).current;
  const opacityAnim1 = useRef(new Animated.Value(0.7)).current;
  const opacityAnim2 = useRef(new Animated.Value(0.5)).current;

  // Pulse animation reference
  const pulseLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  const startAnimation = useCallback(() => {
    pulseLoopRef.current = Animated.loop(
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
    pulseLoopRef.current.start();
  }, [opacityAnim1, opacityAnim2, pulseAnim1, pulseAnim2]);

  const stopAnimation = useCallback(() => {
    if (pulseLoopRef.current) {
      pulseLoopRef.current.stop();
    }
  }, []);

  const executeRequest = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setStatusIndex(0);
    startAnimation();

    const minDisplayTime = new Promise((resolve) => setTimeout(resolve, 1000));
    const questionText = params.prompt || 'My Dishwasher leaves white spots on all my dishes and glasses.';

    try {
      // Execute request with minimum display timer for smooth animation
      const [apiResult] = await Promise.all([
        requestSolution({
          question: questionText,
          responseLevel: params.responseLevel || 'Simple',
          category: params.category || 'Fix Household Problems',
          outputFormat: params.format || 'Steps',
          attachedImage: params.attachedImage,
          useInternet: isWebSearch,
        }),
        minDisplayTime,
      ]);

      // Cache the result in memory store for the result screen
      setLatestSolution(apiResult);
      if (!params.attachedImage) {
        setLatestImageUri(null);
      }

      // Automatically save question and solution to Firestore conversation history
      try {
        await saveConversation(apiResult);
      } catch (saveErr: any) {
        console.warn('[LoadingScreen] Auto-save conversation notice:', saveErr?.message || saveErr);
      }

      stopAnimation();
      setIsLoading(false);

      // Transition to Result Screen
      router.replace({
        pathname: '/result',
        params: {
          prompt: apiResult.originalQuestion,
          category: apiResult.category || params.category || 'Household',
          solutionId: apiResult.requestId,
          attachedImage: params.attachedImage || undefined,
        },
      });
    } catch (err: any) {
      stopAnimation();
      setIsLoading(false);
      setErrorMessage(
        err.message || 'Unable to generate solution. Please check your connection and try again.'
      );
    }
  }, [params.attachedImage, params.category, params.format, params.prompt, params.responseLevel, router, startAnimation, stopAnimation]);

  useEffect(() => {
    let statusTimer: any = null;
    if (isLoading) {
      statusTimer = setInterval(() => {
        setStatusIndex((prev) => (prev < activeStatusSteps.length - 1 ? prev + 1 : prev));
      }, 700);
    }

    return () => {
      if (statusTimer) clearInterval(statusTimer);
    };
  }, [isLoading, activeStatusSteps.length]);

  useEffect(() => {
    executeRequest();

    return () => {
      stopAnimation();
    };
  }, [executeRequest, stopAnimation]);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.navigate('/ask-ai');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.container}>
        {/* Title & Subtitle */}
        <View style={styles.header}>
          <Text style={styles.mainTitle}>
            {errorMessage ? 'Unable to Generate\nSolution' : 'Working on your\nsolution'}
          </Text>
          <Text style={styles.subtitle}>
            {errorMessage
              ? 'A temporary issue occurred while processing your request.'
              : 'Analyzing your prompt & photo\nthis usually takes a few seconds.'}
          </Text>
        </View>

        {/* Central Graphic Area */}
        {errorMessage ? (
          <View style={styles.errorContainer}>
            <View style={styles.errorIconCircle}>
              <Ionicons name="construct-outline" size={44} color={FigmaColors.primary} />
            </View>

            <Text style={styles.errorTitle}>Generation Notice</Text>
            <Text style={styles.errorMessageText}>{errorMessage}</Text>

            <View style={styles.statusNoticeCard}>
              <Ionicons name="information-circle-outline" size={18} color={FigmaColors.textSecondary} style={{ marginRight: 8, marginTop: 1 }} />
              <Text style={styles.statusNoticeText}>
                Please verify your device connection or tap Go Back to try again with your prompt.
              </Text>
            </View>

            {/* Action Button */}
            <View style={styles.errorActionsRow}>
              <Pressable
                onPress={handleGoBack}
                style={({ pressed }) => [styles.primaryBackButton, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Go back to Ask AI"
              >
                <Ionicons name="arrow-back" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text style={styles.primaryBackText}>Go Back</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <>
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

            {/* Dynamic Status Pill */}
            <View style={styles.statusWrapper}>
              <Text style={styles.statusText}>{activeStatusSteps[statusIndex]}</Text>
            </View>
          </>
        )}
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 48,
  },
  header: {
    alignItems: 'center',
    marginTop: 12,
  },
  mainTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: FigmaColors.text,
    textAlign: 'center',
    letterSpacing: -0.5,
    lineHeight: 40,
    marginBottom: 12,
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
  errorContainer: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    marginVertical: 16,
    ...Shadows.card,
  },
  errorIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#E0F2F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: FigmaColors.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  errorMessageText: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  statusNoticeCard: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 24,
    alignItems: 'flex-start',
  },
  statusNoticeText: {
    flex: 1,
    fontSize: 12,
    color: FigmaColors.textSecondary,
    lineHeight: 17,
  },
  errorActionsRow: {
    width: '100%',
  },
  primaryBackButton: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    backgroundColor: FigmaColors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.raisedButton,
  },
  primaryBackText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
