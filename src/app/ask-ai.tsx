import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Image,
  Modal,
  Platform,
  KeyboardAvoidingView,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors, BottomTabInset, Shadows } from '@/constants/theme';

type ToneOption = 'Simple' | 'Detailed' | 'Expert';
type OutputOption = 'Steps' | 'Checklist' | 'Other';

export default function AskAIScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ initialPrompt?: string; initialCategory?: string }>();

  // State
  const [prompt, setPrompt] = useState('');
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [selectedTone, setSelectedTone] = useState<ToneOption>('Simple');
  const [selectedOutput, setSelectedOutput] = useState<OutputOption>('Steps');
  const [isOptionsExpanded, setIsOptionsExpanded] = useState(true);

  // Modals & Feedback
  const [isVoiceModalVisible, setIsVoiceModalVisible] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [solutionResult, setSolutionResult] = useState<any | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // Soundwave animation mock for voice modal
  const waveAnim = React.useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (params.initialPrompt) {
      setPrompt(params.initialPrompt);
    } else if (params.initialCategory) {
      setPrompt(`Help me solve an issue regarding: ${params.initialCategory}. `);
    }
  }, [params.initialPrompt, params.initialCategory]);

  useEffect(() => {
    if (isListening) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(waveAnim, { toValue: 1.4, duration: 400, useNativeDriver: true }),
          Animated.timing(waveAnim, { toValue: 0.8, duration: 400, useNativeDriver: true }),
          Animated.timing(waveAnim, { toValue: 1.1, duration: 300, useNativeDriver: true }),
        ])
      ).start();
    } else {
      waveAnim.setValue(1);
    }
  }, [isListening]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleAttachPhoto = () => {
    if (attachedImage) {
      setAttachedImage(null);
      showToast('Photo removed');
    } else {
      // Toggle demo attached photo
      setAttachedImage('https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=400');
      showToast('Photo attached for analysis');
    }
  };

  const handleOpenVoice = () => {
    setIsVoiceModalVisible(true);
    setIsListening(true);
  };

  const handleDoneVoice = () => {
    setIsListening(false);
    setIsVoiceModalVisible(false);
    const spokenTranscript = 'My dishwasher leaves white spots on glasses and dishes. It also sounds louder than usual.';
    setPrompt(spokenTranscript);
    showToast('Voice transcribed successfully');
  };

  const handleGenerateSolution = () => {
    if (!prompt.trim()) {
      showToast('Please describe your problem first');
      return;
    }

    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
      setSolutionResult({
        problemTitle: prompt.length > 50 ? `${prompt.substring(0, 50)}...` : prompt,
        likelyCause: 'Hard-water mineral deposits & filter residue build-up',
        whyThisHappens: 'High mineral content in water precipitates during high-temperature dry cycles, leaving chalky white calcium residue.',
        tools: ['White Distilled Vinegar (1 cup)', 'Baking Soda (1/2 cup)', 'Soft Toothbrush / Cloth'],
        steps: [
          { title: 'Empty and clean the dishwasher filter', detail: 'Locate the circular filter under the spray arm, twist counter-clockwise to remove, and rinse under hot running water.' },
          { title: 'Place a bowl of white vinegar on top rack', detail: 'Add 1 cup white vinegar in a dishwasher-safe glass bowl on the upper rack; run a full heavy-duty cycle with heated dry.' },
          { title: 'Sprinkle baking soda on bottom tub', detail: 'Sprinkle 1/2 cup baking soda across the bottom basin, then run a short hot cycle for maximum shine.' },
        ],
        cautions: [
          'Never mix vinegar with bleach-based detergents.',
          'Ensure dishwasher is fully cooled before removing filter.',
          'Use distilled white vinegar only, not apple cider vinegar.',
        ],
      });
      showToast('Solution generated successfully!');
    }, 1200);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.titleWrapper}>
              <Text style={styles.headerTitle}>Ask AI</Text>
              <Text style={styles.headerSubtitle}>Describe Your Problem-Get A Step By Step Plan</Text>
            </View>
            <Pressable
              onPress={() => router.push('/history')}
              style={({ pressed }) => [styles.historyButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Prompt History"
            >
              <Ionicons name="time-outline" size={26} color={FigmaColors.text} />
            </Pressable>
          </View>

          {/* Main Card */}
          <View style={styles.mainCard}>
            {/* Multiline Prompt Input */}
            <TextInput
              style={styles.textArea}
              placeholder="My Dishwasher leaves white spots on all my dishes and glasses. The spots are hard to remove and make everything look cloudy. I've tried..."
              placeholderTextColor={FigmaColors.textMuted}
              multiline
              numberOfLines={5}
              value={prompt}
              onChangeText={setPrompt}
              textAlignVertical="top"
            />

            {/* Attached Photo Preview */}
            {attachedImage && (
              <View style={styles.imagePreviewWrapper}>
                <Image
                  source={{ uri: attachedImage }}
                  style={styles.imagePreview}
                  resizeMode="cover"
                />
                <Pressable
                  onPress={() => setAttachedImage(null)}
                  style={styles.removeImageBadge}
                  hitSlop={8}
                >
                  <Ionicons name="close" size={14} color="#FFFFFF" />
                </Pressable>
              </View>
            )}

            {/* Separator */}
            <View style={styles.divider} />

            {/* Action Row: Mic & Camera */}
            <View style={styles.inputActionsRow}>
              <Pressable
                onPress={handleOpenVoice}
                style={({ pressed }) => [styles.actionIconButton, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Speak problem"
              >
                <Ionicons name="mic-outline" size={24} color={FigmaColors.primary} />
              </Pressable>

              <Pressable
                onPress={handleAttachPhoto}
                style={({ pressed }) => [
                  styles.actionIconButton,
                  attachedImage && styles.actionIconButtonActive,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Attach photo"
              >
                <Ionicons
                  name={attachedImage ? 'camera' : 'camera-outline'}
                  size={24}
                  color={attachedImage ? FigmaColors.primary : FigmaColors.textSecondary}
                />
              </Pressable>

              {prompt.length > 0 && (
                <Pressable
                  onPress={() => setPrompt('')}
                  style={({ pressed }) => [styles.clearPromptButton, pressed && styles.pressed]}
                >
                  <Text style={styles.clearPromptText}>Clear</Text>
                </Pressable>
              )}
            </View>

            {/* Collapsible Output Options */}
            <View style={styles.optionsSection}>
              <Pressable
                onPress={() => setIsOptionsExpanded(!isOptionsExpanded)}
                style={styles.optionsHeader}
              >
                <Text style={styles.optionsTitle}>Output Options</Text>
                <Ionicons
                  name={isOptionsExpanded ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={FigmaColors.textSecondary}
                />
              </Pressable>

              {isOptionsExpanded && (
                <View style={styles.optionsBody}>
                  {/* Tone Selector */}
                  <View style={styles.optionGroup}>
                    <Text style={styles.optionGroupLabel}>Tone</Text>
                    <View style={styles.pillsRow}>
                      {(['Simple', 'Detailed', 'Expert'] as ToneOption[]).map((tone) => {
                        const isSelected = selectedTone === tone;
                        return (
                          <Pressable
                            key={tone}
                            onPress={() => setSelectedTone(tone)}
                            style={[
                              styles.choicePill,
                              isSelected && styles.choicePillActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.choicePillText,
                                isSelected && styles.choicePillTextActive,
                              ]}
                            >
                              {tone}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  {/* Output Format Selector */}
                  <View style={styles.optionGroup}>
                    <Text style={styles.optionGroupLabel}>Output</Text>
                    <View style={styles.pillsRow}>
                      {(['Steps', 'Checklist', 'Other'] as OutputOption[]).map((format) => {
                        const isSelected = selectedOutput === format;
                        return (
                          <Pressable
                            key={format}
                            onPress={() => setSelectedOutput(format)}
                            style={[
                              styles.choicePill,
                              isSelected && styles.choicePillActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.choicePillText,
                                isSelected && styles.choicePillTextActive,
                              ]}
                            >
                              {format}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                </View>
              )}
            </View>

            {/* Primary CTA Button */}
            <Pressable
              onPress={handleGenerateSolution}
              disabled={isGenerating}
              style={({ pressed }) => [
                styles.submitButton,
                isGenerating && styles.submitButtonDisabled,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Get AI Solution"
            >
              <Ionicons name="sparkles" size={20} color="#FFFFFF" style={styles.submitIcon} />
              <Text style={styles.submitButtonText}>
                {isGenerating ? 'Analyzing & Solving...' : 'Get AI Solution'}
              </Text>
            </Pressable>
          </View>

          {/* Generated Result View (Local Demo Preview) */}
          {solutionResult && (
            <View style={styles.solutionContainer}>
              <View style={styles.solutionHeader}>
                <Ionicons name="checkmark-circle" size={24} color={FigmaColors.primary} />
                <Text style={styles.solutionTitle}>Here's Your Plan</Text>
              </View>

              {/* Likely Cause Card */}
              <View style={styles.resultCard}>
                <View style={styles.cardHeaderWithIcon}>
                  <Ionicons name="water-outline" size={20} color={FigmaColors.primary} />
                  <Text style={styles.resultCardTitle}>Most likely cause</Text>
                </View>
                <Text style={styles.causeText}>{solutionResult.likelyCause}</Text>
                <Text style={styles.whyText}>{solutionResult.whyThisHappens}</Text>
              </View>

              {/* Tools & Materials Card */}
              <View style={styles.resultCard}>
                <Text style={styles.resultCardTitle}>Tools & Materials</Text>
                {solutionResult.tools.map((t: string, idx: number) => (
                  <View key={idx} style={styles.toolItemRow}>
                    <Ionicons name="construct-outline" size={16} color={FigmaColors.primary} />
                    <Text style={styles.toolText}>{t}</Text>
                  </View>
                ))}
              </View>

              {/* Guided Steps */}
              <View style={styles.resultCard}>
                <Text style={styles.resultCardTitle}>Step-by-Step Guided Plan</Text>
                {solutionResult.steps.map((st: any, idx: number) => (
                  <View key={idx} style={styles.stepItemRow}>
                    <View style={styles.stepNumberBadge}>
                      <Text style={styles.stepNumberText}>{idx + 1}</Text>
                    </View>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>{st.title}</Text>
                      <Text style={styles.stepDetail}>{st.detail}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Safety & Cautions (Amber Warning Card from Figma) */}
              <View style={styles.cautionCard}>
                <View style={styles.cardHeaderWithIcon}>
                  <Ionicons name="warning" size={20} color={FigmaColors.cautionAmber} />
                  <Text style={styles.cautionTitle}>Safety & Cautions</Text>
                </View>
                {solutionResult.cautions.map((c: string, idx: number) => (
                  <Text key={idx} style={styles.cautionBullet}>
                    • {c}
                  </Text>
                ))}
              </View>

              <Pressable
                onPress={() => {
                  setSolutionResult(null);
                  showToast('Saved to your Save List');
                }}
                style={({ pressed }) => [styles.savePlanButton, pressed && styles.pressed]}
              >
                <Ionicons name="bookmark-outline" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text style={styles.savePlanText}>Save Solution to List</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Voice Modal ("Speak Your Problem") */}
      <Modal
        visible={isVoiceModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsVoiceModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.voiceModalCard}>
            <Pressable
              onPress={() => setIsVoiceModalVisible(false)}
              style={styles.modalCloseButton}
            >
              <Ionicons name="close" size={22} color={FigmaColors.text} />
            </Pressable>

            <Text style={styles.voiceModalTitle}>Speak Your Problem</Text>
            <Text style={styles.voiceModalSubtitle}>We'll transcribe and analyze instantly</Text>

            {/* Waveform graphic */}
            <View style={styles.waveformContainer}>
              <Animated.View style={[styles.waveCircle, { transform: [{ scale: waveAnim }] }]}>
                <Ionicons name="pulse" size={56} color={FigmaColors.primary} />
              </Animated.View>
            </View>

            <Text style={styles.listeningText}>
              {isListening ? 'Listening....' : 'Paused'}
            </Text>

            {/* Mic Button */}
            <Pressable
              onPress={() => setIsListening(!isListening)}
              style={({ pressed }) => [
                styles.voiceMicBigButton,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name={isListening ? 'mic' : 'mic-off'}
                size={36}
                color="#FFFFFF"
              />
            </Pressable>

            <Pressable
              onPress={() => setIsListening(!isListening)}
              style={styles.pauseRow}
            >
              <Ionicons
                name={isListening ? 'pause-outline' : 'play-outline'}
                size={16}
                color={FigmaColors.textSecondary}
              />
              <Text style={styles.pauseText}>{isListening ? 'Pause' : 'Resume'}</Text>
            </Pressable>

            <Pressable
              onPress={handleDoneVoice}
              style={({ pressed }) => [styles.voiceDoneButton, pressed && styles.pressed]}
            >
              <Text style={styles.voiceDoneButtonText}>Done</Text>
            </Pressable>

            <Text style={styles.voiceHintText}>Hint: Speak Clearly and concisely.</Text>
          </View>
        </View>
      </Modal>

      {/* Toast Notification Pill */}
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
  keyboardView: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: BottomTabInset + 50,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
    marginTop: 6,
  },
  titleWrapper: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: FigmaColors.text,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    marginTop: 4,
  },
  historyButton: {
    padding: 8,
    borderRadius: 20,
  },
  mainCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    ...Shadows.card,
    marginBottom: 20,
  },
  textArea: {
    fontSize: 15,
    color: FigmaColors.text,
    minHeight: 120,
    lineHeight: 22,
  },
  imagePreviewWrapper: {
    marginTop: 12,
    width: 68,
    height: 68,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1.5,
    borderColor: '#D4E8E6',
  },
  imagePreview: {
    width: '100%',
    height: '100%',
  },
  removeImageBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: FigmaColors.destructive,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: '#EEF2F2',
    marginVertical: 16,
  },
  inputActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  actionIconButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#F3F8F8',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2EBEA',
  },
  actionIconButtonActive: {
    borderColor: FigmaColors.primary,
    backgroundColor: '#E0F2F1',
  },
  clearPromptButton: {
    marginLeft: 'auto',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  clearPromptText: {
    fontSize: 12,
    color: FigmaColors.textSecondary,
    fontWeight: '600',
  },
  optionsSection: {
    borderTopWidth: 1,
    borderColor: '#F0F4F4',
    paddingTop: 16,
    marginBottom: 20,
  },
  optionsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  optionsTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: FigmaColors.text,
  },
  optionsBody: {
    gap: 14,
  },
  optionGroup: {
    gap: 8,
  },
  optionGroupLabel: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    fontWeight: '600',
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  choicePill: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#D4E2E0',
  },
  choicePillActive: {
    backgroundColor: FigmaColors.primary,
    borderColor: FigmaColors.primary,
  },
  choicePillText: {
    fontSize: 13,
    fontWeight: '600',
    color: FigmaColors.text,
  },
  choicePillTextActive: {
    color: '#FFFFFF',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FigmaColors.primary,
    borderRadius: 18,
    height: 52,
    marginTop: 8,
    ...Shadows.raisedButton,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitIcon: {
    marginRight: 8,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  solutionContainer: {
    gap: 16,
    marginBottom: 24,
  },
  solutionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  solutionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: FigmaColors.text,
  },
  resultCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 8,
    ...Shadows.card,
  },
  cardHeaderWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resultCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: FigmaColors.text,
  },
  causeText: {
    fontSize: 15,
    fontWeight: '700',
    color: FigmaColors.primaryDark,
  },
  whyText: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    lineHeight: 18,
  },
  toolItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  toolText: {
    fontSize: 14,
    color: FigmaColors.text,
  },
  stepItemRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  stepNumberBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: FigmaColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '800',
  },
  stepContent: {
    flex: 1,
    gap: 4,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: FigmaColors.text,
  },
  stepDetail: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    lineHeight: 18,
  },
  cautionCard: {
    backgroundColor: FigmaColors.cautionBg,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 8,
  },
  cautionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: FigmaColors.cautionText,
  },
  cautionBullet: {
    fontSize: 13,
    color: FigmaColors.cautionText,
    lineHeight: 19,
  },
  savePlanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FigmaColors.primaryDark,
    borderRadius: 16,
    height: 48,
    marginTop: 4,
  },
  savePlanText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  voiceModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    position: 'relative',
    ...Shadows.modal,
  },
  modalCloseButton: {
    position: 'absolute',
    top: 18,
    right: 18,
    padding: 4,
  },
  voiceModalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: FigmaColors.text,
    marginTop: 8,
  },
  voiceModalSubtitle: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    marginTop: 4,
    marginBottom: 20,
  },
  waveformContainer: {
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  waveCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#E0F2F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listeningText: {
    fontSize: 14,
    color: FigmaColors.textSecondary,
    fontWeight: '600',
    marginBottom: 20,
  },
  voiceMicBigButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: FigmaColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.raisedButton,
    marginBottom: 16,
  },
  pauseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 24,
  },
  pauseText: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    fontWeight: '600',
  },
  voiceDoneButton: {
    width: '100%',
    backgroundColor: FigmaColors.primary,
    borderRadius: 16,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  voiceDoneButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  voiceHintText: {
    fontSize: 12,
    color: FigmaColors.textMuted,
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
    opacity: 0.84,
    transform: [{ scale: 0.98 }],
  },
});
