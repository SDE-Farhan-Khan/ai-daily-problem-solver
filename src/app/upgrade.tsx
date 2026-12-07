import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Platform,
  Alert,
  useWindowDimensions,
} from 'react-native';
import Reanimated, {
  cancelAnimation,
  Easing as ReanimatedEasing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors, Shadows } from '@/constants/theme';
import { MOTION, useSharedReducedMotion } from '@/constants/motion';
import AccordionCollapse from '@/components/accordion-collapse';
import ScalePressable from '@/components/scale-pressable';
import {
  PURCHASE_PLANS,
  PurchasePlanId,
  FOOTER_PREVIEW_TEXT,
  type PlanDetail,
} from '@/components/purchase-options-bottom-sheet';

const EASE_OUT_CUBIC = ReanimatedEasing.out(ReanimatedEasing.cubic);

interface AnimatedPlanCardProps {
  plan: PlanDetail;
  isSelected: boolean;
  isCompactWidth: boolean;
  reduceMotion: boolean;
  onPress: () => void;
}

function AnimatedPlanCard({
  plan,
  isSelected,
  isCompactWidth,
  reduceMotion,
  onPress,
}: AnimatedPlanCardProps) {
  const selectProgress = useSharedValue(isSelected ? 1 : 0);

  useEffect(() => {
    const target = isSelected ? 1 : 0;
    if (reduceMotion) {
      cancelAnimation(selectProgress);
      selectProgress.value = target;
      return;
    }
    selectProgress.value = withTiming(target, {
      duration: 200,
      easing: EASE_OUT_CUBIC,
    });
  }, [isSelected, reduceMotion, selectProgress]);

  useEffect(() => {
    return () => {
      cancelAnimation(selectProgress);
    };
  }, [selectProgress]);

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      selectProgress.value,
      [0, 1],
      ['#FFFFFF', '#00B1A0']
    ),
    transform: [{ scale: interpolate(selectProgress.value, [0, 1], [1, 1.02]) }],
  }));

  return (
    <ScalePressable
      containerStyle={styles.planCardSlot}
      scaleTo={0.97}
      pressInDuration={90}
      pressOutDuration={150}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: isSelected, checked: isSelected }}
      accessibilityLabel={`${plan.label} plan ${plan.price}`}
    >
      <Reanimated.View
        style={[
          styles.planCard,
          isCompactWidth && styles.planCardCompact,
          isSelected && styles.planCardSelectedShadow,
          cardAnimatedStyle,
        ]}
      >
        {plan.badge && (
          <View
            style={[
              styles.saveBadge,
              !isSelected && styles.saveBadgeUnselected,
            ]}
          >
            <Text style={styles.saveBadgeText} numberOfLines={1}>
              {plan.badge}
            </Text>
          </View>
        )}

        <Text
          style={[
            styles.planLabel,
            isCompactWidth && styles.planLabelCompact,
            isSelected && styles.planLabelSelected,
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {plan.label}
        </Text>
        <Text
          style={[
            styles.planPrice,
            isCompactWidth && styles.planPriceCompact,
            isSelected && styles.planPriceSelected,
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {plan.price}
        </Text>
      </Reanimated.View>
    </ScalePressable>
  );
}

function AnimatedFaqChevron({
  expanded,
  reduceMotion,
}: {
  expanded: boolean;
  reduceMotion: boolean;
}) {
  const rotation = useSharedValue(expanded ? 1 : 0);

  useEffect(() => {
    const target = expanded ? 1 : 0;
    if (reduceMotion) {
      cancelAnimation(rotation);
      rotation.value = target;
      return;
    }
    rotation.value = withTiming(target, {
      duration: MOTION.accordion,
      easing: EASE_OUT_CUBIC,
    });
  }, [expanded, reduceMotion, rotation]);

  useEffect(() => {
    return () => {
      cancelAnimation(rotation);
    };
  }, [rotation]);

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(rotation.value, [0, 1], [0, 180])}deg` }],
  }));

  return (
    <Reanimated.View style={[styles.faqChevron, chevronStyle]}>
      <Ionicons name="chevron-down" size={18} color={FigmaColors.primary} />
    </Reanimated.View>
  );
}

export const UNLOCK_PRO_FEATURES = [
  {
    id: 'pro-feat-1',
    icon: 'globe-outline' as const,
    title: 'Unlimited Step-by-Step Fixes',
  },
  {
    id: 'pro-feat-2',
    icon: 'shield-checkmark' as const,
    title: 'Ad Free Experience',
  },
  {
    id: 'pro-feat-3',
    icon: 'document-text' as const,
    title: 'Unlimited Save, Export PDF, Share',
  },
  {
    id: 'pro-feat-4',
    icon: 'play-circle' as const,
    title: 'Related Problem Video Links',
  },
  {
    id: 'pro-feat-5',
    icon: 'images-outline' as const,
    title: 'Unlimited Image Analyzation',
  },
];

export interface UpgradeFaqItem {
  id: string;
  question: string;
  answer: string;
}

export const UPGRADE_FAQ_ITEMS: UpgradeFaqItem[] = [
  {
    id: 'faq-1',
    question: 'How does the AI Daily Problem Solver App work?',
    answer:
      'Describe an everyday problem by typing, speaking, or attaching a photo on the Ask AI screen. The app uses Gemini AI to generate a clear, step-by-step plan—with optional live web search when you want current sources.',
  },
  {
    id: 'faq-2',
    question: 'What are the benefits of upgrading to the premium package?',
    answer:
      'This screen previews planned Pro features such as unlimited step-by-step guides, an ad-free experience, and expanded save and export options. Subscriptions are not active yet, so all currently available app features remain free to use.',
  },
  {
    id: 'faq-3',
    question: 'Can I add photos or voice and still get accurate step-by-step fixes?',
    answer:
      'Yes—both photos and voice input work on the Ask AI screen. Attach a clear photo or record a short voice note describing the issue, review or edit your prompt before submitting, and manage your saved plans anytime in History and Save List.',
  },
];

const PLAN_ORDER: PurchasePlanId[] = ['daily', 'weekly', 'yearly'];

export default function UpgradeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const params = useLocalSearchParams<{ plan?: string }>();

  const initialPlan: PurchasePlanId =
    params.plan === 'daily' || params.plan === 'weekly' || params.plan === 'yearly'
      ? params.plan
      : 'yearly';

  const [selectedPlan, setSelectedPlan] = useState<PurchasePlanId>(initialPlan);
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>('faq-3');
  const reduceMotion = useSharedReducedMotion();

  const isCompactWidth = windowWidth <= 340;
  const horizontalPadding = isCompactWidth ? 14 : 18;
  const activePlan = PURCHASE_PLANS[selectedPlan];

  const handleClose = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const handleToggleFaq = (faqId: string) => {
    setExpandedFaqId((prev) => (prev === faqId ? null : faqId));
  };

  const handlePressSubscribe = () => {
    // UI-only preview: no payment processing, billing SDKs, or entitlements
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert('Subscriptions are coming soon.');
      return;
    }
    Alert.alert('Subscriptions', 'Subscriptions are coming soon.', [{ text: 'OK' }]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: horizontalPadding,
            paddingBottom: Math.max(insets.bottom, 16) + 18,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header with Centered Teal Brain Emblem & Upper-Right Close (X) */}
        <View style={styles.headerSection}>
          <ScalePressable
            containerStyle={styles.closeButtonSlot}
            scaleTo={0.92}
            cooldownMs={350}
            onPress={handleClose}
            style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={10}
          >
            <Ionicons name="close" size={26} color={FigmaColors.text} />
          </ScalePressable>

          <View style={styles.logoCircle}>
            <Image
              source={require('@/assets/branding/logo-brain-wrench.png')}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>

          <Text style={[styles.title, isCompactWidth && styles.titleCompact]}>
            Unlock Pro Solutions
          </Text>
          <Text style={styles.subtitle}>Get Faster Fixes, Save &amp; Export</Text>
        </View>

        {/* Three Horizontally Aligned Plan Cards: Daily | Weekly | Yearly */}
        <View style={[styles.plansRow, isCompactWidth && styles.plansRowCompact]}>
          {PLAN_ORDER.map((planId) => (
            <AnimatedPlanCard
              key={planId}
              plan={PURCHASE_PLANS[planId]}
              isSelected={selectedPlan === planId}
              isCompactWidth={isCompactWidth}
              reduceMotion={reduceMotion}
              onPress={() => setSelectedPlan(planId)}
            />
          ))}
        </View>

        {/* White Rounded Premium Features Card with "Pro Features" Corner Badge */}
        <View style={styles.featuresCard}>
          {UNLOCK_PRO_FEATURES.map((item, idx) => (
            <View
              key={item.id}
              style={[
                styles.featureRow,
                idx === UNLOCK_PRO_FEATURES.length - 1 && styles.featureRowLast,
              ]}
            >
              <Ionicons
                name={item.icon}
                size={18}
                color={FigmaColors.primary}
                style={styles.featureIcon}
              />
              <Text
                style={[styles.featureText, isCompactWidth && styles.featureTextCompact]}
              >
                {item.title}
              </Text>
            </View>
          ))}

          <View style={styles.proFeaturesCornerTag}>
            <Text style={styles.proFeaturesCornerTagText}>Pro Features</Text>
          </View>
        </View>

        {/* Frequently Asked Questions Section (Single-Open Accordion) */}
        <View style={styles.faqSection}>
          <Text style={styles.faqSectionTitle}>Frequently Asked Questions</Text>

          {UPGRADE_FAQ_ITEMS.map((faq) => {
            const isExpanded = expandedFaqId === faq.id;
            return (
              <View key={faq.id} style={styles.faqCard}>
                <Pressable
                  onPress={() => handleToggleFaq(faq.id)}
                  style={styles.faqHeader}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isExpanded }}
                  accessibilityLabel={faq.question}
                >
                  <Text
                    style={[
                      styles.faqQuestionText,
                      isCompactWidth && styles.faqQuestionTextCompact,
                    ]}
                  >
                    {faq.question}
                  </Text>
                  <AnimatedFaqChevron expanded={isExpanded} reduceMotion={reduceMotion} />
                </Pressable>

                <AccordionCollapse expanded={isExpanded} duration={MOTION.accordion}>
                  <View style={styles.faqAnswerContainer}>
                    <Text style={styles.faqAnswerText}>{faq.answer}</Text>
                  </View>
                </AccordionCollapse>
              </View>
            );
          })}
        </View>

        {/* Prominent Teal Subscribe CTA Button (Preview / Coming Soon) */}
        <ScalePressable
          scaleTo={0.97}
          onPress={handlePressSubscribe}
          style={({ pressed }) => [styles.subscribeButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`${activePlan.buttonLabel}, preview only, subscriptions coming soon`}
        >
          <Text
            style={[
              styles.subscribeButtonText,
              isCompactWidth && styles.subscribeButtonTextCompact,
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {activePlan.buttonLabel}
          </Text>
        </ScalePressable>

        {/* Informational Footer Labels directly beneath CTA (matching Figma) */}
        <View style={styles.footerRow}>
          <Text style={styles.footerLabel} numberOfLines={1}>
            Auto Renewal
          </Text>
          <Text style={styles.footerLabel} numberOfLines={1}>
            Restore Purchases
          </Text>
          <Text style={styles.footerLabel} numberOfLines={1}>
            Cancel Any Time
          </Text>
        </View>

        {/* Subtle Preview-Only Disclosure */}
        <Text style={styles.previewCaption}>{FOOTER_PREVIEW_TEXT}</Text>
      </ScrollView>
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
  },
  scrollContent: {
    paddingTop: 10,
  },
  headerSection: {
    alignItems: 'center',
    position: 'relative',
    paddingTop: 6,
    marginBottom: 18,
  },
  closeButtonSlot: {
    position: 'absolute',
    top: 2,
    right: 0,
    zIndex: 2,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#0FB2A2',
    backgroundImage: 'linear-gradient(135deg, #17A7AF 0%, #08B5A2 55%, #1EC5AC 100%)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoImage: {
    width: 64,
    height: 64,
  },
  title: {
    fontSize: 23,
    fontWeight: '800',
    color: '#0FB2A2',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  titleCompact: {
    fontSize: 20,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6E7575',
    marginTop: 4,
    textAlign: 'center',
  },
  plansRow: {
    flexDirection: 'row',
    gap: 9,
    marginBottom: 18,
  },
  plansRowCompact: {
    gap: 7,
  },
  planCardSlot: {
    flex: 1,
  },
  planCard: {
    minHeight: 148,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 18,
    position: 'relative',
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  planCardCompact: {
    minHeight: 128,
    paddingHorizontal: 6,
  },
  planCardSelectedShadow: {
    ...Shadows.raisedButton,
  },
  saveBadge: {
    position: 'absolute',
    top: 12,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 11,
    borderBottomLeftRadius: 11,
    paddingHorizontal: 8,
    paddingVertical: 3,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 2,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  saveBadgeUnselected: {
    backgroundColor: '#E6F5F3',
  },
  saveBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#1B1B1B',
  },
  planLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: FigmaColors.text,
    marginBottom: 4,
  },
  planLabelCompact: {
    fontSize: 15,
  },
  planLabelSelected: {
    color: '#FFFFFF',
  },
  planPrice: {
    fontSize: 18,
    fontWeight: '800',
    color: FigmaColors.text,
  },
  planPriceCompact: {
    fontSize: 15.5,
  },
  planPriceSelected: {
    color: '#FFFFFF',
  },
  featuresCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 24,
    marginBottom: 18,
    position: 'relative',
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.07,
        shadowRadius: 10,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  featureRowLast: {
    marginBottom: 2,
  },
  featureIcon: {
    marginRight: 10,
    width: 20,
    textAlign: 'center',
  },
  featureText: {
    fontSize: 14,
    fontWeight: '700',
    color: FigmaColors.text,
    flex: 1,
  },
  featureTextCompact: {
    fontSize: 13,
  },
  proFeaturesCornerTag: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: FigmaColors.primary,
    borderTopLeftRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  proFeaturesCornerTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  faqSection: {
    marginBottom: 18,
  },
  faqSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: FigmaColors.text,
    marginBottom: 10,
  },
  faqCard: {
    borderWidth: 1,
    borderColor: '#A8B9B8',
    borderRadius: 8,
    backgroundColor: 'transparent',
    marginBottom: 8,
    overflow: 'hidden',
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 11,
  },
  faqQuestionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2B3030',
    flex: 1,
    marginRight: 8,
    lineHeight: 16,
  },
  faqQuestionTextCompact: {
    fontSize: 11.5,
  },
  faqChevron: {
    flexShrink: 0,
  },
  faqAnswerContainer: {
    paddingHorizontal: 11,
    paddingBottom: 11,
  },
  faqAnswerText: {
    fontSize: 11.5,
    lineHeight: 16.5,
    color: '#4F5757',
  },
  subscribeButton: {
    height: 48,
    borderRadius: 18,
    backgroundColor: '#0FA99A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    marginBottom: 8,
    ...Shadows.raisedButton,
  },
  subscribeButtonText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  subscribeButtonTextCompact: {
    fontSize: 15.5,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    gap: 8,
    marginBottom: 8,
  },
  footerLabel: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#737D7D',
    flexShrink: 1,
  },
  previewCaption: {
    fontSize: 10.5,
    fontWeight: '500',
    color: '#869090',
    textAlign: 'center',
    marginTop: 2,
  },
  pressed: {
    opacity: 0.84,
  },
});
