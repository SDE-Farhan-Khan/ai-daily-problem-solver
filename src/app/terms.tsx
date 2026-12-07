import React from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors } from '@/constants/theme';
import ScalePressable from '@/components/scale-pressable';

interface LegalSection {
  title: string;
  body: string;
}

const TERMS_SECTIONS: LegalSection[] = [
  {
    title: '1. Description of the Service',
    body: 'AI Daily Problem Solver is a mobile assistant that helps users generate step-by-step guidance for everyday household, tech, meal planning, and general questions. Depending on the features you choose to use, the app supports text prompts, optional voice transcription, optional photo attachments, optional live web search for supporting citations, Conversation History, Save List checklists, and local PDF export or native sharing.',
  },
  {
    title: '2. Acceptable Use',
    body: 'You agree to use the app only for lawful personal or everyday informational purposes. You must not submit illegal, harmful, abusive, or infringing content, attempt to bypass security protections (including Firebase App Check or authentication checks), interfere with service infrastructure, or use automated tools to abuse AI or web search endpoints.',
  },
  {
    title: '3. AI-Generated Content and Limitations',
    body: 'Solutions, explanations, safety notes, and transcripts are generated automatically by third-party AI models and, when you enable Web Search, supplemented with third-party search results. AI-generated outputs can be incomplete, outdated, or inaccurate. Content in this app is provided for general informational assistance only and is NOT professional medical, legal, financial, structural, gas, electrical, or emergency safety advice. Always verify critical steps and consult a qualified professional when safety or significant cost is involved.',
  },
  {
    title: '4. User Responsibilities',
    body: 'You are responsible for the prompts, photos, and audio recordings you submit and for how you apply any generated steps. Do not upload sensitive personal documents, payment details, passwords, or private information of other people without permission. You are also responsible for reviewing generated answers before acting on them or sharing exported PDFs.',
  },
  {
    title: '5. Availability, Previews, and Service Changes',
    body: 'We may update, modify, pause, or discontinue features of the app at any time to maintain reliability, safety, or compatibility. Subscription and Pro screens currently shown in the app are UI previews only—no paid plans, billing, or active subscriptions are enabled in this version.',
  },
  {
    title: '6. Intellectual Property',
    body: 'All app branding, layouts, icons, illustrations, and software code remain the property of the app owner or their licensors. Subject to applicable law and third-party AI terms, you retain rights to the prompts and photos you provide and may save, export, or share generated answers for your personal use.',
  },
  {
    title: '7. Limitation of Liability',
    body: 'To the fullest extent permitted by applicable law, the app and all AI-generated content are provided "as is" and "as available" without warranties of any kind. Subject to applicable consumer protection laws in your jurisdiction, the app operator is not liable for indirect, incidental, or consequential damages resulting from reliance on AI-generated instructions, third-party links, or temporary service outages.',
  },
  {
    title: '8. Legal Identity, Governing Law, and Support Contact',
    body: 'Business / Legal Entity: [Pending owner approval]\nEffective Date: [Pending owner approval]\nGoverning Law: [Pending owner approval]\nSupport Contact: [Pending verified support email]\n\nThis document is a draft placeholder for review and is not legally approved final wording.',
  },
];

export default function TermsOfServiceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isCompactWidth = windowWidth <= 340;

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/settings');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Header matching Settings screen */}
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
          Terms of Service
        </Text>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: isCompactWidth ? 16 : 20,
            paddingBottom: Math.max(insets.bottom, 20) + 28,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Clear Draft Status Banner */}
        <View style={styles.draftBanner}>
          <Ionicons name="document-text-outline" size={18} color="#92400E" style={styles.draftIcon} />
          <View style={styles.draftTextGroup}>
            <Text style={styles.draftBannerTitle}>Draft Document — Pending Approval</Text>
            <Text style={styles.draftBannerBody}>
              This Terms of Service draft is provided for review and has not been legally approved.
              Final business details, governing law, support email, and effective date will be added
              upon owner approval.
            </Text>
          </View>
        </View>

        {/* Scrollable Legal Document Card */}
        <View style={styles.documentCard}>
          <Text style={styles.docTitle}>AI Daily Problem Solver</Text>
          <Text style={styles.docSubtitle}>Terms of Service (Draft)</Text>

          {TERMS_SECTIONS.map((section, idx) => (
            <View
              key={section.title}
              style={[styles.sectionBlock, idx === TERMS_SECTIONS.length - 1 && styles.sectionLast]}
            >
              <Text style={styles.sectionHeading}>{section.title}</Text>
              <Text style={styles.sectionBody}>{section.body}</Text>
            </View>
          ))}
        </View>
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
    fontSize: 22,
    fontWeight: '800',
    color: FigmaColors.text,
    letterSpacing: -0.3,
  },
  scrollContent: {
    paddingTop: 6,
    gap: 14,
  },
  draftBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 13,
  },
  draftIcon: {
    marginTop: 2,
  },
  draftTextGroup: {
    flex: 1,
    gap: 4,
  },
  draftBannerTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#92400E',
  },
  draftBannerBody: {
    fontSize: 12.5,
    color: '#92400E',
    lineHeight: 18,
  },
  documentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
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
  docTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0FB2A2',
    marginBottom: 2,
  },
  docSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6E7575',
    marginBottom: 18,
  },
  sectionBlock: {
    marginBottom: 18,
  },
  sectionLast: {
    marginBottom: 0,
  },
  sectionHeading: {
    fontSize: 14.5,
    fontWeight: '700',
    color: FigmaColors.text,
    marginBottom: 6,
  },
  sectionBody: {
    fontSize: 13.5,
    color: '#4B5252',
    lineHeight: 21,
  },
  pressed: {
    opacity: 0.82,
  },
});
