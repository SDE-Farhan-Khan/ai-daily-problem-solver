import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  Modal,
  Image,
  Share,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors, Shadows } from '@/constants/theme';
import ScalePressable from '@/components/scale-pressable';

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isCompactWidth = windowWidth <= 340;

  const [isHapticsEnabled, setIsHapticsEnabled] = useState(true);
  const [isAboutModalVisible, setIsAboutModalVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 2500);
  };

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const handleToggleHaptics = () => {
    const next = !isHapticsEnabled;
    setIsHapticsEnabled(next);
    showToast(next ? 'Haptic Feedback enabled' : 'Haptic Feedback disabled');
  };

  const handleTellAFriend = async () => {
    if (Platform.OS === 'web') {
      showToast('Tell a Friend sharing is coming soon.');
      return;
    }
    try {
      await Share.share({
        message: 'Check out AI Daily Problem Solver — instant step-by-step AI solutions for everyday tasks!',
      });
    } catch {
      showToast('Unable to open share dialog right now.');
    }
  };

  const handleOpenUpgrade = () => {
    router.push('/upgrade');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Header matching Figma "Setting" typography with accessible Back navigation */}
      <View style={[styles.header, isCompactWidth && styles.headerCompact]}>
        <ScalePressable
          scaleTo={0.92}
          cooldownMs={350}
          onPress={handleGoBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={6}
        >
          <Ionicons name="arrow-back" size={22} color={FigmaColors.text} />
        </ScalePressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          Setting
        </Text>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: isCompactWidth ? 16 : 20,
            paddingBottom: Math.max(insets.bottom, 20) + 24,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Upgrade to Pro Gradient Banner Card (Figma Reference — entire card opens Unlock Pro) */}
        <ScalePressable
          containerStyle={styles.fullWidthSlot}
          scaleTo={0.98}
          cooldownMs={400}
          onPress={handleOpenUpgrade}
          style={({ pressed }) => [
            styles.upgradeBannerCard,
            isCompactWidth && styles.upgradeBannerCardCompact,
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Upgrade to Pro, Unlock all features"
        >
          <View style={styles.upgradeBannerTextGroup}>
            <Text style={styles.upgradeBannerTitle} numberOfLines={1}>
              Upgrade to Pro
            </Text>
            <Text style={styles.upgradeBannerSubtitle} numberOfLines={1}>
              Unlock all features
            </Text>
          </View>

          <View
            style={[
              styles.upgradeButton,
              isCompactWidth && styles.upgradeButtonCompact,
            ]}
          >
            <Text style={styles.upgradeButtonText}>Upgrade</Text>
          </View>
        </ScalePressable>

        {/* Section: App Preferences */}
        <Text style={styles.sectionHeader}>App Preferences</Text>

        {/* Group 1: Haptic Feedback + Tell a Friend */}
        <View style={styles.preferenceGroupCard}>
          {/* Row 1: Haptic Feedback */}
          <ScalePressable
            containerStyle={styles.fullWidthSlot}
            scaleTo={0.98}
            onPress={handleToggleHaptics}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
            accessibilityRole="switch"
            accessibilityState={{ checked: isHapticsEnabled }}
            accessibilityLabel={`Haptic Feedback, ${isHapticsEnabled ? 'On' : 'Off'}`}
          >
            <View style={styles.prefLeft}>
              <View style={styles.prefIconCircle}>
                <Ionicons name="chatbox-ellipses-outline" size={20} color="#17A697" />
              </View>
              <Text style={styles.prefLabel} numberOfLines={1}>
                Haptic Feedback
              </Text>
            </View>
            <View style={styles.prefRight}>
              <Text
                style={[
                  styles.hapticStatusText,
                  isHapticsEnabled && styles.hapticStatusTextActive,
                ]}
              >
                {isHapticsEnabled ? 'On' : 'Off'}
              </Text>
              <Ionicons name="chevron-forward" size={18} color="#2AB5A6" />
            </View>
          </ScalePressable>

          <View style={styles.rowDivider} />

          {/* Row 2: Tell a Friend */}
          <ScalePressable
            containerStyle={styles.fullWidthSlot}
            scaleTo={0.98}
            cooldownMs={400}
            onPress={handleTellAFriend}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Tell a Friend"
          >
            <View style={styles.prefLeft}>
              <View style={styles.prefIconCircle}>
                <Ionicons name="share-social-outline" size={20} color="#17A697" />
              </View>
              <Text style={styles.prefLabel} numberOfLines={1}>
                Tell a Friend
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#2AB5A6" />
          </ScalePressable>
        </View>

        {/* Group 2: Report a Problem (Standalone White Card per Figma) */}
        <View style={styles.preferenceGroupCard}>
          <ScalePressable
            containerStyle={styles.fullWidthSlot}
            scaleTo={0.98}
            cooldownMs={400}
            onPress={() => router.push('/report-problem')}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Report a Problem"
          >
            <View style={styles.prefLeft}>
              <View style={styles.prefIconCircle}>
                <Ionicons name="warning-outline" size={20} color="#17A697" />
              </View>
              <Text style={styles.prefLabel} numberOfLines={1}>
                Report a Problem
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#2AB5A6" />
          </ScalePressable>
        </View>

        {/* Group 3: Terms of Service + Privacy Policy + About App */}
        <View style={styles.preferenceGroupCard}>
          {/* Row 4: Terms of Service */}
          <ScalePressable
            containerStyle={styles.fullWidthSlot}
            scaleTo={0.98}
            cooldownMs={400}
            onPress={() => router.push('/terms')}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Terms of Service"
          >
            <View style={styles.prefLeft}>
              <View style={styles.prefIconCircle}>
                <Ionicons name="document-text-outline" size={20} color="#17A697" />
              </View>
              <Text style={styles.prefLabel} numberOfLines={1}>
                Terms of Service
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#2AB5A6" />
          </ScalePressable>

          <View style={styles.rowDivider} />

          {/* Row 5: Privacy Policy */}
          <ScalePressable
            containerStyle={styles.fullWidthSlot}
            scaleTo={0.98}
            cooldownMs={400}
            onPress={() => router.push('/privacy')}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Privacy Policy"
          >
            <View style={styles.prefLeft}>
              <View style={styles.prefIconCircle}>
                <Ionicons name="shield-checkmark-outline" size={20} color="#17A697" />
              </View>
              <Text style={styles.prefLabel} numberOfLines={1}>
                Privacy Policy
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#2AB5A6" />
          </ScalePressable>

          <View style={styles.rowDivider} />

          {/* Row 6: About App */}
          <ScalePressable
            containerStyle={styles.fullWidthSlot}
            scaleTo={0.98}
            cooldownMs={350}
            onPress={() => setIsAboutModalVisible(true)}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="About App"
          >
            <View style={styles.prefLeft}>
              <View style={styles.prefIconCircle}>
                <Ionicons name="information-circle-outline" size={20} color="#17A697" />
              </View>
              <Text style={styles.prefLabel} numberOfLines={1}>
                About App
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#2AB5A6" />
          </ScalePressable>
        </View>
      </ScrollView>

      {/* Modal: About App Screen */}
      <Modal
        visible={isAboutModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsAboutModalVisible(false)}
      >
        <SafeAreaView style={styles.aboutModalSafeArea}>
          <View style={styles.aboutModalHeader}>
            <ScalePressable
              scaleTo={0.92}
              onPress={() => setIsAboutModalVisible(false)}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <Ionicons name="arrow-back" size={22} color={FigmaColors.text} />
            </ScalePressable>
            <Text style={styles.aboutModalHeaderTitle}>About App</Text>
            <View style={{ width: 38 }} />
          </View>

          <ScrollView contentContainerStyle={styles.aboutModalContent} showsVerticalScrollIndicator={false}>
            <View style={styles.aboutEmblemContainer}>
              <Image
                source={require('@/assets/branding/logo-brain-wrench.png')}
                style={styles.aboutEmblem}
                resizeMode="contain"
              />
            </View>

            <Text style={styles.aboutAppTitle}>AI Daily Problem Solver</Text>
            <Text style={styles.aboutVersionBadge}>Version 1.0.0</Text>

            <View style={styles.aboutParagraphCard}>
              <Text style={styles.aboutParagraph}>
                Meet AI Daily Problem Solver — your pocket helper for everyday tasks at home and work. Just tell it what&apos;s wrong (or speak it), add a photo if you like, and get a clear, step-by-step plan in seconds.
              </Text>
              <Text style={styles.aboutParagraph}>
                It quickly understands your situation, spots the most likely cause, and turns that into simple actions you can follow without guessing. No jargon, no fluff — just the next best step.
              </Text>
              <Text style={styles.aboutParagraph}>
                You&apos;ll see exactly what you need before you start — tools, materials, time, difficulty, and rough cost. That means fewer store runs and fewer surprises.
              </Text>
              <Text style={styles.aboutParagraph}>
                Your privacy matters. Prompts are handled securely, and we never sell your personal data.
              </Text>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Toast Notification */}
      {toastMessage && (
        <View style={[styles.toastContainer, { bottom: Math.max(insets.bottom, 20) + 20 }]}>
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: FigmaColors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
  },
  headerCompact: {
    paddingHorizontal: 16,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  headerTitle: {
    flex: 1,
    fontSize: 26,
    fontWeight: '800',
    color: FigmaColors.text,
    letterSpacing: -0.4,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 8,
  },
  upgradeBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#00A896',
    backgroundImage: 'linear-gradient(90deg, #00B1A0 0%, #098F82 48%, #043C37 100%)',
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 18,
    marginBottom: 22,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#043C37',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.18,
        shadowRadius: 12,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  upgradeBannerCardCompact: {
    paddingVertical: 15,
    paddingHorizontal: 14,
  },
  upgradeBannerTextGroup: {
    flex: 1,
    marginRight: 12,
    minWidth: 0,
  },
  upgradeBannerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  upgradeBannerSubtitle: {
    fontSize: 12.5,
    fontWeight: '400',
    color: 'rgba(255, 255, 255, 0.86)',
    marginTop: 2,
  },
  upgradeButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 10,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  upgradeButtonCompact: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  upgradeButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#4BBAB0',
  },
  sectionHeader: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#2D3333',
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  preferenceGroupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 4,
    paddingHorizontal: 16,
    marginBottom: 14,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
  },
  prefLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
    minWidth: 0,
  },
  prefRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  prefIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#D6F1EC',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  prefLabel: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#5B6262',
    flexShrink: 1,
  },
  hapticStatusText: {
    fontSize: 12,
    fontWeight: '600',
    color: FigmaColors.textMuted,
  },
  hapticStatusTextActive: {
    color: FigmaColors.primary,
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#EDF2F2',
  },
  aboutModalSafeArea: {
    flex: 1,
    backgroundColor: FigmaColors.background,
  },
  aboutModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  aboutModalHeaderTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: FigmaColors.text,
  },
  aboutModalContent: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 40,
    alignItems: 'center',
  },
  aboutEmblemContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: FigmaColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
    ...Shadows.card,
  },
  aboutEmblem: {
    width: 78,
    height: 78,
  },
  aboutAppTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: FigmaColors.text,
  },
  aboutVersionBadge: {
    fontSize: 12,
    color: FigmaColors.textSecondary,
    backgroundColor: '#E2EBEA',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginTop: 6,
    marginBottom: 24,
    fontWeight: '600',
  },
  aboutParagraphCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    gap: 14,
    ...Shadows.card,
  },
  aboutParagraph: {
    fontSize: 14,
    lineHeight: 22,
    color: FigmaColors.textSecondary,
  },
  toastContainer: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: '#1E293B',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 24,
    ...Shadows.card,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  fullWidthSlot: {
    width: '100%',
  },
  pressed: {
    opacity: 0.82,
  },
});
