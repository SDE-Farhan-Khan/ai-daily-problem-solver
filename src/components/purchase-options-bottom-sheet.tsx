import ScalePressable from '@/components/scale-pressable';
import { MOTION } from '@/constants/motion';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  BackHandler,
  Easing,
  type LayoutChangeEvent,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Reanimated, {
  Easing as ReanimatedEasing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type PurchasePlanId = 'daily' | 'weekly' | 'yearly';
export type SecondaryActionVariant = 'watch-ad' | 'cancel';

const PLAN_ORDER: readonly PurchasePlanId[] = ['daily', 'weekly', 'yearly'];
const CAPSULE_PADDING = 4;

export interface PlanDetail {
  id: PurchasePlanId;
  label: string;
  price: string;
  period: string;
  badge?: string;
  packageName: string;
  packageDescription: string;
  buttonLabel: string;
}

export const PURCHASE_PLANS: Record<PurchasePlanId, PlanDetail> = {
  daily: {
    id: 'daily',
    label: 'Daily',
    price: '$0.49',
    period: '/day',
    packageName: 'Daily Package',
    packageDescription: '24-Hour Pass: All features unlocked for 1 day',
    buttonLabel: 'Subscribe Daily 0.49$',
  },
  weekly: {
    id: 'weekly',
    label: 'Weekly',
    price: '$1.99',
    period: '/week',
    packageName: 'Weekly Package',
    packageDescription: '7-Day Pass: All features unlocked for 7 days',
    buttonLabel: 'Subscribe Weekly 1.99$',
  },
  yearly: {
    id: 'yearly',
    label: 'Yearly',
    price: '$29.99',
    period: '/year',
    badge: 'Save 50%',
    packageName: 'Yearly Package',
    packageDescription: 'Annual Plan: All features unlocked for 12 months',
    buttonLabel: 'Subscribe Yearly 29.99$',
  },
};

export const PRO_FEATURES = [
  {
    id: 'feat-1',
    icon: 'globe-outline' as const,
    title: 'Unlimited Step-by-Step fixes',
  },
  {
    id: 'feat-2',
    icon: 'shield-checkmark' as const,
    title: 'Ad Free Experience',
  },
  {
    id: 'feat-3',
    icon: 'document-text' as const,
    title: 'Unlimitd Save, Export PDF, Share',
  },
  {
    id: 'feat-4',
    icon: 'play-circle' as const,
    title: 'Related Problem Video Links',
  },
  {
    id: 'feat-5',
    icon: 'images-outline' as const,
    title: 'Unlimited Image Analyzation',
  },
];

export const FOOTER_PREVIEW_TEXT = 'Preview only · No payments enabled';

export interface PurchaseOptionsBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  initialPlan?: PurchasePlanId;
  secondaryAction?: SecondaryActionVariant;
  onPlanSelected?: (plan: PurchasePlanId) => void;
  onViewAllPlans?: (plan: PurchasePlanId) => void;
}

