import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  LayoutAnimation,
  UIManager,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors, BottomTabInset, Shadows } from '@/constants/theme';
import { getLatestSolution, getLatestImageUri } from '@/services/solution-store';
import { SolutionResponse } from '@/services/solution-service';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface StepItem {
  id: string;
  title: string;
  detail?: string;
  completed: boolean;
  expanded: boolean;
}

interface VideoGuide {
  id: string;
  title: string;
  duration: string;
  iconBg: string;
}

const INITIAL_STEPS: StepItem[] = [
  {
    id: 's1',
    title: 'Empty and clean the dishwasher filter',
    detail: 'Locate the cylindrical filter beneath the lower spray arm. Turn it counter-clockwise, pull upward, and rinse thoroughly under hot tap water using a soft toothbrush to remove trapped food debris.',
    completed: false,
    expanded: false,
  },
  {
    id: 's2',
    title: 'Place a bowl of white vinegar on the top rack',
    detail: 'Add 1–2 cups (240–480 ml) white distilled vinegar to a dishwasher-safe glass bowl. Place it centered on the top rack; leave the dishwasher empty and don\'t add detergent. Run a hot/heavy cycle with heated dry off, then wipe the interior—never mix vinegar with bleach.',
    completed: true,
    expanded: true,
  },
  {
    id: 's3',
    title: 'Run a hot water cycle (no Detergent)',
    detail: 'Start a standard high-heat wash cycle with the vinegar bowl in place. The acetic acid will break down calcium carbonate and lime buildup throughout the spray jets.',
    completed: false,
    expanded: false,
  },
  {
    id: 's4',
    title: 'Remove Bowl and sprinkle baking soda on bottom',
    detail: 'After the cycle completes, carefully remove the vinegar bowl. Sprinkle 1 cup of food-grade baking soda evenly across the stainless steel bottom basin.',
    completed: false,
    expanded: false,
  },
  {
    id: 's5',
    title: 'Run another hot cycle',
    detail: 'Run a short, hot wash cycle. The baking soda naturally deodorizes the appliance, brightens the interior walls, and dissolves any remaining cloudy streaks.',
    completed: false,
    expanded: false,
  },
];

const RELATED_VIDEOS: VideoGuide[] = [
  {
    id: 'v1',
    title: 'How Rinse Aid Works (Whirlpool)',
    duration: '3:45',
    iconBg: '#1E293B',
  },
  {
    id: 'v2',
    title: 'How to Stop Cloudy Glasses',
    duration: '4:12',
    iconBg: '#0F766E',
  },
  {
    id: 'v3',
    title: 'Easiest Way to Clean a Dishwasher',
    duration: '5:20',
    iconBg: '#B45309',
  },
];

