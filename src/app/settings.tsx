import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Switch,
  Platform,
  Modal,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors, BottomTabInset, Shadows } from '@/constants/theme';
import PurchaseOptionsBottomSheet from '@/components/purchase-options-bottom-sheet';

export default function SettingsScreen() {
  const router = useRouter();
  const [isHapticsEnabled, setIsHapticsEnabled] = useState(true);
  const [isAboutModalVisible, setIsAboutModalVisible] = useState(false);
  const [isPurchaseModalVisible, setIsPurchaseModalVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const handleShareApp = () => {
    showToast('Share link copied to clipboard');
  };

  const handleReportProblem = () => {
    showToast('Feedback submitted to support');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.navigate('/');
            }
          }}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={24} color={FigmaColors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Setting</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Section: App Preferences */}
        <Text style={styles.sectionHeader}>App Preferences</Text>

        <View style={styles.preferenceCard}>
          {/* Row 1: Purchase Options */}
          <Pressable
            onPress={() => setIsPurchaseModalVisible(true)}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Purchase Options"
          >
            <View style={styles.prefLeft}>
              <View style={[styles.prefIconWrapper, styles.prefIconWrapperPro]}>
                <Ionicons name="sparkles" size={20} color={FigmaColors.primary} />
              </View>
              <View>
                <Text style={styles.prefLabel}>Purchase Options</Text>
                <Text style={styles.prefSubLabel}>View premium plans and benefits</Text>
              </View>
            </View>
            <View style={styles.proRowRight}>
              <View style={styles.proBadge}>
                <Text style={styles.proBadgeText}>PRO</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={FigmaColors.textMuted} />
            </View>
          </Pressable>

          <View style={styles.rowDivider} />

          {/* Row 2: Haptic Feedback */}
          <View style={styles.prefRow}>
            <View style={styles.prefLeft}>
              <View style={styles.prefIconWrapper}>
                <Ionicons name="phone-portrait-outline" size={20} color={FigmaColors.primary} />
              </View>
              <Text style={styles.prefLabel}>Haptic Feedback</Text>
            </View>
            <Switch
              value={isHapticsEnabled}
              onValueChange={setIsHapticsEnabled}
              trackColor={{ false: '#D1E1DF', true: FigmaColors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.rowDivider} />

          {/* Row 3: Tell a Friend */}
          <Pressable
            onPress={handleShareApp}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Tell a Friend"
          >
            <View style={styles.prefLeft}>
              <View style={styles.prefIconWrapper}>
                <Ionicons name="share-social-outline" size={20} color={FigmaColors.primary} />
              </View>
              <Text style={styles.prefLabel}>Tell a Friend</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={FigmaColors.textMuted} />
          </Pressable>

          <View style={styles.rowDivider} />

          {/* Row 3: Report a Problem */}
          <Pressable
            onPress={handleReportProblem}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Report a Problem"
          >
            <View style={styles.prefLeft}>
              <View style={styles.prefIconWrapper}>
                <Ionicons name="alert-circle-outline" size={20} color={FigmaColors.primary} />
              </View>
              <Text style={styles.prefLabel}>Report a Problem</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={FigmaColors.textMuted} />
          </Pressable>

          <View style={styles.rowDivider} />

          {/* Row 4: Terms of Service */}
          <Pressable
            onPress={() => showToast('Opening Terms of Service...')}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Terms of Service"
          >
            <View style={styles.prefLeft}>
              <View style={styles.prefIconWrapper}>
                <Ionicons name="document-text-outline" size={20} color={FigmaColors.primary} />
              </View>
              <Text style={styles.prefLabel}>Terms of Service</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={FigmaColors.textMuted} />
          </Pressable>

          <View style={styles.rowDivider} />

          {/* Row 5: Privacy Policy */}
          <Pressable
            onPress={() => showToast('Opening Privacy Policy...')}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Privacy Policy"
          >
            <View style={styles.prefLeft}>
              <View style={styles.prefIconWrapper}>
                <Ionicons name="shield-checkmark-outline" size={20} color={FigmaColors.primary} />
              </View>
              <Text style={styles.prefLabel}>Privacy Policy</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={FigmaColors.textMuted} />
          </Pressable>

          <View style={styles.rowDivider} />

          {/* Row 6: About App */}
          <Pressable
            onPress={() => setIsAboutModalVisible(true)}
            style={({ pressed }) => [styles.prefRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="About App"
          >
            <View style={styles.prefLeft}>
              <View style={styles.prefIconWrapper}>
                <Ionicons name="information-circle-outline" size={20} color={FigmaColors.primary} />
              </View>
              <Text style={styles.prefLabel}>About App</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={FigmaColors.textMuted} />
          </Pressable>
        </View>

        <Text style={styles.appVersionFooter}>AI Daily Problem Solver • v1.0.0 Free Edition</Text>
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
            <Pressable
              onPress={() => setIsAboutModalVisible(false)}
              style={styles.backButton}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <Ionicons name="arrow-back" size={24} color={FigmaColors.text} />
            </Pressable>
            <Text style={styles.headerTitle}>About App</Text>
            <View style={{ width: 40 }} />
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
                Meet AI Daily Problem Solver — your pocket helper for everyday tasks at home and work. Just tell it what's wrong (or speak it), add a photo if you like, and get a clear, step-by-step plan in seconds. ⚡
              </Text>
              <Text style={styles.aboutParagraph}>
                It quickly understands your situation, spots the most likely cause, and turns that into simple actions you can follow without guessing. No jargon, no fluff — just the next best step.
              </Text>
              <Text style={styles.aboutParagraph}>
                You'll see exactly what you need before you start — tools, materials, time, difficulty, and rough cost. That means fewer store runs and fewer surprises.
              </Text>
              <Text style={styles.aboutParagraph}>
                Your privacy matters. Prompts are handled securely, and we never sell your personal data.
              </Text>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Purchase Options Bottom Sheet */}
      <PurchaseOptionsBottomSheet
        visible={isPurchaseModalVisible}
        onClose={() => setIsPurchaseModalVisible(false)}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <View style={styles.toastContainer}>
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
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
    fontSize: 22,
    fontWeight: '800',
    color: FigmaColors.text,
    letterSpacing: -0.3,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: BottomTabInset + 40,
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: '700',
    color: FigmaColors.text,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  preferenceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 8,
    paddingHorizontal: 16,
    ...Shadows.card,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  prefLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  prefIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#F3F8F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefIconWrapperPro: {
    backgroundColor: '#E6F4F1',
  },
  prefLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: FigmaColors.text,
  },
  prefSubLabel: {
    fontSize: 12,
    color: FigmaColors.textSecondary,
    marginTop: 2,
  },
  proRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  proBadge: {
    backgroundColor: FigmaColors.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  proBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#F0F4F4',
  },
  appVersionFooter: {
    fontSize: 12,
    color: FigmaColors.textMuted,
    textAlign: 'center',
    marginTop: 28,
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
    bottom: BottomTabInset + 40,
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
  pressed: {
    opacity: 0.8,
  },
});
