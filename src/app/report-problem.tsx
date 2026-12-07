import ScalePressable from '@/components/scale-pressable';
import { FigmaColors } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

export const ISSUE_CATEGORIES = [
  'AI Answer Problem',
  'Image or Camera Problem',
  'Voice Input Problem',
  'Internet Search Problem',
  'PDF or Sharing Problem',
  'App Bug',
  'Other',
] as const;

export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

const MAX_DESCRIPTION_LENGTH = 1000;
const MIN_DESCRIPTION_LENGTH = 10;

/**
 * Report submission requires explicit backend approval before enabling:
 * - Current firestore.rules only allows users/{uid}, conversations, and savedSolutions
 *   (no problemReports collection rule or Firebase Storage upload rules exist yet).
 * - No support email address is configured in the project.
 * Keep false until the user approves the backend delivery mechanism.
 */
const REPORT_DELIVERY_CONFIGURED = false;

export default function ReportProblemScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isCompactWidth = windowWidth <= 340;

  const [selectedCategory, setSelectedCategory] = useState<IssueCategory | null>(null);
  const [description, setDescription] = useState('');
  const [screenshotUri, setScreenshotUri] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [deliveryNotice, setDeliveryNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/settings');
    }
  };

  const handleSelectCategory = (category: IssueCategory) => {
    setSelectedCategory(category);
    if (validationError) {
      setValidationError(null);
    }
    if (deliveryNotice) {
      setDeliveryNotice(null);
    }
  };

  const handleChangeDescription = (text: string) => {
    setDescription(text);
    if (validationError) {
      setValidationError(null);
    }
    if (deliveryNotice) {
      setDeliveryNotice(null);
    }
  };

  const handleAttachScreenshot = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Photo Library Permission Required',
          'Allow photo library access if you would like to attach an optional screenshot to your report.',
          [{ text: 'OK' }]
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setScreenshotUri(result.assets[0].uri);
      }
    } catch {
      Alert.alert(
        'Attachment Unavailable',
        'Could not open your photo gallery right now. You can still describe the issue below.',
        [{ text: 'OK' }]
      );
    }
  };

  const handleRemoveScreenshot = () => {
    setScreenshotUri(null);
  };

  const handleSubmit = () => {
    if (submitLockRef.current || isSubmitting) {
      return;
    }

    const trimmedDescription = description.trim();
    if (!selectedCategory) {
      setValidationError('Please select an issue category.');
      return;
    }
    if (trimmedDescription.length === 0) {
      setValidationError('Please describe the problem you encountered.');
      return;
    }
    if (trimmedDescription.length < MIN_DESCRIPTION_LENGTH) {
      setValidationError(
        `Please enter at least ${MIN_DESCRIPTION_LENGTH} characters so the issue is clear.`
      );
      return;
    }

    setValidationError(null);
    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      // Only include user-entered report fields (never credentials, tokens, history, or device IDs)
      if (!REPORT_DELIVERY_CONFIGURED) {
        const message =
          'Report delivery is not yet enabled. Backend storage rules or a verified support email address must be approved and configured before reports can be sent.';
        setDeliveryNotice(message);
        Alert.alert('Report Not Sent Yet', message, [{ text: 'OK' }]);
        return;
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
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
          Report a Problem
        </Text>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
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
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.introText}>
            Tell us what went wrong so we can investigate and improve the app.
          </Text>

          {/* Backend Delivery Status Notice (Honest, transparent) */}
          {!REPORT_DELIVERY_CONFIGURED && (
            <View style={styles.configNoticeCard}>
              <Ionicons
                name="information-circle-outline"
                size={18}
                color="#0F766E"
                style={styles.noticeIcon}
              />
              <Text style={styles.configNoticeText}>
                Report delivery is pending backend approval (Firestore report rules or a verified
                support email). Submitting will validate your report but will not send it yet.
              </Text>
            </View>
          )}

          {/* Issue Category Selector */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>
              Issue Category <Text style={styles.requiredMark}>*</Text>
            </Text>
            <View style={styles.categoriesGrid}>
              {ISSUE_CATEGORIES.map((category) => {
                const isSelected = selectedCategory === category;
                return (
                  <ScalePressable
                    key={category}
                    scaleTo={0.96}
                    onPress={() => handleSelectCategory(category)}
                    style={({ pressed }) => [
                      styles.categoryChip,
                      isSelected && styles.categoryChipSelected,
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected, checked: isSelected }}
                    accessibilityLabel={category}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        isSelected && styles.categoryChipTextSelected,
                      ]}
                    >
                      {category}
                    </Text>
                  </ScalePressable>
                );
              })}
            </View>
          </View>

          {/* Problem Description */}
          <View style={styles.card}>
            <View style={styles.labelRow}>
              <Text style={styles.sectionLabel}>
                Problem Description <Text style={styles.requiredMark}>*</Text>
              </Text>
              <Text style={styles.charCounter}>
                {description.length}/{MAX_DESCRIPTION_LENGTH}
              </Text>
            </View>
            <TextInput
              style={styles.textArea}
              placeholder="Describe what happened, what you expected, and the steps to reproduce the issue..."
              placeholderTextColor="#7A8082"
              multiline
              numberOfLines={6}
              maxLength={MAX_DESCRIPTION_LENGTH}
              value={description}
              onChangeText={handleChangeDescription}
              textAlignVertical="top"
              accessibilityLabel="Problem description"
            />
          </View>

          {/* Optional Screenshot Attachment */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Screenshot (Optional)</Text>
            <Text style={styles.helperText}>
              Attach a screenshot only if it helps illustrate the issue. No other photos or history
              are ever collected automatically.
            </Text>

            {screenshotUri ? (
              <View style={styles.attachmentPreviewRow}>
                <ExpoImage
                  source={{ uri: screenshotUri }}
                  style={styles.attachmentThumbnail}
                  contentFit="cover"
                />
                <View style={styles.attachmentMeta}>
                  <Text style={styles.attachmentTitle}>Screenshot attached</Text>
                  <Text style={styles.attachmentSubtitle}>Ready for optional review</Text>
                </View>
                <ScalePressable
                  scaleTo={0.92}
                  onPress={handleRemoveScreenshot}
                  style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Remove attached screenshot"
                  hitSlop={8}
                >
                  <Ionicons name="trash-outline" size={18} color={FigmaColors.destructive} />
                </ScalePressable>
              </View>
            ) : (
              <ScalePressable
                scaleTo={0.98}
                cooldownMs={350}
                onPress={handleAttachScreenshot}
                style={({ pressed }) => [styles.attachButton, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Attach optional screenshot"
              >
                <Ionicons name="image-outline" size={20} color="#17A697" />
                <Text style={styles.attachButtonText}>Choose Screenshot from Gallery</Text>
              </ScalePressable>
            )}
          </View>

          {/* Privacy Assurance */}
          <View style={styles.privacyRow}>
            <Ionicons name="shield-checkmark-outline" size={16} color="#586062" />
            <Text style={styles.privacyNote}>
              Only the category, description, and optional screenshot you provide are used. No API
              keys, tokens, credentials, prompt history, or device identifiers are included.
            </Text>
          </View>

          {/* Validation Error */}
          {validationError && (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Ionicons name="alert-circle-outline" size={18} color={FigmaColors.destructive} />
              <Text style={styles.errorBannerText}>{validationError}</Text>
            </View>
          )}

          {/* Delivery Notice after Submit */}
          {deliveryNotice && (
            <View style={styles.warningBanner} accessibilityRole="alert">
              <Ionicons name="warning-outline" size={18} color="#B45309" />
              <Text style={styles.warningBannerText}>{deliveryNotice}</Text>
            </View>
          )}

          {/* Submit Report Button */}
          <ScalePressable
            scaleTo={0.97}
            onPress={handleSubmit}
            disabled={isSubmitting}
            style={({ pressed }) => [
              styles.submitButton,
              isSubmitting && styles.submitButtonDisabled,
              pressed && !isSubmitting && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Submit Report"
            accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
          >
            <Text style={styles.submitButtonText}>
              {isSubmitting ? 'Checking...' : 'Submit Report'}
            </Text>
          </ScalePressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: FigmaColors.background,
  },
  keyboardView: {
    flex: 1,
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
  introText: {
    fontSize: 13.5,
    color: '#586062',
    lineHeight: 20,
  },
  configNoticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#E9F7F5',
    borderWidth: 1,
    borderColor: '#BFE7E2',
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  noticeIcon: {
    marginTop: 1,
  },
  configNoticeText: {
    flex: 1,
    fontSize: 12.5,
    color: '#0F5C56',
    lineHeight: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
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
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    color: FigmaColors.text,
    marginBottom: 10,
  },
  requiredMark: {
    color: FigmaColors.destructive,
  },
  charCounter: {
    fontSize: 12,
    color: '#7A8082',
    marginBottom: 10,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F4F7F7',
    borderWidth: 1,
    borderColor: '#DCE5E5',
  },
  categoryChipSelected: {
    backgroundColor: '#1BAA9C',
    borderColor: '#1BAA9C',
  },
  categoryChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#3D4446',
  },
  categoryChipTextSelected: {
    color: '#FFFFFF',
  },
  textArea: {
    minHeight: 124,
    maxHeight: 200,
    backgroundColor: '#F8FAFA',
    borderWidth: 1,
    borderColor: '#DCE5E5',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: FigmaColors.text,
    lineHeight: 20,
  },
  helperText: {
    fontSize: 12.5,
    color: '#6E7575',
    lineHeight: 18,
    marginTop: -4,
    marginBottom: 12,
  },
  attachButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#1BAA9C',
    backgroundColor: '#F1FAF9',
  },
  attachButtonText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F766E',
  },
  attachmentPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F6FAFA',
    borderWidth: 1,
    borderColor: '#DCEAE8',
    borderRadius: 12,
    padding: 10,
  },
  attachmentThumbnail: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: '#E4EDED',
  },
  attachmentMeta: {
    flex: 1,
  },
  attachmentTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: FigmaColors.text,
  },
  attachmentSubtitle: {
    fontSize: 12,
    color: '#6E7575',
    marginTop: 2,
  },
  removeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 4,
  },
  privacyNote: {
    flex: 1,
    fontSize: 12,
    color: '#586062',
    lineHeight: 17,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#B91C1C',
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
  },
  warningBannerText: {
    flex: 1,
    fontSize: 12.5,
    color: '#92400E',
    lineHeight: 18,
  },
  submitButton: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#1BAA9C',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    ...Platform.select({
      ios: {
        shadowColor: '#0D554E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.82,
  },
});
