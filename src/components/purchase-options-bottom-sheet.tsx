import { FigmaColors, Shadows } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  BackHandler,
  Easing,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type PurchasePlanId = 'daily' | 'weekly' | 'yearly';

export interface PlanDetail {
  id: PurchasePlanId;
  label: string;
  price: string;
  period: string;
  badge?: string;
  buttonLabel: string;
}

export const PURCHASE_PLANS: Record<PurchasePlanId, PlanDetail> = {
  daily: {
    id: 'daily',
    label: 'Daily',
    price: '$0.49',
    period: '/day',
    buttonLabel: 'Subscribe Daily $0.49',
  },
  weekly: {
    id: 'weekly',
    label: 'Weekly',
    price: '$1.99',
    period: '/week',
    buttonLabel: 'Subscribe Weekly $1.99',
  },
  yearly: {
    id: 'yearly',
    label: 'Yearly',
    price: '$29.99',
    period: '/year',
    badge: 'Save 50%',
    buttonLabel: 'Subscribe Yearly $29.99',
  },
};

export const PRO_FEATURES = [
  {
    id: 'feat-1',
    icon: 'sparkles-outline' as const,
    title: 'Unlimited AI Solutions',
  },
  {
    id: 'feat-2',
    icon: 'images-outline' as const,
    title: 'Image Analysis & Video Guides',
  },
  {
    id: 'feat-3',
    icon: 'bookmark-outline' as const,
    title: 'Save, Export & Share Solutions',
  },
];

export const SHEET_MIN_HEIGHT_RATIO = 0.70;
export const SHEET_MAX_HEIGHT_RATIO = 0.75;
export const FOOTER_PREVIEW_TEXT = 'Preview only · No payments enabled';

export interface PurchaseOptionsBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  initialPlan?: PurchasePlanId;
  onPlanSelected?: (plan: PurchasePlanId) => void;
}

