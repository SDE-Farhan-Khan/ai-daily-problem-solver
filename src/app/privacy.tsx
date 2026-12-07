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

interface PrivacySection {
  title: string;
  body: string;
}

const PRIVACY_SECTIONS: PrivacySection[] = [
  {
    title: '1. Information You Provide',
    body: 'When you use AI Daily Problem Solver, you may provide text problem descriptions, selected response preferences (Tone and Output format), optional photos from your camera or photo library, and optional voice recordings captured through the Ask AI screen. You choose what to submit—nothing is sent to AI or search services until you initiate a voice transcription or tap Get AI Solution.',
  },
  {
    title: '2. Firebase Authentication',
    body: 'On startup, the app uses Firebase Anonymous Authentication to create a guest session and assign an anonymous user identifier (UID), persisted locally on your device via AsyncStorage so your History and Save List stay linked to your session. A minimal profile document containing your UID, account type ("guest"), and creation timestamp is stored in Cloud Firestore under users/{uid}.',
  },
  {
    title: '3. AI Question Processing',
    body: 'When you request a solution, your prompt, selected tone/output options, and any attached photo are sent over HTTPS through Firebase AI Logic (with Firebase App Check attestation) to Google\'s Gemini Developer API to generate your response.',
  },
  {
    title: '4. Images and Voice Recordings',
    body: 'Photos you attach are copied into the app\'s private device storage directory (attached-photos/) so previews remain visible when viewing results on the same device, and encoded for AI analysis when you submit your question. Voice recordings on Android are captured locally with expo-audio and transmitted to Google\'s Gemini Developer API for speech-to-text transcription so you can review and edit the text before submitting.',
  },
  {
    title: '5. Conversation History and Save List',
    body: 'Completed questions, generated solutions, checklist step completion states, and saved status flags are stored in Cloud Firestore under your authenticated user path (users/{uid}/conversations/{requestId}) so you can access your Prompt History and Save List across sessions.',
  },
  {
    title: '6. Internet Search Requests',
    body: 'Live Web Search is turned off by default. When you turn Web Search on and submit a question, your query text is sent over HTTPS with your Firebase ID token to our Cloudflare Worker search gateway, which queries the Tavily Search API to retrieve relevant web sources and citations for Gemini to reference.',
  },
  {
    title: '7. PDF Export and Native Sharing',
    body: 'When you tap Export PDF or Share on a Result screen, the app generates a PDF in local app cache storage (via expo-print) or prepares formatted text and opens Android\'s native share sheet. Shared files or text leave the app only when you select a destination app.',
  },
  {
    title: '8. Storage, Retention, and Third-Party Service Providers',
    body: 'To provide app features, data is processed by third-party infrastructure providers verified in this app: Google Firebase (Authentication, Cloud Firestore, App Check, and Firebase AI Logic / Gemini Developer API), Cloudflare Workers (search gateway), and Tavily (live web search when enabled). Data stored in Cloud Firestore remains until you delete it or your account data is cleared. Third-party API providers may temporarily process or retain request logs in accordance with their own privacy policies and service terms.',
  },
  {
    title: '9. Data Security',
    body: 'Requests are transmitted over HTTPS. Access to Cloud Firestore documents is restricted by security rules requiring an authenticated user whose UID matches the document owner (users/{userId}). Web search requests require a valid Firebase ID token, and AI requests use Firebase App Check. No method of electronic storage or transmission is completely immune to risk.',
  },
  {
    title: '10. Your Deletion Options',
    body: 'You can remove an attached photo before submitting on the Ask AI screen, delete individual entries or clear all entries in Prompt History, and remove saved guides from your Save List. Deleting an item in Prompt History removes that conversation document from Cloud Firestore.',
  },
  {
    title: '11. User Rights and Contact Information',
    body: 'Depending on your region, you may have rights to access, correct, or request deletion of your data. Official legal entity details, privacy contact email, and effective date are pending owner approval:\n\nOperator / Legal Entity: [Pending owner approval]\nEffective Date: [Pending owner approval]\nPrivacy Contact: [Pending verified support email]',
  },
];

export default function PrivacyPolicyScreen() {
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
          Privacy Policy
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
          <Ionicons name="shield-checkmark-outline" size={18} color="#92400E" style={styles.draftIcon} />
          <View style={styles.draftTextGroup}>
            <Text style={styles.draftBannerTitle}>Draft Document — Pending Approval</Text>
            <Text style={styles.draftBannerBody}>
              This Privacy Policy draft reflects the current verified app architecture and is
              pending legal review and owner confirmation of official contact details and effective
              date.
            </Text>
          </View>
        </View>

        {/* Scrollable Privacy Document Card */}
        <View style={styles.documentCard}>
          <Text style={styles.docTitle}>AI Daily Problem Solver</Text>
          <Text style={styles.docSubtitle}>Privacy Policy (Draft)</Text>

          {PRIVACY_SECTIONS.map((section, idx) => (
            <View
              key={section.title}
              style={[
                styles.sectionBlock,
                idx === PRIVACY_SECTIONS.length - 1 && styles.sectionLast,
              ]}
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