export default function PurchaseOptionsBottomSheet({
  visible,
  onClose,
  initialPlan = 'yearly',
  secondaryAction = 'watch-ad',
  onPlanSelected,
}: PurchaseOptionsBottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [selectedPlan, setSelectedPlan] = useState<PurchasePlanId>(initialPlan);
  const [modalRendered, setModalRendered] = useState(visible);
  const [segmentWidth, setSegmentWidth] = useState(0);
  const reducedMotion = useReducedMotion();
  const indicatorTranslateX = useSharedValue(0);
  const hasMeasuredCapsuleRef = useRef(false);
  const lastSegmentWidthRef = useRef(0);

  // Responsive metrics derived directly from the 474x952 Figma export proportions
  const availableHeight = Math.max(windowHeight - insets.top, 320);
  const sheetMaxHeight = Math.round(availableHeight * 0.88);
  const isCompactWidth = windowWidth <= 340;
  const horizontalPadding = isCompactWidth ? 18 : 26;

  // Animation values & safe closure refs (React Compiler compatible)
  const [translateY] = useState(() => new Animated.Value(windowHeight));
  const [backdropOpacity] = useState(() => new Animated.Value(0));
  const sheetAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const isClosingRef = useRef(false);
  const isMountedRef = useRef(true);
  const windowHeightRef = useRef(windowHeight);
  const sheetMaxHeightRef = useRef(sheetMaxHeight);
  const reducedMotionRef = useRef(Boolean(reducedMotion));

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      sheetAnimRef.current?.stop();
      sheetAnimRef.current = null;
    };
  }, []);

  useEffect(() => {
    windowHeightRef.current = windowHeight;
    sheetMaxHeightRef.current = sheetMaxHeight;
  }, [windowHeight, sheetMaxHeight]);

  useEffect(() => {
    reducedMotionRef.current = Boolean(reducedMotion);
  }, [reducedMotion]);

  const activePlan = PURCHASE_PLANS[selectedPlan];

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    sheetAnimRef.current?.stop();
    sheetAnimRef.current = null;

    if (reducedMotionRef.current) {
      translateY.setValue(windowHeightRef.current);
      backdropOpacity.setValue(0);
      isClosingRef.current = false;
      setModalRendered(false);
      onClose();
      return;
    }

    const anim = Animated.parallel([
      Animated.timing(translateY, {
        toValue: windowHeightRef.current,
        duration: MOTION.sheetClose,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: Math.max(160, MOTION.sheetClose - 20),
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    sheetAnimRef.current = anim;
    anim.start(({ finished }) => {
      if (!isMountedRef.current || !finished) return;
      sheetAnimRef.current = null;
      isClosingRef.current = false;
      setModalRendered(false);
      onClose();
    });
  }, [backdropOpacity, onClose, translateY]);

  // PanResponder for swipe-down to dismiss with synchronized backdrop fade & non-bouncy snap-back
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gestureState) => {
          return gestureState.dy > 5;
        },
        onPanResponderMove: (_, gestureState) => {
          if (gestureState.dy > 0) {
            sheetAnimRef.current?.stop();
            sheetAnimRef.current = null;
            translateY.setValue(gestureState.dy);
            const dragRange = Math.max(sheetMaxHeightRef.current, 280);
            const dragProgress = Math.min(gestureState.dy / dragRange, 1);
            backdropOpacity.setValue(0.61 * (1 - dragProgress * 0.75));
          }
        },
        onPanResponderRelease: (_, gestureState) => {
          if (gestureState.dy > 80 || gestureState.vy > 0.6) {
            handleClose();
          } else {
            sheetAnimRef.current?.stop();
            const snapBack = Animated.parallel([
              Animated.timing(translateY, {
                toValue: 0,
                duration: reducedMotionRef.current ? 0 : MOTION.sheetSnapBack,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }),
              Animated.timing(backdropOpacity, {
                toValue: 0.61,
                duration: reducedMotionRef.current ? 0 : MOTION.sheetSnapBack,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }),
            ]);
            sheetAnimRef.current = snapBack;
            snapBack.start();
          }
        },
      }),
    [backdropOpacity, handleClose, translateY]
  );

  // Mount Modal cleanly on open (no render-phase setState) and play smooth entrance/exit
  useEffect(() => {
    if (visible) {
      isClosingRef.current = false;
      if (!modalRendered) {
        setModalRendered(true);
        return;
      }

      sheetAnimRef.current?.stop();
      sheetAnimRef.current = null;

      if (reducedMotionRef.current) {
        translateY.setValue(0);
        backdropOpacity.setValue(0.61);
        return;
      }

      translateY.setValue(windowHeightRef.current);
      backdropOpacity.setValue(0);

      const anim = Animated.parallel([
        Animated.timing(translateY, {
          toValue: 0,
          duration: MOTION.sheetOpen,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 0.61,
          duration: MOTION.sheetOpen - 20,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
      sheetAnimRef.current = anim;
      anim.start();
    } else if (modalRendered && !isClosingRef.current) {
      handleClose();
    }
  }, [visible, modalRendered, handleClose, translateY, backdropOpacity]);

  // Android hardware Back button listener
  useEffect(() => {
    if (!visible || !modalRendered) return;
    const backSubscription = BackHandler.addEventListener('hardwareBackPress', () => {
      handleClose();
      return true;
    });
    return () => backSubscription.remove();
  }, [visible, modalRendered, handleClose]);

  // Reset capsule measurement flag when the modal unmounts so reopening snaps cleanly to active plan
  useEffect(() => {
    if (!modalRendered) {
      hasMeasuredCapsuleRef.current = false;
      lastSegmentWidthRef.current = 0;
      setSegmentWidth(0);
    }
  }, [modalRendered]);

  const handleCapsuleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const containerWidth = event.nativeEvent.layout.width;
      const computedSegmentWidth = Math.max(
        (containerWidth - CAPSULE_PADDING * 2) / PLAN_ORDER.length,
        0
      );
      if (computedSegmentWidth <= 0) return;
      if (Math.abs(computedSegmentWidth - lastSegmentWidthRef.current) < 0.5) {
        return;
      }

      lastSegmentWidthRef.current = computedSegmentWidth;
      setSegmentWidth(computedSegmentWidth);
      const targetX = PLAN_ORDER.indexOf(selectedPlan) * computedSegmentWidth;
      hasMeasuredCapsuleRef.current = true;
      indicatorTranslateX.value = targetX;
    },
    [indicatorTranslateX, selectedPlan]
  );

  // Smoothly glide the active highlight whenever the selected plan changes
  useEffect(() => {
    if (segmentWidth <= 0) return;
    const targetX = PLAN_ORDER.indexOf(selectedPlan) * segmentWidth;
    if (reducedMotion || !hasMeasuredCapsuleRef.current) {
      hasMeasuredCapsuleRef.current = true;
      indicatorTranslateX.value = targetX;
      return;
    }
    indicatorTranslateX.value = withTiming(targetX, {
      duration: 210,
      easing: ReanimatedEasing.out(ReanimatedEasing.cubic),
    });
  }, [selectedPlan, segmentWidth, reducedMotion, indicatorTranslateX]);

  const slidingIndicatorAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorTranslateX.value }],
  }));

  const handleSelectPlan = (plan: PurchasePlanId) => {
    setSelectedPlan(plan);
    if (onPlanSelected) {
      onPlanSelected(plan);
    }
  };

  const handlePressSubscribe = () => {
    // UI-only preview: zero billing, payments, or entitlements
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert('Subscriptions are coming soon.');
      return;
    }
    Alert.alert('Subscriptions', 'Subscriptions are coming soon.', [{ text: 'OK' }]);
  };

  const handlePressWatchAd = () => {
    // UI-only preview: zero ad SDKs or ad requests
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert('Rewarded ads are coming soon.');
      return;
    }
    Alert.alert('Rewarded Ads', 'Rewarded ads are coming soon.', [{ text: 'OK' }]);
  };

  if (!modalRendered) {
    return null;
  }

  return (
    <Modal
      transparent
      visible={modalRendered}
      animationType="none"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <View style={styles.modalRoot}>
        {/* Dark Semi-Transparent Backdrop (alpha 0.61 matching #585A5A over #E4EDED) */}
        <Animated.View
          style={[styles.backdrop, { opacity: backdropOpacity }]}
          accessible={false}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel="Close purchase options"
          />
        </Animated.View>

        {/* Pixel-Accurate Figma Bottom Sheet Panel */}
        <Animated.View
          style={[
            styles.sheetPanel,
            {
              maxHeight: sheetMaxHeight,
              transform: [{ translateY }],
              paddingBottom: Math.max(insets.bottom, 22),
            },
          ]}
        >
          {/* Exact Header: Left Teal "Purchase Options" + Right Black "X" */}
          <View style={[styles.headerRow, { paddingHorizontal: horizontalPadding }]}>
            <View {...panResponder.panHandlers} style={styles.headerDragArea}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                Purchase Options
              </Text>
            </View>
            <ScalePressable
              scaleTo={0.9}
              onPress={handleClose}
              style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={10}
            >
              <Ionicons name="close" size={22} color="#111111" />
            </ScalePressable>
          </View>

          {/* Content-Driven Body (Scrolls only on very short viewports) */}
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingHorizontal: horizontalPadding },
            ]}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* Three-Segment Plan Selector inside #E4EDED Capsule */}
            <View style={styles.capsuleContainer} onLayout={handleCapsuleLayout}>
              {/* Smooth Sliding Teal Active Highlight Behind Plan Labels */}
              {segmentWidth > 0 && (
                <Reanimated.View
                  pointerEvents="none"
                  style={[
                    styles.slidingPlanIndicator,
                    { width: segmentWidth },
                    slidingIndicatorAnimatedStyle,
                  ]}
                />
              )}

              {PLAN_ORDER.map((planId) => {
                const plan = PURCHASE_PLANS[planId];
                const isSelected = selectedPlan === planId;
                const showYearlyCutout = planId === 'yearly' && isSelected;

                return (
                  <Pressable
                    key={planId}
                    onPress={() => handleSelectPlan(planId)}
                    style={[
                      styles.planTab,
                      segmentWidth === 0 && isSelected && styles.planTabActive,
                    ]}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${plan.label} ${plan.price}`}
                  >
                    {/* Exact Figma Curved White Corner Cutout Badge ("Save 50%") on active Yearly */}
                    {showYearlyCutout && (
                      <View style={styles.saveCornerBadge}>
                        <Text style={styles.saveCornerBadgeText}>Save{'\n'}50%</Text>
                      </View>
                    )}

                    <Text
                      style={[
                        styles.planTabLabel,
                        isCompactWidth && styles.planTabLabelCompact,
                        isSelected && styles.planTabLabelActive,
                      ]}
                      numberOfLines={1}
                    >
                      {plan.label}
                    </Text>
                    <Text
                      style={[
                        styles.planTabPrice,
                        isCompactWidth && styles.planTabPriceCompact,
                        isSelected && styles.planTabPriceActive,
                      ]}
                      numberOfLines={1}
                    >
                      {plan.price}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Exact Package Heading & Description */}
            <View style={styles.packageSection}>
              <Text style={styles.packageHeading} numberOfLines={1}>
                {activePlan.packageName}
              </Text>
              <Text style={styles.packageDescription}>
                {activePlan.packageDescription}
              </Text>
            </View>

            {/* Exact Five Feature Rows Directly on White */}
            <View style={styles.featuresList}>
              {PRO_FEATURES.map((item, idx) => (
                <View
                  key={item.id}
                  style={[
                    styles.featureRow,
                    idx === PRO_FEATURES.length - 1 && styles.featureRowLast,
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={17}
                    color="#00B1A0"
                    style={styles.featureIcon}
                  />
                  <Text
                    style={[
                      styles.featureText,
                      isCompactWidth && styles.featureTextCompact,
                    ]}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                </View>
              ))}
            </View>

            {/* Exact Action Area: Two Stacked Teal Rounded Buttons (5px gap) */}
            <View style={styles.actionsContainer}>
              {/* Primary Subscribe Button */}
              <ScalePressable
                scaleTo={0.97}
                onPress={handlePressSubscribe}
                style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={activePlan.buttonLabel}
              >
                <Text
                  style={[
                    styles.actionButtonText,
                    isCompactWidth && styles.actionButtonTextCompact,
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {activePlan.buttonLabel}
                </Text>
              </ScalePressable>

              {/* Secondary Button: Watch Ad (Variants 1-3) OR Cancel (Variant 4) */}
              {secondaryAction === 'cancel' ? (
                <ScalePressable
                  scaleTo={0.97}
                  onPress={handleClose}
                  style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Cancel"
                >
                  <Text
                    style={[
                      styles.actionButtonText,
                      isCompactWidth && styles.actionButtonTextCompact,
                    ]}
                    numberOfLines={1}
                  >
                    Cancel
                  </Text>
                </ScalePressable>
              ) : (
                <ScalePressable
                  scaleTo={0.97}
                  onPress={handlePressWatchAd}
                  style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Watch Ad to Generate AI Solution"
                >
                  <Text
                    style={[
                      styles.actionButtonText,
                      styles.watchAdButtonText,
                      isCompactWidth && styles.watchAdButtonTextCompact,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    Watch Ad to Generate AI Solution
                  </Text>
                  <View style={styles.adBadge}>
                    <Text style={styles.adBadgeText}>Ad</Text>
                  </View>
                </ScalePressable>
              )}
            </View>

            {/* Exact Figma Footer: Auto Renewal (left) & Cancel Any Time (right) */}
            <View style={styles.footerRow}>
              <Text style={styles.footerLabel} numberOfLines={1}>
                Auto Renewal
              </Text>
              <Text style={styles.footerLabel} numberOfLines={1}>
                Cancel Any Time
              </Text>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
  },
  sheetPanel: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingTop: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.14,
        shadowRadius: 14,
      },
      android: {
        elevation: 16,
      },
    }),
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 22,
  },
  headerDragArea: {
    flex: 1,
    marginRight: 10,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#00B1A0',
    letterSpacing: -0.2,
  },
  closeButton: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollArea: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingBottom: 2,
  },
  capsuleContainer: {
    flexDirection: 'row',
    backgroundColor: '#E4EDED',
    borderRadius: 14,
    padding: CAPSULE_PADDING,
    height: 56,
    alignItems: 'stretch',
    marginBottom: 22,
    position: 'relative',
  },
  slidingPlanIndicator: {
    position: 'absolute',
    top: CAPSULE_PADDING,
    bottom: CAPSULE_PADDING,
    left: CAPSULE_PADDING,
    borderRadius: 12,
    backgroundColor: '#00B1A0',
    zIndex: 1,
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.18,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
      web: {
        boxShadow: '0px 3px 6px rgba(0, 0, 0, 0.18)',
      },
    }),
  },
  planTab: {
    flex: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    position: 'relative',
    overflow: 'hidden',
    zIndex: 2,
    ...Platform.select({
      android: {
        elevation: 5,
        shadowColor: 'transparent',
      },
    }),
  },
  planTabActive: {
    backgroundColor: '#00B1A0',
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.18,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
      web: {
        boxShadow: '0px 3px 6px rgba(0, 0, 0, 0.18)',
      },
    }),
  },
  saveCornerBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 16,
    paddingTop: 2,
    paddingBottom: 4,
    paddingLeft: 7,
    paddingRight: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveCornerBadgeText: {
    fontSize: 6.5,
    lineHeight: 7.5,
    fontWeight: '800',
    color: '#3A4040',
    textAlign: 'center',
  },
  planTabLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#8E9797',
    lineHeight: 16,
  },
  planTabLabelCompact: {
    fontSize: 11.5,
  },
  planTabLabelActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  planTabPrice: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#8E9797',
    lineHeight: 16,
  },
  planTabPriceCompact: {
    fontSize: 11.5,
  },
  planTabPriceActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  packageSection: {
    marginBottom: 18,
  },
  packageHeading: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 9,
  },
  packageDescription: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#919797',
    lineHeight: 17,
  },
  featuresList: {
    marginBottom: 22,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 13,
  },
  featureRowLast: {
    marginBottom: 0,
  },
  featureIcon: {
    width: 19,
    marginRight: 9,
    textAlign: 'center',
  },
  featureText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#111111',
    flex: 1,
  },
  featureTextCompact: {
    fontSize: 11.5,
  },
  actionsContainer: {
    gap: 5,
    marginBottom: 18,
  },
  actionButton: {
    height: 45,
    borderRadius: 13,
    backgroundColor: '#11B09E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    position: 'relative',
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  actionButtonTextCompact: {
    fontSize: 13.5,
  },
  watchAdButtonText: {
    fontSize: 14.5,
    paddingHorizontal: 22,
  },
  watchAdButtonTextCompact: {
    fontSize: 12.5,
    paddingHorizontal: 24,
  },
  adBadge: {
    position: 'absolute',
    top: 2,
    right: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adBadgeText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#111111',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  footerLabel: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#8E9797',
  },
  pressed: {
    opacity: 0.85,
  },
});