export default function ResultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ prompt?: string; category?: string; solutionId?: string }>();
  const activeSolution = getLatestSolution();
  const attachedImageUri = getLatestImageUri();

  const initialStepsData = useMemo(() => {
    if (activeSolution?.steps && activeSolution.steps.length > 0) {
      return activeSolution.steps;
    }
    return INITIAL_STEPS;
  }, [activeSolution]);

  const [steps, setSteps] = useState(initialStepsData);
  const [isWhyExpanded, setIsWhyExpanded] = useState(false);
  const [openTroubles, setOpenTroubles] = useState<Record<number, boolean>>({});
  const [isSaved, setIsSaved] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const problemPrompt =
    activeSolution?.originalQuestion ||
    params.prompt ||
    "My Dishwasher leaves white spots on all my dishes and glasses. The spots are hard to remove and make everything look cloudy. I've tried...";

  const activeTone = activeSolution?.responseLevel || 'Simple';
  const activeFormat = activeSolution?.outputFormat || 'Steps';
  const isDemoResponse = activeSolution?.isDemo ?? true;

  const likelyCauseTitle =
    activeSolution?.likelyCause?.title || 'Likely Hard-water mineral deposits';
  const likelyCauseExplanation =
    activeSolution?.likelyCause?.explanation ||
    'Hard water contains dissolved calcium and magnesium. During the heated dry phase of your dishwasher, water evaporates rapidly, leaving insoluble mineral crystals bonded to glass surfaces.';

  const toolsData = activeSolution?.toolsAndMaterials || [
    { name: 'Rinse Aid' },
    { name: 'White Distilled Vinegar (1–2 cups)' },
    { name: 'Baking Soda (1/2 cup)' },
    { name: 'Microfiber Cloth' },
  ];

  const safetyWarningsData = activeSolution?.safetyWarnings || [
    'Never mix vinegar with bleach-based cleaners',
    'Ensure dishwasher is cool before cleaning filter',
    'Use only white vinegar, not other types',
  ];

  const troubleshootingData = activeSolution?.troubleshooting || [
    {
      question: 'Still seeing spots after cleaning?',
      answer:
        'Check your rinse aid dosage setting dial inside the dispenser door. Turn the dial from default 2 to 3 or 4 to increase rinse aid flow during hard water cycles.',
    },
    {
      question: 'Spots are worse than before?',
      answer:
        "If spots don't wipe away with pure vinegar on a cloth, the glass may have permanent chemical etching from excess soft water or high heat. In that case, reduce wash temperatures.",
    },
  ];

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const toggleTrouble = (idx: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenTroubles((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleStepCheckbox = (id: string) => {
    setSteps((prev) =>
      prev.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s))
    );
  };

  const toggleStepExpand = (id: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSteps((prev) =>
      prev.map((s) => (s.id === id ? { ...s, expanded: !s.expanded } : s))
    );
  };

  const handleSaveToggle = () => {
    setIsSaved(!isSaved);
    showToast(!isSaved ? 'Save Successfully' : 'Removed from Saved');
  };

  const handleExportPdf = () => {
    showToast('Download Pdf Successfully');
  };

  const handleShare = () => {
    showToast('Plan link copied to clipboard');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Top Header & Action Suite */}
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.navigate('/ask-ai');
            }
          }}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={24} color={FigmaColors.text} />
        </Pressable>

        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Here's Your Plan</Text>
          <Text style={styles.headerSubtitle}>Based on your prompt & photo.</Text>
        </View>

        {/* Action Suite (Checkmark/Save, PDF, Share) */}
        <View style={styles.actionSuite}>
          <Pressable
            onPress={handleSaveToggle}
            style={({ pressed }) => [
              styles.headerIconButton,
              isSaved && styles.headerIconButtonSaved,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Save plan"
          >
            <Ionicons
              name={isSaved ? 'checkmark-circle' : 'checkmark-circle-outline'}
              size={24}
              color={isSaved ? FigmaColors.primary : FigmaColors.text}
            />
          </Pressable>

          <Pressable
            onPress={handleExportPdf}
            style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Export PDF"
          >
            <Ionicons name="document-text-outline" size={24} color={FigmaColors.text} />
          </Pressable>

          <Pressable
            onPress={handleShare}
            style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Share plan"
          >
            <Ionicons name="share-outline" size={22} color={FigmaColors.text} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Card 1: Your Problem */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardSectionTitle}>Your Problem</Text>
            {isDemoResponse && (
              <View style={styles.demoTag}>
                <Ionicons name="flask-outline" size={12} color="#0D9488" style={{ marginRight: 4 }} />
                <Text style={styles.demoTagText}>Demo Backend</Text>
              </View>
            )}
          </View>
          <Text style={styles.problemText}>{problemPrompt}</Text>

          {attachedImageUri && (
            <View style={styles.attachedImageContainer}>
              <Image
                source={{ uri: attachedImageUri }}
                style={styles.attachedThumbnail}
                resizeMode="cover"
              />
              <View style={styles.attachedImageTextContainer}>
                <Text style={styles.attachedImageTitle}>Attached Reference Photo</Text>
                <Text style={styles.attachedImageSubtitle}>Captured for problem diagnosis</Text>
              </View>
            </View>
          )}

          <View style={styles.problemTagsRow}>
            <View style={styles.lockBadge}>
              <Ionicons name="sparkles" size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
              <Text style={styles.lockBadgeText}>{activeTone}</Text>
            </View>
            <View style={styles.lockBadge}>
              <Ionicons name="list" size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
              <Text style={styles.lockBadgeText}>{activeFormat}</Text>
            </View>
          </View>
        </View>

        {/* Card 2: Most Likely Cause */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Most likely cause</Text>
          <View style={styles.causeHeadlineRow}>
            <Ionicons name="water" size={22} color="#38BDF8" style={{ marginRight: 8 }} />
            <Text style={styles.causeHighlightText}>{likelyCauseTitle}</Text>
          </View>

          <Pressable
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setIsWhyExpanded(!isWhyExpanded);
            }}
            style={styles.expandLinkRow}
          >
            <Text style={styles.expandLinkText}>Why this happens</Text>
            <Ionicons
              name={isWhyExpanded ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={FigmaColors.primary}
            />
          </Pressable>

          {isWhyExpanded && (
            <View style={styles.whyExpandedBox}>
              <Text style={styles.whyExpandedText}>{likelyCauseExplanation}</Text>
            </View>
          )}
        </View>

        {/* Card 3: Tools & Materials */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Tools & Materials</Text>

          <View style={styles.toolsList}>
            {toolsData.map((tool, idx) => (
              <View key={`${tool.name}-${idx}`} style={styles.toolRow}>
                <Ionicons
                  name={
                    idx === 0
                      ? 'flask-outline'
                      : idx === 1
                      ? 'water-outline'
                      : idx === 2
                      ? 'cube-outline'
                      : 'sparkles-outline'
                  }
                  size={20}
                  color={FigmaColors.primary}
                />
                <Text style={styles.toolName}>{tool.name}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Card 4: Step-by-Step Guided Plan */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Step-by-Step Guided Plan</Text>

          <View style={styles.stepsContainer}>
            {steps.map((step, idx) => (
              <View key={step.id} style={styles.stepBlock}>
                {idx > 0 && <View style={styles.stepSeparator} />}

                <View style={styles.stepHeaderRow}>
                  {/* Interactive Checkbox */}
                  <Pressable
                    onPress={() => toggleStepCheckbox(step.id)}
                    style={[styles.checkbox, step.completed && styles.checkboxChecked]}
                    hitSlop={8}
                  >
                    {step.completed && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                  </Pressable>

                  {/* Step Title & Trigger */}
                  <View style={styles.stepTitleContainer}>
                    <Text
                      style={[styles.stepItemTitle, step.completed && styles.stepItemTitleDone]}
                    >
                      {step.title}
                    </Text>

                    {step.detail && (
                      <Pressable
                        onPress={() => toggleStepExpand(step.id)}
                        style={styles.showMoreToggle}
                      >
                        <Text style={styles.showMoreText}>
                          {step.expanded ? 'Show less' : 'Show more'}
                        </Text>
                        <Ionicons
                          name={step.expanded ? 'chevron-up' : 'chevron-down'}
                          size={14}
                          color={FigmaColors.primary}
                        />
                      </Pressable>
                    )}

                    {step.detail && step.expanded && (
                      <View style={styles.stepDetailCard}>
                        <Text style={styles.stepDetailText}>{step.detail}</Text>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Card 5: Safety & Cautions (Amber Warning Card) */}
        <View style={styles.cautionCard}>
          <View style={styles.cautionHeaderRow}>
            <Ionicons name="warning" size={22} color={FigmaColors.cautionAmber} />
            <Text style={styles.cautionTitle}>Safety & Cautions</Text>
          </View>

          <View style={styles.cautionBulletsList}>
            {safetyWarningsData.map((warning, idx) => (
              <Text key={`caution-${idx}`} style={styles.cautionBulletText}>
                • {warning}
              </Text>
            ))}
          </View>
        </View>

        {/* Card 6: If it didn't work (Troubleshooting Accordion) */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>If it didn't work</Text>

          {troubleshootingData.map((item, idx) => {
            const isOpen = !!openTroubles[idx];
            return (
              <View key={`trouble-${idx}`}>
                {idx > 0 && <View style={styles.troubleDivider} />}
                <Pressable
                  onPress={() => toggleTrouble(idx)}
                  style={styles.troubleHeader}
                >
                  <Text style={styles.troubleHeaderText}>{item.question}</Text>
                  <Ionicons
                    name={isOpen ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={FigmaColors.textSecondary}
                  />
                </Pressable>
                {isOpen && (
                  <View style={styles.troubleContent}>
                    <Text style={styles.troubleBodyText}>{item.answer}</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* Card 7: Related Guides (YouTube Links) */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Related Guides (YouTube Links)</Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.videoScroll}>
            {RELATED_VIDEOS.map((vid) => (
              <Pressable
                key={vid.id}
                onPress={() => showToast(`Playing guide: ${vid.title}`)}
                style={({ pressed }) => [styles.videoCard, pressed && styles.pressed]}
              >
                <View style={[styles.videoThumbnailPlaceholder, { backgroundColor: vid.iconBg }]}>
                  <Ionicons name="play-circle" size={36} color="#FFFFFF" />
                  <Text style={styles.videoDuration}>{vid.duration}</Text>
                </View>
                <Text style={styles.videoCardTitle} numberOfLines={2}>
                  {vid.title}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Bottom CTA to Save */}
        <Pressable
          onPress={handleSaveToggle}
          style={({ pressed }) => [styles.bottomActionSaveButton, pressed && styles.pressed]}
        >
          <Ionicons
            name={isSaved ? 'bookmark' : 'bookmark-outline'}
            size={18}
            color="#FFFFFF"
            style={{ marginRight: 8 }}
          />
          <Text style={styles.bottomActionSaveText}>
            {isSaved ? 'Saved to Your Save List' : 'Save Solution to Save List'}
          </Text>
        </Pressable>
      </ScrollView>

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
  headerTitleContainer: {
    flex: 1,
    marginLeft: 12,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: FigmaColors.text,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 12,
    color: FigmaColors.textSecondary,
    marginTop: 2,
  },
  actionSuite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  headerIconButtonSaved: {
    backgroundColor: '#E0F2F1',
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: BottomTabInset + 40,
    gap: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
      },
      android: {
        elevation: 2,
        borderWidth: 1,
        borderColor: '#E8EEEE',
      },
    }),
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  demoTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  demoTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F766E',
  },
  cardSectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: FigmaColors.text,
    marginBottom: 12,
    letterSpacing: -0.2,
  },
  problemText: {
    fontSize: 14,
    color: FigmaColors.textSecondary,
    lineHeight: 22,
  },
  attachedImageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFA',
    borderRadius: 16,
    padding: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#E2EBEA',
  },
  attachedThumbnail: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    marginRight: 12,
  },
  attachedImageTextContainer: {
    flex: 1,
  },
  attachedImageTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: FigmaColors.text,
    marginBottom: 2,
  },
  attachedImageSubtitle: {
    fontSize: 11,
    color: FigmaColors.textSecondary,
  },
  problemTagsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  lockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FigmaColors.primary,
    borderRadius: 14,
    paddingVertical: 5,
    paddingHorizontal: 12,
  },
  lockBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  causeHeadlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  causeHighlightText: {
    fontSize: 15,
    fontWeight: '700',
    color: FigmaColors.text,
    flex: 1,
  },
  expandLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
  },
  expandLinkText: {
    fontSize: 13,
    color: FigmaColors.primary,
    fontWeight: '700',
  },
  whyExpandedBox: {
    backgroundColor: '#F8FAFA',
    borderRadius: 14,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  whyExpandedText: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    lineHeight: 19,
  },
  toolsList: {
    gap: 12,
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  toolName: {
    fontSize: 14,
    color: FigmaColors.text,
    fontWeight: '500',
  },
  stepsContainer: {
    gap: 12,
  },
  stepBlock: {
    gap: 12,
  },
  stepSeparator: {
    height: 1,
    backgroundColor: '#F0F4F4',
    marginBottom: 4,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#CFD8DC',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxChecked: {
    backgroundColor: FigmaColors.primary,
    borderColor: FigmaColors.primary,
  },
  stepTitleContainer: {
    flex: 1,
  },
  stepItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: FigmaColors.text,
    lineHeight: 20,
  },
  stepItemTitleDone: {
    textDecorationLine: 'line-through',
    color: FigmaColors.textMuted,
  },
  showMoreToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  showMoreText: {
    fontSize: 12,
    fontWeight: '700',
    color: FigmaColors.primary,
  },
  stepDetailCard: {
    backgroundColor: '#F3F9F8',
    borderRadius: 14,
    padding: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#D4ECE8',
  },
  stepDetailText: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    lineHeight: 19,
  },
  cautionCard: {
    backgroundColor: FigmaColors.cautionBg,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    gap: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#D97706',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  cautionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cautionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: FigmaColors.cautionText,
  },
  cautionBulletsList: {
    gap: 6,
  },
  cautionBulletText: {
    fontSize: 13,
    color: FigmaColors.cautionText,
    lineHeight: 19,
    fontWeight: '500',
  },
  troubleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  troubleHeaderText: {
    fontSize: 14,
    fontWeight: '700',
    color: FigmaColors.text,
    flex: 1,
  },
  troubleContent: {
    backgroundColor: '#F8FAFA',
    borderRadius: 12,
    padding: 12,
    marginTop: 4,
    marginBottom: 8,
  },
  troubleBodyText: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    lineHeight: 19,
  },
  troubleDivider: {
    height: 1,
    backgroundColor: '#F0F4F4',
    marginVertical: 4,
  },
  videoScroll: {
    marginTop: 4,
    marginHorizontal: -4,
  },
  videoCard: {
    width: 170,
    marginRight: 14,
    gap: 8,
  },
  videoThumbnailPlaceholder: {
    width: 170,
    height: 105,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  videoDuration: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.7)',
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 6,
  },
  videoCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: FigmaColors.text,
    lineHeight: 17,
  },
  bottomActionSaveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FigmaColors.primary,
    borderRadius: 18,
    height: 52,
    marginVertical: 8,
    ...Shadows.raisedButton,
  },
  bottomActionSaveText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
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
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
