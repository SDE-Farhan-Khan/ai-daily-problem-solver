import AccordionCollapse from '@/components/accordion-collapse';
import ScalePressable from '@/components/scale-pressable';
import {
  getCachedReducedMotion,
  MOTION,
  subscribeReducedMotion,
  useSharedReducedMotionRef,
} from '@/constants/motion';
import { BottomTabInset, FigmaColors, Shadows } from '@/constants/theme';
import { getConversationById } from '@/services/history-service';
import { resolveReadableImageUri } from '@/services/image-persistence-service';
import { exportSolutionToPdf, shareSolutionText } from '@/services/pdf-export-service';
import {
  isSolutionSaved,
  removeSavedSolution,
  saveSolution,
  updateSavedSolutionSteps,
} from '@/services/saved-solutions-service';
import { SolutionResponse, StepItem } from '@/services/solution-service';
import {
  getLatestImageUri,
  getLatestSolution,
  setLatestSolution,
  updateActiveSolutionSteps,
} from '@/services/solution-store';
import { Ionicons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface AnimatedStepCheckboxProps {
  completed: boolean;
  onPress: () => void;
}

function AnimatedStepCheckbox({ completed, onPress }: AnimatedStepCheckboxProps) {
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const animRef = useRef<Animated.CompositeAnimation | null>(null);
  const reduceMotionRef = useSharedReducedMotionRef();
  const prevCompletedRef = useRef(completed);

  useEffect(() => {
    if (prevCompletedRef.current === completed) return;
    prevCompletedRef.current = completed;

    animRef.current?.stop();
    if (reduceMotionRef.current) {
      scaleAnim.setValue(1);
      return;
    }

    const anim = Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: completed ? 0.86 : 0.92,
        duration: 65,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: completed ? 1.08 : 1,
        duration: 90,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      ...(completed
        ? [
            Animated.timing(scaleAnim, {
              toValue: 1,
              duration: 75,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
          ]
        : []),
    ]);
    animRef.current = anim;
    anim.start();
  }, [completed, reduceMotionRef, scaleAnim]);

  useEffect(() => {
    return () => {
      animRef.current?.stop();
      animRef.current = null;
    };
  }, []);

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <Pressable
        onPress={onPress}
        style={[styles.checkbox, completed && styles.checkboxChecked]}
        hitSlop={8}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: completed }}
      >
        {completed && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
      </Pressable>
    </Animated.View>
  );
}

interface VideoSearchItem {
  id: string;
  query: string;
  title: string;
  badgeText: string;
  iconBg: string;
}