export default function PurchaseOptionsBottomSheet({
  visible,
  onClose,
  initialPlan = 'yearly',
  onPlanSelected,
}: PurchaseOptionsBottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [selectedPlan, setSelectedPlan] = useState<PurchasePlanId>(initialPlan);
  const [modalRendered, setModalRendered] = useState(visible);

  if (visible && !modalRendered) {
    setModalRendered(true);
  }

  // Responsive metrics derived from live viewport & safe areas (70–75% height)
  const availableHeight = Math.max(windowHeight - insets.top, 320);
  const sheetMinHeight = Math.round(availableHeight * SHEET_MIN_HEIGHT_RATIO);
  const sheetMaxHeight = Math.round(availableHeight * SHEET_MAX_HEIGHT_RATIO);
  const isCompactWidth = windowWidth <= 340;
  const horizontalPadding = isCompactWidth ? 16 : 20;

  // Animation values & safe closure refs (React Compiler compatible)
  const [translateY] = useState(() => new Animated.Value(windowHeight));
  const [backdropOpacity] = useState(() => new Animated.Value(0));
  const isClosingRef = useRef(false);
  const windowHeightRef = useRef(windowHeight);

  useEffect(() => {
    windowHeightRef.current = windowHeight;
  }, [windowHeight]);

  const activePlan = PURCHASE_PLANS[selectedPlan];

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    Animated.parallel([
      Animated.timing(translateY, {
        toValue: windowHeightRef.current,
        duration: 210,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 190,
        useNativeDriver: true,
      }),
    ]).start(() => {
      isClosingRef.current = false;
      setModalRendered(false);
      onClose();
    });
  }, [backdropOpacity, onClose, translateY]);

  // PanResponder for swipe-down to dismiss
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gestureState) => {
          return gestureState.dy > 5;
        },
        onPanResponderMove: (_, gestureState) => {
          if (gestureState.dy > 0) {
            translateY.setValue(gestureState.dy);
          }
        },
        onPanResponderRelease: (_, gestureState) => {
          if (gestureState.dy > 80 || gestureState.vy > 0.6) {
            handleClose();
          } else {
            Animated.spring(translateY, {
              toValue: 0,
              useNativeDriver: true,
              bounciness: 4,
            }).start();
          }
        },
      }),
    [handleClose, translateY]
  );

  useEffect(() => {
    if (visible) {
      isClosingRef.current = false;
      translateY.setValue(windowHeightRef.current);
      backdropOpacity.setValue(0);

      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 0,
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 0.48,
          duration: 240,
          useNativeDriver: true,
        }),
      ]).start();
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

  const handleSelectPlan = (plan: PurchasePlanId) => {
    setSelectedPlan(plan);
    if (onPlanSelected) {
      onPlanSelected(plan);
    }
  };

  const handlePressSubscribe = () => {
    // Demonstration-only action: no payments, billing, or entitlements
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert('Subscriptions are coming soon.');
      return;
    }
    Alert.alert('Subscriptions', 'Subscriptions are coming soon.', [{ text: 'OK' }]);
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
        {/* Dimmed Background Overlay */}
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

        {/* Balanced Responsive Bottom Sheet Panel (70–75% height) */}
        <Animated.View
          style={[
            styles.sheetPanel,
            {
              minHeight: sheetMinHeight,
              maxHeight: sheetMaxHeight,
              transform: [{ translateY }],
              paddingBottom: Math.max(insets.bottom, 14) + 6,
            },
          ]}
        >
          {/* Drag Handle & Top Gesture Receiver */}
          <View {...panResponder.panHandlers} style={styles.dragHandleTouchArea}>
            <View style={styles.dragHandle} />
          </View>

          {/* Header Row: "Purchase Options" + Close Button */}
          <View style={[styles.headerRow, { paddingHorizontal: horizontalPadding }]}>
            <View {...panResponder.panHandlers} style={styles.headerTitleDragArea}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                Purchase Options
              </Text>
            </View>
            <Pressable
              onPress={handleClose}
              style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={8}
            >
              <Ionicons name="close" size={20} color={FigmaColors.text} />
            </Pressable>
          </View>

          {/* Scrollable Content (fits naturally on typical phones, scrolls safely on short screens) */}
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingHorizontal: horizontalPadding },
            ]}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* Compact Plan Selector: Daily | Weekly | Yearly */}
            <View style={styles.capsuleContainer}>
              {(['daily', 'weekly', 'yearly'] as PurchasePlanId[]).map((planId) => {
                const plan = PURCHASE_PLANS[planId];
                const isSelected = selectedPlan === planId;

                return (
                  <Pressable
                    key={planId}
                    onPress={() => handleSelectPlan(planId)}
                    style={[styles.planTab, isSelected && styles.planTabActive]}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${plan.label} plan: ${plan.price}`}
                  >
                    {plan.badge && (
                      <View
                        style={[
                          styles.badgeContainer,
                          isSelected && styles.badgeContainerActive,
                        ]}
                      >
                        <Text
                          style={[styles.badgeText, isSelected && styles.badgeTextActive]}
                          numberOfLines={1}
                        >
                          {plan.badge}
                        </Text>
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

            {/* Three Concise Premium Feature Rows */}
            <View style={styles.featuresCard}>
              {PRO_FEATURES.map((item, index) => (
                <View
                  key={item.id}
                  style={[
                    styles.featureRow,
                    index === PRO_FEATURES.length - 1 && styles.featureRowLast,
                  ]}
                >
                  <View style={styles.featureIconCircle}>
                    <Ionicons name={item.icon} size={15} color={FigmaColors.primary} />
                  </View>
                  <Text
                    style={[
                      styles.featureTitle,
                      isCompactWidth && styles.featureTitleCompact,
                    ]}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                </View>
              ))}
            </View>

            {/* Compact Primary Subscribe Button (Coming Soon) */}
            <Pressable
              onPress={handlePressSubscribe}
              style={({ pressed }) => [
                styles.primaryActionButton,
                isCompactWidth && styles.primaryActionButtonCompact,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${activePlan.buttonLabel}, Coming Soon`}
            >
              <Text
                style={[
                  styles.primaryActionButtonText,
                  isCompactWidth && styles.primaryActionButtonTextCompact,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {activePlan.buttonLabel}
              </Text>
              <View style={styles.comingSoonPill}>
                <Text style={styles.comingSoonPillText} numberOfLines={1}>
                  Coming Soon
                </Text>
              </View>
            </Pressable>

            {/* Compact Preview Footer */}
            <View style={styles.footerRow}>
              <Text style={styles.footerText} numberOfLines={1}>
                {FOOTER_PREVIEW_TEXT}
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
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 4,
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: -6 },
        shadowOpacity: 0.14,
        shadowRadius: 14,
      },
      android: {
        elevation: 14,
      },
    }),
  },
  dragHandleTouchArea: {
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
  },
  headerTitleDragArea: {
    flex: 1,
    marginRight: 10,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: FigmaColors.primary,
    letterSpacing: -0.3,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollArea: {
    flexGrow: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  capsuleContainer: {
    flexDirection: 'row',
    backgroundColor: '#E8EFF0',
    borderRadius: 15,
    padding: 4,
    marginTop: 8,
    marginBottom: 14,
  },
  planTab: {
    flex: 1,
    paddingTop: 11,
    paddingBottom: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    position: 'relative',
  },
  planTabActive: {
    backgroundColor: FigmaColors.primary,
    ...Shadows.raisedButton,
    shadowOpacity: 0.16,
    shadowRadius: 5,
    elevation: 2,
  },
  badgeContainer: {
    position: 'absolute',
    top: -8,
    right: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#D7E6E4',
  },
  badgeContainerActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  badgeText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: FigmaColors.primary,
  },
  badgeTextActive: {
    color: FigmaColors.primary,
  },
  planTabLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: FigmaColors.text,
    marginBottom: 1,
  },
  planTabLabelCompact: {
    fontSize: 11.5,
  },
  planTabLabelActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  planTabPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  planTabPriceCompact: {
    fontSize: 12,
  },
  planTabPriceActive: {
    color: '#FFFFFF',
  },
  featuresCard: {
    backgroundColor: '#F8FAFA',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E6EFEF',
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  featureRowLast: {
    marginBottom: 0,
  },
  featureIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E6F4F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: FigmaColors.text,
    flex: 1,
  },
  featureTitleCompact: {
    fontSize: 13,
  },
  primaryActionButton: {
    minHeight: 50,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 15,
    backgroundColor: FigmaColors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
    opacity: 0.94,
    ...Shadows.raisedButton,
  },
  primaryActionButtonCompact: {
    paddingHorizontal: 10,
    gap: 6,
  },
  primaryActionButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    flexShrink: 1,
  },
  primaryActionButtonTextCompact: {
    fontSize: 13,
  },
  comingSoonPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    flexShrink: 0,
  },
  comingSoonPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFFFFF',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  footerRow: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  footerText: {
    fontSize: 11.5,
    color: FigmaColors.textMuted,
    fontWeight: '500',
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
});
