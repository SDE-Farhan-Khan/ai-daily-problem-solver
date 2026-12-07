import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  AccessibilityInfo,
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors, BottomTabInset, Shadows } from '@/constants/theme';
import { requestSolution, ResponseLevel, OutputFormat } from '@/services/solution-service';
import { getLatestImageUri, setLatestSolution, setLatestImageUri } from '@/services/solution-store';
import { saveConversation } from '@/services/history-service';
import CustomBottomTabBar from '@/components/custom-bottom-tab-bar';
import PurchaseOptionsBottomSheet from '@/components/purchase-options-bottom-sheet';

const STATUS_STEPS = [
  'Analyzing your prompt...',
  'Checking safety & cost ...',
  'Generating step-by-step fix...',
  'Formatting final solution...',
];

const STATUS_STEPS_IMAGE = [
  'Analyzing your prompt & photo...',
  'Checking safety & cost ...',
  'Synthesizing tailored diagnosis...',
  'Formatting final solution...',
];

const STATUS_STEPS_WEB = [
  'Connecting to live web search...',
  'Checking safety & cost ...',
  'Grounding facts with Gemini AI...',
  'Formatting final solution...',
];

export default function LoadingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isCompactWidth = windowWidth <= 340;
  const bottomClearance = BottomTabInset + Math.max(insets.bottom, 12) + 36;

  const params = useLocalSearchParams<{
    prompt?: string;
    category?: string;
    responseLevel?: ResponseLevel;
    format?: OutputFormat;
    attachedImage?: string;
    hasAttachedImage?: string;
    useInternet?: string;
    preview?: string;
  }>();

  const isPreview = params.preview === 'true';
  const isWebSearch = params.useInternet === 'true';
  const hasImage = params.hasAttachedImage === 'true' || Boolean(params.attachedImage);
  const activeStatusSteps = isWebSearch
    ? STATUS_STEPS_WEB
    : hasImage
    ? STATUS_STEPS_IMAGE
    : STATUS_STEPS;

  const [statusIndex, setStatusIndex] = useState(isPreview ? 1 : 0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPurchaseModalVisible, setIsPurchaseModalVisible] = useState(false);

  const currentStatusText = isPreview
    ? 'Checking safety & cost ...'
    : activeStatusSteps[statusIndex];

  // Animated status message transition state & native-driver values
  const [displayedStatusText, setDisplayedStatusText] = useState(currentStatusText);
  const [statusOpacity] = useState(() => new Animated.Value(1));
  const [statusTranslateY] = useState(() => new Animated.Value(0));
  const displayedStatusRef = useRef(currentStatusText);
  const latestStatusTextRef = useRef(currentStatusText);
  const statusAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const statusTransitionIdRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    latestStatusTextRef.current = currentStatusText;
  }, [currentStatusText]);

  // Subtle radar animations (expanding halo + inner circle breathing + ambient dot orbit)
  const breathAnim = useState(() => new Animated.Value(1))[0];
  const orbitAnim = useState(() => new Animated.Value(0))[0];
  const haloProgress = useState(() => new Animated.Value(0))[0];
  const animationLoopRef = useRef<Animated.CompositeAnimation | null>(null);
  const reduceMotionRef = useRef(false);

  const orbitRotate = orbitAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const haloScale = haloProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.26],
  });

  // Seamless 0 -> 0.30 -> 0.16 -> 0 opacity envelope avoids any abrupt flash on loop restart
  const haloOpacity = haloProgress.interpolate({
    inputRange: [0, 0.08, 0.55, 1],
    outputRange: [0, 0.3, 0.16, 0],
  });

  const stopAnimation = useCallback(() => {
    if (animationLoopRef.current) {
      animationLoopRef.current.stop();
      animationLoopRef.current = null;
    }
    breathAnim.setValue(1);
    haloProgress.setValue(0);
  }, [breathAnim, haloProgress]);

  const startAnimation = useCallback(() => {
    if (reduceMotionRef.current) {
      stopAnimation();
      return;
    }

    if (animationLoopRef.current) {
      animationLoopRef.current.stop();
      animationLoopRef.current = null;
    }

    haloProgress.setValue(0);

    animationLoopRef.current = Animated.parallel([
      Animated.loop(
        Animated.timing(haloProgress, {
          toValue: 1,
          duration: 1750,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        })
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(breathAnim, {
            toValue: 1.045,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(breathAnim, {
            toValue: 1,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.loop(
        Animated.timing(orbitAnim, {
          toValue: 1,
          duration: 12000,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ),
    ]);
    animationLoopRef.current.start();
  }, [breathAnim, haloProgress, orbitAnim, stopAnimation]);

  // Respect Android Reduce Motion without touching executeRequest dependencies
  useEffect(() => {
    isMountedRef.current = true;

    const applyReducedMotion = () => {
      stopAnimation();
      statusAnimRef.current?.stop();
      statusAnimRef.current = null;
      statusTransitionIdRef.current += 1;
      displayedStatusRef.current = latestStatusTextRef.current;
      setDisplayedStatusText(latestStatusTextRef.current);
      statusOpacity.setValue(1);
      statusTranslateY.setValue(0);
    };

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (!isMountedRef.current) return;
        reduceMotionRef.current = Boolean(enabled);
        if (enabled) {
          applyReducedMotion();
        }
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        if (!isMountedRef.current) return;
        reduceMotionRef.current = Boolean(enabled);
        if (enabled) {
          applyReducedMotion();
        }
      }
    );

    return () => {
      isMountedRef.current = false;
      subscription?.remove();
      statusAnimRef.current?.stop();
      statusAnimRef.current = null;
    };
  }, [stopAnimation, statusOpacity, statusTranslateY]);

  // Smooth exit (115ms) -> swap -> entrance (200ms) whenever status message text changes
  useEffect(() => {
    if (currentStatusText === displayedStatusRef.current) {
      return;
    }

    const transitionId = ++statusTransitionIdRef.current;
    statusAnimRef.current?.stop();
    statusAnimRef.current = null;

    if (reduceMotionRef.current) {
      displayedStatusRef.current = currentStatusText;
      setDisplayedStatusText(currentStatusText);
      statusOpacity.setValue(1);
      statusTranslateY.setValue(0);
      return;
    }

    const exitAnim = Animated.parallel([
      Animated.timing(statusOpacity, {
        toValue: 0,
        duration: 115,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(statusTranslateY, {
        toValue: -6,
        duration: 115,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]);

    statusAnimRef.current = exitAnim;

    exitAnim.start(() => {
      if (!isMountedRef.current || transitionId !== statusTransitionIdRef.current) {
        return;
      }

      displayedStatusRef.current = currentStatusText;
      setDisplayedStatusText(currentStatusText);

      if (reduceMotionRef.current) {
        statusOpacity.setValue(1);
        statusTranslateY.setValue(0);
        return;
      }

      statusOpacity.setValue(0);
      statusTranslateY.setValue(6);

      const enterAnim = Animated.parallel([
        Animated.timing(statusOpacity, {
          toValue: 1,
          duration: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(statusTranslateY, {
          toValue: 0,
          duration: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);

      statusAnimRef.current = enterAnim;
      enterAnim.start(({ finished }) => {
        if (finished && statusAnimRef.current === enterAnim) {
          statusAnimRef.current = null;
        }
      });
    });

    return () => {
      if (statusTransitionIdRef.current === transitionId) {
        statusAnimRef.current?.stop();
        statusAnimRef.current = null;
      }
    };
  }, [currentStatusText, statusOpacity, statusTranslateY]);

  const executeRequest = useCallback(async () => {
    if (isPreview) {
      setIsLoading(true);
      setErrorMessage(null);
      setStatusIndex(1);
      startAnimation();
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setStatusIndex(0);
    startAnimation();

    const minDisplayTime = new Promise((resolve) => setTimeout(resolve, 1000));
    const questionText = params.prompt || 'My Dishwasher leaves white spots on all my dishes and glasses.';
    const attachedImageUri =
      params.hasAttachedImage === 'true' || Boolean(params.attachedImage)
        ? getLatestImageUri() || params.attachedImage || undefined
        : undefined;

    try {
      // Execute request with minimum display timer for smooth animation
      const [apiResult] = await Promise.all([
        requestSolution({
          question: questionText,
          responseLevel: params.responseLevel || 'Simple',
          category: params.category || 'Fix Household Problems',
          outputFormat: params.format || 'Steps',
          attachedImage: attachedImageUri,
          useInternet: isWebSearch,
        }),
        minDisplayTime,
      ]);

      // Preserve pristine local image URI alongside the generated solution
      setLatestSolution(apiResult);
      setLatestImageUri(apiResult.attachedImageUri || attachedImageUri || null);

      // Automatically save question and solution to Firestore conversation history
      try {
        await saveConversation(apiResult);
      } catch (saveErr: any) {
        console.warn('[LoadingScreen] Auto-save conversation notice:', saveErr?.message || saveErr);
      }

      stopAnimation();
      setIsLoading(false);

      // Transition to Result Screen without mangling file:// URIs in query params
      router.replace({
        pathname: '/result',
        params: {
          prompt: apiResult.originalQuestion,
          category: apiResult.category || params.category || 'Household',
          solutionId: apiResult.requestId,
        },
      });
    } catch (err: any) {
      stopAnimation();
      setIsLoading(false);
      setErrorMessage(
        err.message || 'Unable to generate solution. Please check your connection and try again.'
      );
    }
  }, [
    isPreview,
    isWebSearch,
    params.attachedImage,
    params.hasAttachedImage,
    params.category,
    params.format,
    params.prompt,
    params.responseLevel,
    router,
    startAnimation,
    stopAnimation,
  ]);

  useEffect(() => {
    if (isPreview) return;

    let statusTimer: any = null;
    if (isLoading) {
      statusTimer = setInterval(() => {
        setStatusIndex((prev) => (prev < activeStatusSteps.length - 1 ? prev + 1 : prev));
      }, 700);
    }

    return () => {
      if (statusTimer) clearInterval(statusTimer);
    };
  }, [isLoading, isPreview, activeStatusSteps.length]);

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
      <View style={[styles.container, { paddingBottom: bottomClearance }]}>
        {/* Title & Subtitle */}
        <View style={styles.header}>
          <Text style={[styles.mainTitle, isCompactWidth && styles.mainTitleCompact]}>
            {errorMessage ? 'Unable to Generate\nSolution' : 'Working on your\nsolution'}
          </Text>
          <Text style={styles.subtitle}>
            {errorMessage
              ? 'A temporary issue occurred while processing your request.'
              : 'Analyzing your prompt & photo\nthis usually takes a few seconds.'}
          </Text>
        </View>

        {/* Central Graphic & Status Area */}
        {errorMessage ? (
          <View style={styles.errorContainer}>
            <View style={styles.errorIconCircle}>
              <Ionicons name="construct-outline" size={44} color={FigmaColors.primary} />
            </View>

            <Text style={styles.errorTitle}>Generation Notice</Text>
            <Text style={styles.errorMessageText}>{errorMessage}</Text>

            <View style={styles.statusNoticeCard}>
              <Ionicons
                name="information-circle-outline"
                size={18}
                color={FigmaColors.textSecondary}
                style={{ marginRight: 8, marginTop: 1 }}
              />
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
          <View style={styles.centerSection}>
            <View style={styles.radarContainer}>
              {/* Expanding Translucent Teal Radar Halo (Absolutely Positioned, Native Driver) */}
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.radarHaloRing,
                  {
                    opacity: haloOpacity,
                    transform: [{ scale: haloScale }],
                  },
                ]}
              />

              {/* Outer Solid Teal Circle */}
              <View style={styles.radarOuterCircle}>
                {/* Subtle Gently Orbiting Radar Dots */}
                <Animated.View
                  style={[
                    styles.orbitLayer,
                    { transform: [{ rotate: orbitRotate }] },
                  ]}
                >
                  <View style={styles.orbitDotTopRight} />
                  <View style={styles.orbitDotBottomLeft} />
                </Animated.View>

                {/* Inner Lighter Teal Breathing Circle + Crisp White Brain */}
                <Animated.View
                  style={[
                    styles.radarInnerCircle,
                    { transform: [{ scale: breathAnim }] },
                  ]}
                >
                  <Image
                    source={require('@/assets/icons/loading-brain.png')}
                    style={styles.brainGlyph}
                    resizeMode="contain"
                  />
                </Animated.View>
              </View>
            </View>

            {/* Clean Unboxed Status Text Directly on Background with Smooth Transition */}
            <View style={styles.statusTextWrapper}>
              <Animated.Text
                style={[
                  styles.statusText,
                  {
                    opacity: statusOpacity,
                    transform: [{ translateY: statusTranslateY }],
                  },
                ]}
              >
                {displayedStatusText}
              </Animated.Text>
            </View>
          </View>
        )}

        {/* Bottom CTA: Compact Gradient Upgrade to Pro */}
        <View style={styles.footerActions}>
          <Pressable
            onPress={() => setIsPurchaseModalVisible(true)}
            style={({ pressed }) => [styles.upgradeProButton, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Upgrade to Pro"
          >
            <Image
              source={require('@/assets/icons/crown-white.png')}
              style={styles.crownIcon}
              resizeMode="contain"
            />
            <Text style={styles.upgradeProText}>Upgrade to Pro</Text>
          </Pressable>
        </View>
      </View>

      {/* UI-Only Purchase Options Bottom Sheet */}
      <PurchaseOptionsBottomSheet
        visible={isPurchaseModalVisible}
        onClose={() => setIsPurchaseModalVisible(false)}
      />

      {/* Shared Bottom Navigation Bar with ASK AI Active */}
      <CustomBottomTabBar currentTab="ask-ai" />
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
    paddingTop: 22,
  },
  header: {
    alignItems: 'center',
    marginTop: 4,
  },
  mainTitle: {
    fontSize: 27,
    fontWeight: '800',
    color: FigmaColors.text,
    textAlign: 'center',
    letterSpacing: -0.4,
    lineHeight: 34,
  },
  mainTitleCompact: {
    fontSize: 24,
    lineHeight: 30,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: '#585F61',
    textAlign: 'center',
    lineHeight: 16,
    maxWidth: 215,
    marginTop: 10,
  },
  centerSection: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  radarContainer: {
    width: 192,
    height: 192,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  radarHaloRing: {
    position: 'absolute',
    width: 184,
    height: 184,
    borderRadius: 92,
    backgroundColor: '#18A396',
  },
  radarOuterCircle: {
    width: 184,
    height: 184,
    borderRadius: 92,
    backgroundColor: '#18A396',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  orbitLayer: {
    position: 'absolute',
    width: 184,
    height: 184,
  },
  orbitDotTopRight: {
    position: 'absolute',
    top: 32,
    right: 32,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  orbitDotBottomLeft: {
    position: 'absolute',
    bottom: 36,
    left: 36,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  radarInnerCircle: {
    width: 114,
    height: 114,
    borderRadius: 57,
    backgroundColor: '#43AEA5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brainGlyph: {
    width: 48,
    height: 48,
  },
  statusTextWrapper: {
    minHeight: 22,
    marginTop: 18,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#585F61',
    textAlign: 'center',
  },
  footerActions: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  upgradeProButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: 190,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#1BAA9C',
    backgroundImage: 'linear-gradient(90deg, #1BAA9C 0%, #1BAA9C 48%, #168E83 72%, #0D554E 100%)',
    ...Platform.select({
      ios: {
        shadowColor: '#0D554E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
      },
      android: {
        elevation: 4,
      },
      web: {
        boxShadow: '0px 3px 8px rgba(13, 85, 78, 0.22)',
      } as any,
    }),
  },
  crownIcon: {
    width: 20,
    height: 20,
    marginRight: 8,
  },
  upgradeProText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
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