function cleanProblemForSearch(rawPrompt: string): string {
  let cleaned = rawPrompt.trim();
  cleaned = cleaned.replace(
    /^(how to|how do i|how can i|what is the best way to|ways to|guide to|please help me with|help me with|help me|how can we|can you tell me how to)\s+/i,
    ''
  );
  cleaned = cleaned.replace(/[?.!]+$/, '').trim();
  if (cleaned.length > 0) {
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  return cleaned;
}

function formatSearchTitle(cleanTopic: string): string {
  const lower = cleanTopic.toLowerCase();
  if (
    lower.startsWith('fix') ||
    lower.startsWith('clean') ||
    lower.startsWith('remove') ||
    lower.startsWith('repair') ||
    lower.startsWith('install') ||
    lower.startsWith('replace')
  ) {
    return `How to ${cleanTopic}`;
  }
  return `${cleanTopic} Guide`;
}

function generateVideoSearches(
  problemPrompt: string,
  tools: { name: string }[],
  likelyCause?: { title: string; explanation?: string }
): VideoSearchItem[] {
  const cleanTopic = cleanProblemForSearch(problemPrompt);
  if (!cleanTopic) return [];

  const items: VideoSearchItem[] = [];

  // Card 1: Primary topic tutorial / demonstration
  items.push({
    id: 'vid-search-1',
    title: formatSearchTitle(cleanTopic),
    query: `how to ${cleanTopic} tutorial`,
    badgeText: 'Search',
    iconBg: '#1E293B',
  });

  // Card 2: Method with prominent tool/material or likely cause
  const firstTool = tools.length > 0 ? tools[0]?.name?.trim() : null;
  if (firstTool) {
    const simpleTool = firstTool.replace(/\(.*?\)/g, '').trim();
    items.push({
      id: 'vid-search-2',
      title: `Using ${simpleTool} Method`,
      query: `${cleanTopic} with ${simpleTool}`,
      badgeText: 'Search',
      iconBg: '#0F766E',
    });
  } else if (likelyCause?.title) {
    items.push({
      id: 'vid-search-2',
      title: `${likelyCause.title} Fix`,
      query: `${likelyCause.title} repair guide`,
      badgeText: 'Search',
      iconBg: '#0F766E',
    });
  } else {
    items.push({
      id: 'vid-search-2',
      title: `Step-by-Step ${cleanTopic}`,
      query: `how to ${cleanTopic} step by step`,
      badgeText: 'Search',
      iconBg: '#0F766E',
    });
  }

  // Card 3: Tips, demonstration & walkthrough
  items.push({
    id: 'vid-search-3',
    title: 'Tips & Demonstration Walkthrough',
    query: `${cleanTopic} tips demonstration`,
    badgeText: 'Search',
    iconBg: '#B45309',
  });

  return items;
}

const INITIAL_FALLBACK_STEPS: StepItem[] = [
  {
    id: 's1',
    title: 'Review the problem details',
    detail: 'Carefully assess the situation before taking any action.',
    completed: false,
    expanded: true,
  },
];

export default function ResultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    prompt?: string;
    category?: string;
    solutionId?: string;
    attachedImage?: string;
  }>();
  const [loadedSolution, setLoadedSolution] = useState<SolutionResponse | null>(() =>
    getLatestSolution()
  );
  const activeSolution = loadedSolution || getLatestSolution();

  // Restore persisted solution from Firestore when reopened by solutionId (History / Save List / reload)
  // without regenerating Gemini responses or calling Tavily
  useEffect(() => {
    const requestedId = params.solutionId;
    if (!requestedId) return;
    if (activeSolution?.requestId === requestedId) return;

    let cancelled = false;
    getConversationById(requestedId)
      .then((persisted) => {
        if (!cancelled && persisted) {
          setLatestSolution(persisted);
          setLoadedSolution(persisted);
        }
      })
      .catch((err) => {
        console.warn('[ResultScreen] Persisted solution restore notice:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [params.solutionId, activeSolution?.requestId]);
  // Priority order for displaying attached reference photo:
  // 1. Pristine persistent local file URI from store or active solution (e.g. file:///... or content://...)
  // 2. Route parameter (repaired if single-decoded)
  // 3. In-memory data URI fallback
  const storeImage = getLatestImageUri();
  const solutionImage = activeSolution?.attachedImageUri;
  const routeImage = params.attachedImage || null;

  const candidateImageUri =
    (storeImage && !storeImage.startsWith('data:') ? storeImage : null) ||
    (solutionImage && !solutionImage.startsWith('data:') ? solutionImage : null) ||
    (routeImage && !routeImage.startsWith('data:') ? routeImage : null) ||
    storeImage ||
    solutionImage ||
    routeImage ||
    null;

  const [attachedImageUri, setAttachedImageUri] = useState<string | null>(candidateImageUri);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setImageLoadFailed(false);

    resolveReadableImageUri([storeImage, solutionImage, routeImage])
      .then((resolved) => {
        if (!cancelled) {
          setAttachedImageUri(resolved);
          setImageLoadFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAttachedImageUri(candidateImageUri);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [storeImage, solutionImage, routeImage, candidateImageUri]);

  const initialStepsData = useMemo(() => {
    if (activeSolution) {
      return activeSolution.steps || [];
    }
    return INITIAL_FALLBACK_STEPS;
  }, [activeSolution]);

  const [steps, setSteps] = useState<StepItem[]>(initialStepsData);

  useEffect(() => {
    if (activeSolution?.steps) {
      setSteps(activeSolution.steps);
    } else if (!activeSolution) {
      setSteps(INITIAL_FALLBACK_STEPS);
    } else {
      setSteps([]);
    }
  }, [activeSolution]);

  const targetSolutionId = activeSolution?.requestId || params.solutionId;

  useEffect(() => {
    if (!targetSolutionId) return;
    isSolutionSaved(targetSolutionId)
      .then((saved) => setIsSaved(saved))
      .catch((err) => console.warn('[ResultScreen] Check saved error:', err));
  }, [targetSolutionId]);
  const [isWhyExpanded, setIsWhyExpanded] = useState(false);
  const [openTroubles, setOpenTroubles] = useState<Record<number, boolean>>({});
  const [isSaved, setIsSaved] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const exportInFlightRef = useRef(false);
  const shareInFlightRef = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const problemPrompt =
    activeSolution?.originalQuestion ||
    params.prompt ||
    'Here is the response to your problem.';

  const activeTone = activeSolution?.responseLevel || 'Simple';
  const activeFormat = activeSolution?.outputFormat || 'Steps';
  const responseType = activeSolution?.responseType || 'how_to';
  const isDemoResponse = activeSolution?.isDemo ?? false;

  const isExplanationOrConceptual =
    responseType === 'explanation' || responseType === 'comparison';

  const headerTitle = isExplanationOrConceptual ? 'Your Answer' : "Here's Your Plan";
  const hasPhoto = Boolean(attachedImageUri || activeSolution?.hasAttachedImage);
  const headerSubtitle = hasPhoto
    ? 'Based on your prompt & photo.'
    : 'Based on your prompt.';

  const questionCardTitle = isExplanationOrConceptual ? 'Your Question' : 'Your Problem';

  // Adaptive data fields
  const directAnswer =
    activeSolution?.directAnswer || activeSolution?.solutionSummary;
  const keyPointsData = activeSolution?.keyPoints || [];
  const likelyCause = activeSolution?.likelyCause;
  const hasLikelyCause = Boolean(likelyCause?.title && likelyCause?.explanation);
  const toolsData = activeSolution?.toolsAndMaterials || [];
  const hasTools = toolsData.length > 0;
  const hasSteps = steps && steps.length > 0;
  const safetyWarningsData = activeSolution?.safetyWarnings || [];
  const hasSafetyWarnings = safetyWarningsData.length > 0;
  const troubleshootingData = activeSolution?.troubleshooting || [];
  const hasTroubleshooting = troubleshootingData.length > 0;

  // Preserved Phase 4.1: One-time native-driver entrance animation for Card 2 (Direct Answer),
  // extended with subtle staggered entrances (50ms spacing) for the next visible top sections only.
  const [answerCardOpacity] = useState(() => new Animated.Value(0));
  const [answerCardTranslateY] = useState(() => new Animated.Value(12));
  const [secondaryAnims] = useState(() =>
    [0, 1, 2].map(() => ({
      opacity: new Animated.Value(1),
      translateY: new Animated.Value(0),
    }))
  );
  const animatedAnswerKeyRef = useRef<string | null>(null);
  const answerEntranceAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const reduceMotionRef = useRef(getCachedReducedMotion());

  useEffect(() => {
    const snapSectionsVisible = () => {
      answerEntranceAnimRef.current?.stop();
      answerEntranceAnimRef.current = null;
      answerCardOpacity.setValue(1);
      answerCardTranslateY.setValue(0);
      secondaryAnims.forEach((slot) => {
        slot.opacity.setValue(1);
        slot.translateY.setValue(0);
      });
    };

    reduceMotionRef.current = getCachedReducedMotion();
    if (reduceMotionRef.current) {
      snapSectionsVisible();
    }

    const unsubscribe = subscribeReducedMotion((enabled) => {
      reduceMotionRef.current = enabled;
      if (enabled) {
        snapSectionsVisible();
      }
    });

    return () => {
      unsubscribe();
      answerEntranceAnimRef.current?.stop();
      answerEntranceAnimRef.current = null;
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [answerCardOpacity, answerCardTranslateY, secondaryAnims]);

  const answerAnimationKey = directAnswer
    ? activeSolution?.requestId || params.solutionId || directAnswer
    : null;

  useEffect(() => {
    if (!answerAnimationKey) {
      secondaryAnims.forEach((slot) => {
        slot.opacity.setValue(1);
        slot.translateY.setValue(0);
      });
      return;
    }
    if (animatedAnswerKeyRef.current === answerAnimationKey) {
      return;
    }

    animatedAnswerKeyRef.current = answerAnimationKey;
    answerEntranceAnimRef.current?.stop();
    answerEntranceAnimRef.current = null;

    if (reduceMotionRef.current) {
      answerCardOpacity.setValue(1);
      answerCardTranslateY.setValue(0);
      secondaryAnims.forEach((slot) => {
        slot.opacity.setValue(1);
        slot.translateY.setValue(0);
      });
      return;
    }

    // Phase 4.1 preserved exact start values for Card 2 (Direct Answer)
    answerCardOpacity.setValue(0);
    answerCardTranslateY.setValue(12);
    secondaryAnims.forEach((slot) => {
      slot.opacity.setValue(0);
      slot.translateY.setValue(10);
    });

    const card2Entrance = Animated.parallel([
      Animated.timing(answerCardOpacity, {
        toValue: 1,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(answerCardTranslateY, {
        toValue: 0,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    const secondaryEntrances = secondaryAnims.map((slot, index) =>
      Animated.sequence([
        Animated.delay(MOTION.cardStagger * (index + 1)),
        Animated.parallel([
          Animated.timing(slot.opacity, {
            toValue: 1,
            duration: MOTION.cardEntrance,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(slot.translateY, {
            toValue: 0,
            duration: MOTION.cardEntrance,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ])
    );

    const anim = Animated.parallel([card2Entrance, ...secondaryEntrances]);

    answerEntranceAnimRef.current = anim;
    anim.start(({ finished }) => {
      if (finished && answerEntranceAnimRef.current === anim) {
        answerEntranceAnimRef.current = null;
      }
    });
  }, [answerAnimationKey, answerCardOpacity, answerCardTranslateY, secondaryAnims]);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2500);
  };

  const toggleTrouble = (idx: number) => {
    setOpenTroubles((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleStepCheckbox = (id: string) => {
    const updated = steps.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s));
    setSteps(updated);
    updateActiveSolutionSteps(updated);

    if (isSaved && activeSolution?.requestId) {
      updateSavedSolutionSteps(activeSolution.requestId, updated).catch((err) => {
        console.warn('[ResultScreen] Persist step progress error:', err);
      });
    }
  };

  const toggleStepExpand = (id: string) => {
    setSteps((prev) =>
      prev.map((s) => (s.id === id ? { ...s, expanded: !s.expanded } : s))
    );
  };

  const handleSaveToggle = async () => {
    const solutionToSave = activeSolution || getLatestSolution();
    if (!solutionToSave) {
      showToast('No solution available to save');
      return;
    }

    if (!isSaved) {
      setIsSaved(true);
      showToast('Save Successfully');
      try {
        await saveSolution(solutionToSave, steps);
      } catch (err: any) {
        console.warn('[ResultScreen] Save error:', err?.message || err);
        setIsSaved(false);
        showToast(err?.message || 'Unable to save solution. Please try again.');
      }
    } else {
      setIsSaved(false);
      showToast('Removed from Saved');
      try {
        await removeSavedSolution(solutionToSave.requestId);
      } catch (err: any) {
        console.warn('[ResultScreen] Remove error:', err?.message || err);
        setIsSaved(true);
        showToast('Unable to remove solution.');
      }
    }
  };

  const handleExportPdf = async () => {
    if (exportInFlightRef.current) {
      return;
    }

    const solutionToExport = activeSolution || getLatestSolution();
    if (!solutionToExport) {
      showToast('No solution available to export as PDF');
      return;
    }

    exportInFlightRef.current = true;
    setIsExportingPdf(true);

    try {
      const result = await exportSolutionToPdf(solutionToExport, {
        liveSteps: steps,
      });

      if (result.status !== 'busy') {
        showToast(result.message);
      }
    } catch (err: any) {
      const errorMsg =
        err?.message || 'Unable to generate PDF right now. Please try again.';
      console.warn('[ResultScreen] PDF export error:', errorMsg);
      if (Platform.OS === 'web') {
        showToast(errorMsg);
      } else {
        Alert.alert('PDF Export Failed', errorMsg, [{ text: 'OK' }]);
      }
    } finally {
      exportInFlightRef.current = false;
      setIsExportingPdf(false);
    }
  };

  const handleShare = async () => {
    if (shareInFlightRef.current) {
      return;
    }

    const solutionToShare = activeSolution || getLatestSolution();
    if (!solutionToShare) {
      showToast('No solution available to share');
      return;
    }

    shareInFlightRef.current = true;
    setIsSharing(true);

    try {
      const result = await shareSolutionText(solutionToShare, {
        liveSteps: steps,
      });

      if (result.status === 'copied') {
        showToast(result.message);
      }
    } catch (err: any) {
      const errorMsg =
        err?.message || 'Unable to share this solution right now. Please try again.';
      console.warn('[ResultScreen] Share error:', errorMsg);
      showToast(errorMsg);
    } finally {
      shareInFlightRef.current = false;
      setIsSharing(false);
    }
  };

  const userExplicitlyWantsVideos = useMemo(() => {
    return /\b(video|videos|watch|tutorial|tutorials|youtube|demonstration|visual guide)\b/i.test(
      problemPrompt
    );
  }, [problemPrompt]);

  const showRelatedVideos = useMemo(() => {
    // If user explicitly asks for video or tutorial, always show
    if (userExplicitlyWantsVideos) {
      return true;
    }
    // Conceptual / explanatory definitions omit video suggestions unless explicitly requested
    if (isExplanationOrConceptual) {
      return false;
    }
    // Practical tasks, how-tos, or troubleshooting where steps or tools exist
    const isPracticalTask =
      responseType === 'how_to' ||
      responseType === 'troubleshooting' ||
      hasSteps ||
      hasTools;

    return isPracticalTask;
  }, [
    userExplicitlyWantsVideos,
    isExplanationOrConceptual,
    responseType,
    hasSteps,
    hasTools,
  ]);

  const videoSearches = useMemo(() => {
    if (!showRelatedVideos) return [];
    return generateVideoSearches(problemPrompt, toolsData, likelyCause);
  }, [showRelatedVideos, problemPrompt, toolsData, likelyCause]);

  const handleOpenYouTubeSearch = async (query: string) => {
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    try {
      await Linking.openURL(searchUrl);
    } catch (err) {
      console.warn('[ResultScreen] Linking.openURL error:', err);
      showToast('Unable to open YouTube search');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Top Header & Action Suite */}
      <View style={styles.header}>
        <ScalePressable
          scaleTo={0.92}
          cooldownMs={350}
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.navigate('/ask-ai');
            }
          }}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressedOpacity]}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={24} color={FigmaColors.text} />
        </ScalePressable>

        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>{headerTitle}</Text>
          <Text style={styles.headerSubtitle}>{headerSubtitle}</Text>
        </View>

        {/* Action Suite (Checkmark/Save, PDF, Share) */}
        <View style={styles.actionSuite}>
          <ScalePressable
            scaleTo={0.92}
            onPress={handleSaveToggle}
            style={({ pressed }) => [
              styles.headerIconButton,
              isSaved && styles.headerIconButtonSaved,
              pressed && styles.pressedOpacity,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Save plan"
          >
            <Ionicons
              name={isSaved ? 'checkmark-circle' : 'checkmark-circle-outline'}
              size={24}
              color={isSaved ? FigmaColors.primary : FigmaColors.text}
            />
          </ScalePressable>

          <ScalePressable
            scaleTo={0.92}
            onPress={handleExportPdf}
            disabled={isExportingPdf}
            style={({ pressed }) => [
              styles.headerIconButton,
              isExportingPdf && styles.headerIconButtonBusy,
              pressed && styles.pressedOpacity,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Export PDF"
            accessibilityState={{ busy: isExportingPdf, disabled: isExportingPdf }}
          >
            {isExportingPdf ? (
              <ActivityIndicator size="small" color={FigmaColors.primary} />
            ) : (
              <Ionicons name="document-text-outline" size={24} color={FigmaColors.text} />
            )}
          </ScalePressable>

          <ScalePressable
            scaleTo={0.92}
            onPress={handleShare}
            disabled={isSharing}
            style={({ pressed }) => [
              styles.headerIconButton,
              isSharing && styles.headerIconButtonBusy,
              pressed && styles.pressedOpacity,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Share plan"
            accessibilityState={{ busy: isSharing, disabled: isSharing }}
          >
            <Ionicons name="share-outline" size={22} color={FigmaColors.text} />
          </ScalePressable>
        </View>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Card 1: Your Problem / Question */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardSectionTitle}>{questionCardTitle}</Text>
            {isDemoResponse && (
              <View style={styles.demoTag}>
                <Ionicons name="flask-outline" size={12} color="#0D9488" style={{ marginRight: 4 }} />
                <Text style={styles.demoTagText}>Demo Backend</Text>
              </View>
            )}
          </View>
          <Text style={styles.problemText}>{problemPrompt}</Text>

          {(attachedImageUri || activeSolution?.hasAttachedImage) && (
            <View style={styles.attachedImageContainer}>
              {attachedImageUri && !imageLoadFailed ? (
                <ExpoImage
                  source={{ uri: attachedImageUri }}
                  style={styles.attachedThumbnail}
                  contentFit="cover"
                  transition={150}
                  onError={() => {
                    console.warn('[ResultScreen] Attached image preview failed to load');
                    setImageLoadFailed(true);
                  }}
                />
              ) : (
                <View style={[styles.attachedThumbnail, styles.attachedThumbnailFallback]}>
                  <Ionicons name="image-outline" size={24} color={FigmaColors.primary} />
                </View>
              )}
              <View style={styles.attachedImageTextContainer}>
                <Text style={styles.attachedImageTitle}>Attached Reference Photo</Text>
                <Text style={styles.attachedImageSubtitle}>
                  {attachedImageUri && !imageLoadFailed
                    ? 'Captured for problem diagnosis'
                    : 'Photo analyzed by AI (local preview unavailable)'}
                </Text>
              </View>
            </View>
          )}

          <View style={styles.problemTagsRow}>
            {activeSolution?.isInternetSearch && (
              <View style={[styles.lockBadge, styles.webVerifiedBadge]}>
                <Ionicons name="globe" size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
                <Text style={styles.lockBadgeText}>Web Sources</Text>
              </View>
            )}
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

        {/* Card 2: Prominent Direct Answer (Always rendered first) */}
        {directAnswer && (
          <Animated.View
            style={[
              styles.card,
              {
                opacity: answerCardOpacity,
                transform: [{ translateY: answerCardTranslateY }],
              },
            ]}
          >
            <Text style={styles.cardSectionTitle}>
              {isExplanationOrConceptual ? 'Overview & Definition' : 'Direct Answer'}
            </Text>
            <Text style={styles.directAnswerText}>{directAnswer}</Text>
          </Animated.View>
        )}

        {/* Card 3: Key Highlights / Takeaways (For conceptual or explanatory responses) */}
        {keyPointsData.length > 0 && (
          <Animated.View
            style={[
              styles.card,
              {
                opacity: secondaryAnims[0].opacity,
                transform: [{ translateY: secondaryAnims[0].translateY }],
              },
            ]}
          >
            <Text style={styles.cardSectionTitle}>Key Takeaways</Text>
            <View style={styles.keyPointsList}>
              {keyPointsData.map((point, idx) => (
                <View key={`kp-${idx}`} style={styles.keyPointRow}>
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={18}
                    color={FigmaColors.primary}
                    style={{ marginTop: 2 }}
                  />
                  <Text style={styles.keyPointText}>{point}</Text>
                </View>
              ))}
            </View>
          </Animated.View>
        )}

        {/* Card 4: Most likely cause (Conditional: troubleshooting / how-to) */}
        {hasLikelyCause && likelyCause && (
          <Animated.View
            style={[
              styles.card,
              {
                opacity: secondaryAnims[0].opacity,
                transform: [{ translateY: secondaryAnims[0].translateY }],
              },
            ]}
          >
            <Text style={styles.cardSectionTitle}>Most likely cause</Text>
            <View style={styles.causeHeadlineRow}>
              <Ionicons name="water" size={22} color="#38BDF8" style={{ marginRight: 8 }} />
              <Text style={styles.causeHighlightText}>{likelyCause.title}</Text>
            </View>

            <Pressable
              onPress={() => setIsWhyExpanded((prev) => !prev)}
              style={styles.expandLinkRow}
            >
              <Text style={styles.expandLinkText}>Why this happens</Text>
              <Ionicons
                name={isWhyExpanded ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={FigmaColors.primary}
              />
            </Pressable>

            <AccordionCollapse expanded={isWhyExpanded} duration={MOTION.accordion}>
              <View style={styles.whyExpandedBox}>
                <Text style={styles.whyExpandedText}>{likelyCause.explanation}</Text>
              </View>
            </AccordionCollapse>
          </Animated.View>
        )}

        {/* Card 5: Tools & Materials (Conditional: only when items are needed) */}
        {hasTools && (
          <Animated.View
            style={[
              styles.card,
              {
                opacity: secondaryAnims[1].opacity,
                transform: [{ translateY: secondaryAnims[1].translateY }],
              },
            ]}
          >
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
          </Animated.View>
        )}

        {/* Card 6: Step-by-Step Guided Plan (Conditional: only when steps exist) */}
        {hasSteps && (
          <Animated.View
            style={[
              styles.card,
              {
                opacity: secondaryAnims[2].opacity,
                transform: [{ translateY: secondaryAnims[2].translateY }],
              },
            ]}
          >
            <Text style={styles.cardSectionTitle}>
              {activeFormat === 'Checklist' ? 'Action Checklist' : 'Step-by-Step Guided Plan'}
            </Text>

            <View style={styles.stepsContainer}>
              {steps.map((step, idx) => (
                <View key={step.id} style={styles.stepBlock}>
                  {idx > 0 && <View style={styles.stepSeparator} />}

                  <View style={styles.stepHeaderRow}>
                    {/* Interactive Checkbox with crisp spring pop */}
                    <AnimatedStepCheckbox
                      completed={step.completed}
                      onPress={() => toggleStepCheckbox(step.id)}
                    />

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

                      {step.detail && (
                        <AccordionCollapse expanded={Boolean(step.expanded)} duration={MOTION.accordion}>
                          <View style={styles.stepDetailCard}>
                            <Text style={styles.stepDetailText}>{step.detail}</Text>
                          </View>
                        </AccordionCollapse>
                      )}
                    </View>
                  </View>
                </View>
              ))}
            </View>
          </Animated.View>
        )}

        {/* Card 7: Safety & Cautions (Conditional: only when real hazards exist) */}
        {hasSafetyWarnings && (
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
        )}

        {/* Card 8: If it didn't work (Conditional: troubleshooting items) */}
        {hasTroubleshooting && (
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
                  <AccordionCollapse expanded={isOpen} duration={MOTION.accordion}>
                    <View style={styles.troubleContent}>
                      <Text style={styles.troubleBodyText}>{item.answer}</Text>
                    </View>
                  </AccordionCollapse>
                </View>
              );
            })}
          </View>
        )}

        {/* Card 9: Watch Related Videos (Conditional for practical how-tos / tasks) */}
        {showRelatedVideos && videoSearches.length > 0 && (
          <View style={styles.card}>
            <View style={styles.videoHeaderRow}>
              <Text style={styles.cardSectionTitle}>Watch Related Videos</Text>
              <View style={styles.youtubeTag}>
                <Ionicons name="logo-youtube" size={13} color="#DC2626" />
                <Text style={styles.youtubeTagText}>YouTube</Text>
              </View>
            </View>
            <Text style={styles.videoSectionSubtitle}>
              Tap any topic to search video walkthroughs and demonstrations:
            </Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.videoScroll}>
              {videoSearches.map((item) => (
                <ScalePressable
                  key={item.id}
                  scaleTo={0.97}
                  cooldownMs={400}
                  onPress={() => handleOpenYouTubeSearch(item.query)}
                  style={({ pressed }) => [styles.videoCard, pressed && styles.pressedOpacity]}
                  accessibilityRole="button"
                  accessibilityLabel={`Search YouTube for ${item.title}`}
                >
                  <View style={[styles.videoThumbnailPlaceholder, { backgroundColor: item.iconBg }]}>
                    <Ionicons name="play-circle" size={36} color="#FFFFFF" />
                    <Text style={styles.videoDuration}>{item.badgeText}</Text>
                  </View>
                  <Text style={styles.videoCardTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.videoCardSubtext} numberOfLines={1}>
                    Search YouTube ↗
                  </Text>
                </ScalePressable>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Card: Web Sources & Citations (When Live Search was used) */}
        {activeSolution?.webSources && activeSolution.webSources.length > 0 && (
          <View style={styles.card}>
            <View style={styles.webSourcesHeaderRow}>
              <Ionicons name="globe-outline" size={20} color={FigmaColors.primary} style={{ marginRight: 8 }} />
              <Text style={styles.cardSectionTitle}>Web Sources & Citations</Text>
            </View>
            <Text style={styles.webSourcesSubtitle}>
              Sources found through live web search. Tap to read the original articles.
            </Text>
            <View style={styles.webSourcesList}>
              {activeSolution.webSources.map((source, idx) => (
                <ScalePressable
                  key={`web-source-${idx}`}
                  scaleTo={0.98}
                  cooldownMs={400}
                  onPress={() => {
                    if (source.url) {
                      Linking.openURL(source.url).catch((err) =>
                        console.warn('[Result] Could not open URL:', source.url, err)
                      );
                    }
                  }}
                  style={({ pressed }) => [styles.webSourceCard, pressed && styles.pressedOpacity]}
                  accessibilityRole="link"
                  accessibilityLabel={source.title}
                >
                  <View style={styles.webSourceIconCircle}>
                    <Ionicons name="open-outline" size={16} color={FigmaColors.primary} />
                  </View>
                  <View style={styles.webSourceTextContainer}>
                    <Text style={styles.webSourceTitle} numberOfLines={2}>
                      {source.title}
                    </Text>
                    <Text style={styles.webSourceUrl} numberOfLines={1}>
                      {source.url}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={FigmaColors.textMuted} />
                </ScalePressable>
              ))}
            </View>
          </View>
        )}

        {/* Bottom CTA to Save */}
        <ScalePressable
          scaleTo={0.97}
          onPress={handleSaveToggle}
          style={({ pressed }) => [styles.bottomActionSaveButton, pressed && styles.pressedOpacity]}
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
        </ScalePressable>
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
  headerIconButtonBusy: {
    opacity: 0.72,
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
  directAnswerText: {
    fontSize: 15,
    color: FigmaColors.text,
    lineHeight: 23,
    fontWeight: '500',
  },
  keyPointsList: {
    gap: 10,
  },
  keyPointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  keyPointText: {
    fontSize: 14,
    color: FigmaColors.text,
    lineHeight: 20,
    flex: 1,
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
  attachedThumbnailFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E6F4F1',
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
  webVerifiedBadge: {
    backgroundColor: '#0D9488',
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
  videoHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  youtubeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 4,
  },
  youtubeTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B91C1C',
  },
  videoSectionSubtitle: {
    fontSize: 12,
    color: FigmaColors.textSecondary,
    marginBottom: 10,
    lineHeight: 17,
  },
  videoScroll: {
    marginTop: 4,
    marginHorizontal: -4,
  },
  videoCard: {
    width: 170,
    marginRight: 14,
    gap: 6,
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
    backgroundColor: 'rgba(0,0,0,0.75)',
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
  videoCardSubtext: {
    fontSize: 11,
    fontWeight: '600',
    color: FigmaColors.primary,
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
  webSourcesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  webSourcesSubtitle: {
    fontSize: 12,
    color: FigmaColors.textSecondary,
    marginBottom: 12,
    lineHeight: 17,
  },
  webSourcesList: {
    gap: 10,
  },
  webSourceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFA',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2EBEA',
  },
  webSourceIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E6F4F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  webSourceTextContainer: {
    flex: 1,
    marginRight: 8,
  },
  webSourceTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: FigmaColors.text,
    lineHeight: 18,
    marginBottom: 2,
  },
  webSourceUrl: {
    fontSize: 11,
    color: FigmaColors.primary,
    fontWeight: '500',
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
  pressedOpacity: {
    opacity: 0.88,
  },
});
