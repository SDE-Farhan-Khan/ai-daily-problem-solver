import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  AccessibilityInfo,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Modal,
  Platform,
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Animated,
  Easing,
  Alert,
  UIManager,
  useWindowDimensions,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  useAudioRecorder,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import { FigmaColors, BottomTabInset, Shadows } from '@/constants/theme';
import CustomBottomTabBar from '@/components/custom-bottom-tab-bar';
import { transcribeAudioFile, WebSpeechRecognizer } from '@/services/voice-service';
import { useNetworkConnectivity } from '@/services/network-service';
import { setLatestImageUri } from '@/services/solution-store';
import { persistAttachedImage } from '@/services/image-persistence-service';
import PurchaseOptionsBottomSheet from '@/components/purchase-options-bottom-sheet';
import ScalePressable from '@/components/scale-pressable';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type ToneOption = 'Simple' | 'Detailed' | 'Expert';
type OutputOption = 'Steps' | 'Checklist' | 'Other';

interface AnimatedChoicePillProps {
  label: string;
  isSelected: boolean;
  reduceMotion: boolean;
  onPress: () => void;
}

function AnimatedChoicePill({
  label,
  isSelected,
  reduceMotion,
  onPress,
}: AnimatedChoicePillProps) {
  const [selectAnim] = useState(() => new Animated.Value(isSelected ? 1 : 0));
  const animRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    animRef.current?.stop();
    if (reduceMotion) {
      selectAnim.setValue(isSelected ? 1 : 0);
      return;
    }
    const anim = Animated.timing(selectAnim, {
      toValue: isSelected ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animRef.current = anim;
    anim.start();
    return () => {
      anim.stop();
    };
  }, [isSelected, reduceMotion, selectAnim]);

  const backgroundColor = selectAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#FFFFFF', '#1BAA9C'],
  });
  const borderColor = selectAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#DFE3E4', '#1BAA9C'],
  });

  return (
    <ScalePressable
      scaleTo={0.96}
      pressInDuration={90}
      pressOutDuration={150}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: isSelected, checked: isSelected }}
      accessibilityLabel={label}
    >
      <Animated.View
        style={[
          styles.choicePill,
          { backgroundColor, borderColor },
        ]}
      >
        <Text
          style={[
            styles.choicePillText,
            isSelected && styles.choicePillTextActive,
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </ScalePressable>
  );
}

const DEFAULT_PROMPT_PLACEHOLDER =
  "My Dishwasher leaves white spots on all my dishes and glasses. The spots are hard to remove and make everything look cloudy. I've tried...";

export function getCategoryPlaceholder(category?: string): string {
  const trimmed = (category || '').trim();
  const normalized = trimmed.toLowerCase();
  if (!normalized) {
    return DEFAULT_PROMPT_PLACEHOLDER;
  }
  if (normalized === 'fix household problems' || normalized === 'household') {
    return 'Describe your household problem here...';
  }
  if (normalized === 'fix tech issues' || normalized === 'tech') {
    return 'Describe your tech issue here...';
  }
  if (normalized === 'plan & cook meals' || normalized === 'cooking') {
    return 'What would you like to cook or plan?';
  }
  if (
    normalized === 'explore more' ||
    normalized === 'explore more...' ||
    normalized === 'explore'
  ) {
    return 'What would you like help with today?';
  }
  if (normalized === 'manage finances' || normalized === 'finance') {
    return 'Describe your budget or finance question here...';
  }
  return `Describe your ${normalized} question here...`;
}

export default function AskAIScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    initialPrompt?: string;
    initialCategory?: string;
    sheetSecondary?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isCompactWidth = windowWidth <= 340;
  const isCompactHeight = windowHeight < 700;
  const bottomClearance = BottomTabInset + Math.max(insets.bottom, 16) + 28;

  // State
  const [prompt, setPrompt] = useState('');
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [selectedTone, setSelectedTone] = useState<ToneOption>('Simple');
  const [selectedOutput, setSelectedOutput] = useState<OutputOption>('Steps');
  const [isOptionsExpanded, setIsOptionsExpanded] = useState(true);
  const [isInternetSearch, setIsInternetSearch] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  // Refs for stable focus, toast cleanup, and duplicate-submit protection
  const promptInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSubmitTimeRef = useRef(0);

  // Audio recorder for native Android / mobile
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const webSpeechRecognizer = useRef<WebSpeechRecognizer | null>(null);

  // Modals & Feedback
  const [isPhotoModalVisible, setIsPhotoModalVisible] = useState(false);
  const [isVoiceModalVisible, setIsVoiceModalVisible] = useState(false);
  const [isOfflineModalVisible, setIsOfflineModalVisible] = useState(false);
  const [isPurchaseModalVisible, setIsPurchaseModalVisible] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Built-in React Native Animated values (React Compiler safe)
  const [waveAnim] = useState(() => new Animated.Value(1));
  const [optionsChevronAnim] = useState(() => new Animated.Value(1));
  const [optionsOpacityAnim] = useState(() => new Animated.Value(1));
  const [webSearchColorAnim] = useState(() => new Animated.Value(0));
  const [photoPreviewAnim] = useState(() => new Animated.Value(0));

  // Track Android Reduce Motion & soft keyboard height cleanly
  useEffect(() => {
    let mounted = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) {
          setReduceMotion(Boolean(enabled));
        }
      })
      .catch(() => {});

    const motionSub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      if (mounted) {
        setReduceMotion(Boolean(enabled));
      }
    });

    const showEvent = Platform.OS === 'android' ? 'keyboardDidShow' : 'keyboardWillShow';
    const hideEvent = Platform.OS === 'android' ? 'keyboardDidHide' : 'keyboardWillHide';
    const kbShowSub = Keyboard.addListener(showEvent, (event) => {
      if (mounted) {
        setKeyboardHeight(event.endCoordinates?.height ?? 0);
      }
    });
    const kbHideSub = Keyboard.addListener(hideEvent, () => {
      if (mounted) {
        setKeyboardHeight(0);
      }
    });

    return () => {
      mounted = false;
      motionSub?.remove();
      kbShowSub.remove();
      kbHideSub.remove();
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  // Real-time network connectivity hook
  const { isOnline, isAirplaneMode, isVerifying, verifyConnection } = useNetworkConnectivity();

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2800);
  }, []);

  // If device loses connectivity while Web Search was on, safely turn it off
  useEffect(() => {
    if (!isOnline && isInternetSearch) {
      setIsInternetSearch(false);
      showToast('Device went offline. Live Web Search turned off.');
    }
  }, [isOnline, isInternetSearch, showToast]);

  // Smooth Web Search active-state color transition (180ms)
  useEffect(() => {
    if (reduceMotion) {
      webSearchColorAnim.setValue(isInternetSearch ? 1 : 0);
      return;
    }
    const anim = Animated.timing(webSearchColorAnim, {
      toValue: isInternetSearch ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [isInternetSearch, reduceMotion, webSearchColorAnim]);

  // Subtle fade-in (180ms) when an image preview is attached
  useEffect(() => {
    if (!attachedImage) {
      photoPreviewAnim.setValue(0);
      return;
    }
    if (reduceMotion) {
      photoPreviewAnim.setValue(1);
      return;
    }
    photoPreviewAnim.setValue(0);
    const anim = Animated.timing(photoPreviewAnim, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [attachedImage, reduceMotion, photoPreviewAnim]);

  const lastAppliedPromptRef = useRef<string | null>(null);
  const inputPlaceholder = getCategoryPlaceholder(params.initialCategory);

  useEffect(() => {
    const incomingPrompt = params.initialPrompt?.trim();
    if (incomingPrompt && incomingPrompt !== lastAppliedPromptRef.current) {
      lastAppliedPromptRef.current = incomingPrompt;
      setPrompt(params.initialPrompt!);
    } else if (!incomingPrompt) {
      lastAppliedPromptRef.current = null;
    }
  }, [params.initialPrompt]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      webSpeechRecognizer.current = new WebSpeechRecognizer(
        (text) => setLiveTranscript(text),
        (err) => console.warn('[AskAI] Web speech error:', err),
        () => setIsListening(false)
      );
    }
  }, []);

  useEffect(() => {
    if (isListening && !reduceMotion) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(waveAnim, { toValue: 1.4, duration: 400, useNativeDriver: true }),
          Animated.timing(waveAnim, { toValue: 0.8, duration: 400, useNativeDriver: true }),
          Animated.timing(waveAnim, { toValue: 1.1, duration: 300, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      waveAnim.setValue(1);
    }
  }, [isListening, reduceMotion, waveAnim]);

  const handleToggleOptions = useCallback(() => {
    const nextExpanded = !isOptionsExpanded;

    if (!reduceMotion) {
      LayoutAnimation.configureNext({
        duration: 220,
        create: {
          type: LayoutAnimation.Types.easeInEaseOut,
          property: LayoutAnimation.Properties.opacity,
        },
        update: {
          type: LayoutAnimation.Types.easeInEaseOut,
        },
        delete: {
          type: LayoutAnimation.Types.easeInEaseOut,
          property: LayoutAnimation.Properties.opacity,
        },
      });
    }

    setIsOptionsExpanded(nextExpanded);

    optionsChevronAnim.stopAnimation();
    optionsOpacityAnim.stopAnimation();

    if (reduceMotion) {
      optionsChevronAnim.setValue(nextExpanded ? 1 : 0);
      optionsOpacityAnim.setValue(nextExpanded ? 1 : 0);
      return;
    }

    Animated.parallel([
      Animated.timing(optionsChevronAnim, {
        toValue: nextExpanded ? 1 : 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(optionsOpacityAnim, {
        toValue: nextExpanded ? 1 : 0,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [isOptionsExpanded, reduceMotion, optionsChevronAnim, optionsOpacityAnim]);

  const handleClearPrompt = useCallback(() => {
    setPrompt('');
  }, []);

  const handleOpenCamera = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Camera Permission Required',
          'Camera access is required to capture photos of your problem. Please grant camera permission in your device settings.',
          [{ text: 'OK' }]
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const photoUri = await persistAttachedImage(result.assets[0].uri);
        setAttachedImage(photoUri);
        setLatestImageUri(photoUri);
        setIsPhotoModalVisible(false);
        showToast('Photo captured & attached');
      }
    } catch (err) {
      console.error('Camera error:', err);
      showToast('Could not open camera');
    }
  };

  const handleOpenGallery = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Gallery Permission Required',
          'Photo library access is required to select photos. Please grant gallery permission in your device settings.',
          [{ text: 'OK' }]
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const photoUri = await persistAttachedImage(result.assets[0].uri);
        setAttachedImage(photoUri);
        setLatestImageUri(photoUri);
        setIsPhotoModalVisible(false);
        showToast('Photo selected & attached');
      }
    } catch (err) {
      console.error('Gallery error:', err);
      showToast('Could not open photo gallery');
    }
  };

  const handleRemovePhoto = () => {
    setAttachedImage(null);
    setLatestImageUri(null);
    setIsPhotoModalVisible(false);
    showToast('Photo removed');
  };

  const handleOpenVoice = async () => {
    if (Platform.OS === 'web') {
      if (webSpeechRecognizer.current && webSpeechRecognizer.current.isSupported()) {
        setLiveTranscript('');
        const started = webSpeechRecognizer.current.start();
        if (started) {
          setIsVoiceModalVisible(true);
          setIsListening(true);
        } else {
          showToast('Could not start web speech recognition');
        }
      } else {
        showToast('Speech recognition not supported in this browser. Please type.');
      }
      return;
    }

    // Android Expo Go / Native
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Microphone Permission Required',
          'Microphone access is required to speak your problem. Please grant microphone permission in your device settings.',
          [{ text: 'OK' }]
        );
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      setIsVoiceModalVisible(true);
      setIsListening(true);
      setIsTranscribing(false);
      setLiveTranscript('');

      try {
        await audioRecorder.prepareToRecordAsync();
      } catch (prepErr) {
        console.log('[AskAI] prepareToRecordAsync notice:', prepErr);
      }
      audioRecorder.record();
    } catch (err: any) {
      console.error('[AskAI] Error starting audio recording:', err);
      showToast('Could not start microphone recording');
    }
  };

  const handleToggleListen = async () => {
    if (Platform.OS === 'web') {
      if (isListening) {
        webSpeechRecognizer.current?.stop();
        setIsListening(false);
      } else {
        webSpeechRecognizer.current?.start();
        setIsListening(true);
      }
      return;
    }

    // Mobile
    try {
      if (isListening) {
        audioRecorder.pause();
        setIsListening(false);
      } else {
        audioRecorder.record();
        setIsListening(true);
      }
    } catch (err: any) {
      console.warn('[AskAI] Toggle listening error:', err);
    }
  };

  const handleDoneVoice = async () => {
    if (Platform.OS === 'web') {
      setIsListening(false);
      setIsVoiceModalVisible(false);
      const spokenText = webSpeechRecognizer.current ? webSpeechRecognizer.current.stop() : liveTranscript;
      const finalTranscript = (spokenText || liveTranscript).trim();
      if (finalTranscript) {
        setPrompt((prev) => (prev.trim() ? `${prev.trim()} ${finalTranscript}` : finalTranscript));
        showToast('Voice transcribed into input. You can edit it now.');
      } else {
        showToast('No speech recognized. Please try again.');
      }
      setLiveTranscript('');
      return;
    }

    // Android Expo Go
    try {
      setIsListening(false);
      setIsTranscribing(true);

      let audioUri = audioRecorder.uri;
      try {
        const stopResult = (await audioRecorder.stop()) as any;
        if (stopResult && typeof stopResult === 'object' && stopResult.url) {
          audioUri = stopResult.url;
        }
      } catch (stopErr) {
        console.warn('[AskAI] audioRecorder.stop notice:', stopErr);
      }

      if (!audioUri) {
        audioUri = audioRecorder.uri;
      }

      if (!audioUri) {
        setIsVoiceModalVisible(false);
        setIsTranscribing(false);
        showToast('No audio recorded. Please try again.');
        return;
      }

      showToast('Transcribing your speech with AI...');
      const transcription = await transcribeAudioFile(audioUri);

      setIsVoiceModalVisible(false);
      setIsTranscribing(false);

      if (transcription && transcription.length > 0) {
        setPrompt((prev) => (prev.trim() ? `${prev.trim()} ${transcription}` : transcription));
        showToast('Voice transcribed into input. You can edit it now.');
      } else {
        showToast('No speech detected. Please speak clearly and try again.');
      }
    } catch (err: any) {
      console.error('[AskAI] Audio transcription error:', err);
      setIsVoiceModalVisible(false);
      setIsTranscribing(false);
      showToast('Could not transcribe audio. Please try again or type.');
    }
  };

  const handleCancelVoice = async () => {
    setIsListening(false);
    setIsVoiceModalVisible(false);
    setIsTranscribing(false);
    setLiveTranscript('');
    if (Platform.OS === 'web') {
      webSpeechRecognizer.current?.stop();
    } else {
      try {
        await audioRecorder.stop();
      } catch {}
    }
  };

  const handleGetSolution = () => {
    const now = Date.now();
    if (now - lastSubmitTimeRef.current < 500) {
      return;
    }

    if (!prompt.trim()) {
      showToast('Fill the Required Field');
      return;
    }

    if (!isOnline) {
      showToast('You are offline. Connect to the internet to get AI solutions.');
      setIsOfflineModalVisible(true);
      return;
    }

    lastSubmitTimeRef.current = now;
    Keyboard.dismiss();

    // Cache the pristine persistent image URI in solution-store before navigation
    setLatestImageUri(attachedImage || null);

    // Pass boolean flag instead of raw file:// URI to prevent Expo Router query-param URL decoding
    router.push({
      pathname: '/loading',
      params: {
        prompt: prompt.trim(),
        responseLevel: selectedTone,
        format: selectedOutput,
        category: params.initialCategory || 'General Fix',
        hasAttachedImage: attachedImage ? 'true' : 'false',
        useInternet: isInternetSearch ? 'true' : 'false',
      },
    });
  };

  const chevronRotate = optionsChevronAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const webSearchBackgroundColor = !isOnline
    ? '#F5F7F8'
    : webSearchColorAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['#F2F3F3', '#1BAA9C'],
      });

  const dynamicBottomPadding =
    keyboardHeight > 0 ? Math.min(keyboardHeight, 260) + 24 : bottomClearance;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingHorizontal: isCompactWidth ? 14 : 16,
              paddingBottom: dynamicBottomPadding,
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTopRow}>
              <Text
                style={[styles.headerTitle, isCompactWidth && styles.headerTitleCompact]}
                numberOfLines={1}
              >
                Ask AI
              </Text>

              <View style={styles.headerRightActions}>
                {/* History Button */}
                <Pressable
                  onPress={() => router.push('/history')}
                  style={({ pressed }) => [styles.historyButton, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Prompt History"
                  hitSlop={6}
                >
                  <Ionicons name="time-outline" size={25} color={FigmaColors.text} />
                </Pressable>
              </View>
            </View>

            <Text
              style={[styles.headerSubtitle, isCompactWidth && styles.headerSubtitleCompact]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              Describe Your Problem-Get A Step By Step Plan
            </Text>
          </View>

          {/* Main Card */}
          <View style={[styles.mainCard, isCompactWidth && styles.mainCardCompact]}>
            {/* Multiline Prompt Input (First-tap reliable focus without layout jumps) */}
            <Pressable
              onPress={() => promptInputRef.current?.focus()}
              accessible={false}
            >
              <TextInput
                ref={promptInputRef}
                style={[
                  styles.textArea,
                  { minHeight: isCompactHeight ? 94 : 116 },
                ]}
                placeholder={inputPlaceholder}
                placeholderTextColor="#7A8082"
                multiline
                numberOfLines={5}
                value={prompt}
                onChangeText={setPrompt}
                blurOnSubmit={false}
                textAlignVertical="top"
              />
            </Pressable>

            {/* Thin Horizontal Separator */}
            <View style={styles.divider} />

            {/* Action Row: Mic, Camera, Web Search, Inline Photo Thumbnail & Clear */}
            <View
              style={[
                styles.inputActionsRow,
                { columnGap: isCompactWidth ? 10 : 14 },
              ]}
            >
              <ScalePressable
                scaleTo={0.97}
                cooldownMs={350}
                onPress={handleOpenVoice}
                style={({ pressed }) => [
                  styles.actionIconButton,
                  pressed && styles.touchPressedOpacity,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Speak problem"
              >
                <Ionicons name="mic-outline" size={22} color="#4B5252" />
              </ScalePressable>

              <ScalePressable
                scaleTo={0.97}
                cooldownMs={350}
                onPress={() => setIsPhotoModalVisible(true)}
                style={({ pressed }) => [
                  styles.actionIconButton,
                  attachedImage && styles.actionIconButtonActive,
                  pressed && styles.touchPressedOpacity,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Attach photo options"
              >
                <Ionicons
                  name={attachedImage ? 'camera' : 'camera-outline'}
                  size={22}
                  color={attachedImage ? '#1BAA9C' : '#4B5252'}
                />
              </ScalePressable>

              {/* Web / Internet Search Toggle (Icon-Only) */}
              <ScalePressable
                scaleTo={0.97}
                onPress={() => {
                  if (!isOnline) {
                    showToast('You are currently offline. Connect to the internet to enable Web Search.');
                    setIsOfflineModalVisible(true);
                    return;
                  }
                  const nextState = !isInternetSearch;
                  setIsInternetSearch(nextState);
                  showToast(
                    nextState
                      ? 'Live Web Search enabled (Tavily)'
                      : 'Live Web Search disabled (Standard AI)'
                  );
                }}
                style={({ pressed }) => [pressed && styles.touchPressedOpacity]}
                accessibilityRole="button"
                accessibilityState={{ selected: isInternetSearch }}
                accessibilityLabel={
                  !isOnline
                    ? 'Web Search unavailable while offline'
                    : isInternetSearch
                      ? 'Web Search: On. Tap to turn off'
                      : 'Web Search: Off. Tap to turn on'
                }
              >
                <Animated.View
                  style={[
                    styles.webSearchButton,
                    isInternetSearch && styles.webSearchButtonShadow,
                    !isOnline && styles.webSearchButtonOffline,
                    { backgroundColor: webSearchBackgroundColor },
                  ]}
                >
                  <Ionicons
                    name={isInternetSearch ? 'globe' : 'globe-outline'}
                    size={22}
                    color={!isOnline ? FigmaColors.textMuted : isInternetSearch ? '#FFFFFF' : '#4B5252'}
                  />
                </Animated.View>
              </ScalePressable>

              {/* Attached Photo Thumbnail inline on the action row (180ms subtle fade-in) */}
              {attachedImage && (
                <Animated.View
                  style={[
                    styles.imagePreviewWrapper,
                    {
                      opacity: photoPreviewAnim,
                      transform: [
                        {
                          scale: photoPreviewAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.94, 1],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <ExpoImage
                    source={{ uri: attachedImage }}
                    style={styles.imagePreview}
                    contentFit="cover"
                  />
                  <Pressable
                    onPress={handleRemovePhoto}
                    style={styles.removeImageBadge}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Remove photo"
                  >
                    <Ionicons name="close" size={11} color="#FFFFFF" />
                  </Pressable>
                </Animated.View>
              )}

              {prompt.length > 0 && (
                <ScalePressable
                  containerStyle={styles.clearPromptSlot}
                  scaleTo={0.96}
                  onPress={handleClearPrompt}
                  style={({ pressed }) => [
                    styles.clearPromptButton,
                    pressed && styles.touchPressedOpacity,
                  ]}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Clear input prompt"
                >
                  <Text style={styles.clearPromptText}>Clear</Text>
                </ScalePressable>
              )}
            </View>

            {/* Collapsible Output Options */}
            <View style={styles.optionsSection}>
              <Pressable
                onPress={handleToggleOptions}
                style={({ pressed }) => [styles.optionsHeader, pressed && styles.touchPressedOpacity]}
                accessibilityRole="button"
                accessibilityState={{ expanded: isOptionsExpanded }}
                accessibilityLabel="Output Options"
              >
                <Text style={styles.optionsTitle}>Output Options</Text>
                <Animated.View style={{ transform: [{ rotate: chevronRotate }] }}>
                  <Ionicons
                    name="chevron-down"
                    size={18}
                    color={FigmaColors.text}
                  />
                </Animated.View>
              </Pressable>

              {isOptionsExpanded && (
                <Animated.View style={[styles.optionsBody, { opacity: optionsOpacityAnim }]}>
                  {/* Tone Selector */}
                  <View style={styles.optionGroup}>
                    <Text style={styles.optionGroupLabel}>Tone</Text>
                    <View style={styles.pillsRow}>
                      {(['Simple', 'Detailed', 'Expert'] as ToneOption[]).map((tone) => (
                        <AnimatedChoicePill
                          key={tone}
                          label={tone}
                          isSelected={selectedTone === tone}
                          reduceMotion={reduceMotion}
                          onPress={() => setSelectedTone(tone)}
                        />
                      ))}
                    </View>
                  </View>

                  {/* Output Format Selector */}
                  <View style={styles.optionGroup}>
                    <Text style={styles.optionGroupLabel}>Output</Text>
                    <View style={styles.pillsRow}>
                      {(['Steps', 'Checklist', 'Other'] as OutputOption[]).map((format) => (
                        <AnimatedChoicePill
                          key={format}
                          label={format}
                          isSelected={selectedOutput === format}
                          reduceMotion={reduceMotion}
                          onPress={() => setSelectedOutput(format)}
                        />
                      ))}
                    </View>
                  </View>

                  {/* Subtle Explore Pro Features Entry Point */}
                  <Pressable
                    onPress={() => setIsPurchaseModalVisible(true)}
                    style={({ pressed }) => [styles.exploreProRow, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel="Explore Pro Features"
                  >
                    <View style={styles.exploreProLeft}>
                      <Ionicons name="sparkles" size={14} color="#1BAA9C" />
                      <Text style={styles.exploreProText}>Explore Pro Features</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={15} color="#1BAA9C" />
                  </Pressable>
                </Animated.View>
              )}
            </View>

            {/* Primary CTA Button -> Compact Centered Horizontal Gradient Button */}
            <ScalePressable
              containerStyle={styles.submitButtonSlot}
              scaleTo={0.97}
              cooldownMs={400}
              onPress={handleGetSolution}
              style={({ pressed }) => [
                styles.submitButton,
                pressed && styles.touchPressedOpacity,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Get AI Solution"
            >
              <ExpoImage
                source={require('@/assets/icons/ai-sparkles.png')}
                style={styles.submitIcon}
                contentFit="contain"
              />
              <Text style={styles.submitButtonText}>Get AI Solution</Text>
            </ScalePressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Photo Source Picker Modal (Camera vs Gallery) */}
      <Modal
        visible={isPhotoModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsPhotoModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.photoModalCard}>
            <Pressable
              onPress={() => setIsPhotoModalVisible(false)}
              style={styles.modalCloseButton}
              accessibilityRole="button"
              accessibilityLabel="Close photo menu"
            >
              <Ionicons name="close" size={22} color={FigmaColors.text} />
            </Pressable>

            <View style={styles.photoModalIconCircle}>
              <Ionicons name="camera" size={32} color={FigmaColors.primary} />
            </View>

            <Text style={styles.photoModalTitle}>Attach Problem Photo</Text>
            <Text style={styles.photoModalSubtitle}>
              Take a photo or choose from your gallery to help diagnose the issue.
            </Text>

            <View style={styles.photoModalOptionsList}>
              <Pressable
                onPress={handleOpenCamera}
                style={({ pressed }) => [styles.photoOptionItem, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Take Photo with Camera"
              >
                <View style={styles.photoOptionIconCircle}>
                  <Ionicons name="camera-outline" size={22} color={FigmaColors.primary} />
                </View>
                <View style={styles.photoOptionTextWrapper}>
                  <Text style={styles.photoOptionTitle}>Take Photo</Text>
                  <Text style={styles.photoOptionDescription}>Capture using device camera</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={FigmaColors.textMuted} />
              </Pressable>

              <Pressable
                onPress={handleOpenGallery}
                style={({ pressed }) => [styles.photoOptionItem, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Choose from Photo Gallery"
              >
                <View style={styles.photoOptionIconCircle}>
                  <Ionicons name="images-outline" size={22} color={FigmaColors.primary} />
                </View>
                <View style={styles.photoOptionTextWrapper}>
                  <Text style={styles.photoOptionTitle}>Choose from Gallery</Text>
                  <Text style={styles.photoOptionDescription}>Select from device photos</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={FigmaColors.textMuted} />
              </Pressable>

              {attachedImage && (
                <Pressable
                  onPress={handleRemovePhoto}
                  style={({ pressed }) => [styles.photoOptionItemDestructive, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Remove Current Photo"
                >
                  <View style={[styles.photoOptionIconCircle, styles.photoOptionIconCircleDestructive]}>
                    <Ionicons name="trash-outline" size={20} color={FigmaColors.destructive} />
                  </View>
                  <View style={styles.photoOptionTextWrapper}>
                    <Text style={styles.photoOptionTitleDestructive}>Remove Current Photo</Text>
                    <Text style={styles.photoOptionDescription}>Clear the attached image</Text>
                  </View>
                  <Ionicons name="close" size={18} color={FigmaColors.destructive} />
                </Pressable>
              )}
            </View>

            <Pressable
              onPress={() => setIsPhotoModalVisible(false)}
              style={({ pressed }) => [styles.photoCancelButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Cancel photo selection"
            >
              <Text style={styles.photoCancelButtonText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Voice Modal ("Speak Your Problem") */}
      <Modal
        visible={isVoiceModalVisible}
        transparent
        animationType="fade"
        onRequestClose={handleCancelVoice}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.voiceModalCard}>
            <Pressable
              onPress={handleCancelVoice}
              style={styles.modalCloseButton}
              accessibilityRole="button"
              accessibilityLabel="Close voice modal"
            >
              <Ionicons name="close" size={22} color={FigmaColors.text} />
            </Pressable>

            <Text style={styles.voiceModalTitle}>Speak Your Problem</Text>
            <Text style={styles.voiceModalSubtitle}>
              Speak clearly — your words will become editable text
            </Text>

            {/* Waveform graphic */}
            <View style={styles.waveformContainer}>
              <Animated.View style={[styles.waveCircle, { transform: [{ scale: waveAnim }] }]}>
                <Ionicons
                  name={isTranscribing ? 'cloud-upload' : 'pulse'}
                  size={56}
                  color={FigmaColors.primary}
                />
              </Animated.View>
            </View>

            <Text style={styles.listeningText}>
              {isTranscribing
                ? 'Transcribing audio with AI...'
                : isListening
                ? 'Listening....'
                : 'Paused'}
            </Text>

            {/* Live transcript preview if available (Web) */}
            {liveTranscript.length > 0 && (
              <View style={styles.liveTranscriptBox}>
                <Text style={styles.liveTranscriptText} numberOfLines={3}>
                  "{liveTranscript}"
                </Text>
              </View>
            )}

            {/* Mic Button */}
            <Pressable
              onPress={handleToggleListen}
              disabled={isTranscribing}
              style={({ pressed }) => [
                styles.voiceMicBigButton,
                isTranscribing && { opacity: 0.6 },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={isListening ? 'Pause listening' : 'Resume listening'}
            >
              <Ionicons
                name={isListening ? 'mic' : 'mic-off'}
                size={36}
                color="#FFFFFF"
              />
            </Pressable>

            <Pressable
              onPress={handleToggleListen}
              disabled={isTranscribing}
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
              disabled={isTranscribing}
              style={({ pressed }) => [
                styles.voiceDoneButton,
                isTranscribing && { opacity: 0.6 },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Done and transcribe"
            >
              <Text style={styles.voiceDoneButtonText}>
                {isTranscribing ? 'Transcribing...' : 'Done'}
              </Text>
            </Pressable>

            <Text style={styles.voiceHintText}>
              Hint: Speak clearly. You can edit the text before asking AI.
            </Text>
          </View>
        </View>
      </Modal>

      {/* Modal: You're Offline Connection Warning */}
      <Modal
        visible={isOfflineModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOfflineModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.offlineModalCard}>
            <Pressable
              onPress={() => setIsOfflineModalVisible(false)}
              style={styles.modalCloseButton}
            >
              <Ionicons name="close" size={22} color={FigmaColors.text} />
            </Pressable>

            <View style={styles.offlineIconCircle}>
              <Ionicons name="cloud-offline" size={40} color={FigmaColors.primary} />
            </View>

            <Text style={styles.offlineTitle}>You're Offline</Text>
            <Text style={styles.offlineSubtitle}>Please Connect to the Internet</Text>

            <View style={styles.offlineInstructionsCard}>
              <Text style={styles.offlineBullet}>
                • Check your Wi-Fi or Mobile data connection.
              </Text>
              <Text style={styles.offlineBullet}>
                • Ensure Airplane Mode is off.
              </Text>
            </View>

            <Pressable
              onPress={async () => {
                showToast('Verifying connection...');
                const result = await verifyConnection();
                if (result.isOnline) {
                  setIsOfflineModalVisible(false);
                  showToast('Connection verified successfully');
                } else {
                  showToast(
                    result.isAirplaneMode
                      ? 'Airplane mode is on. Turn off airplane mode and try again.'
                      : 'Still offline. Please check your Wi-Fi or mobile data.'
                  );
                }
              }}
              disabled={isVerifying}
              style={({ pressed }) => [
                styles.retryConnectionButton,
                isVerifying && { opacity: 0.7 },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Retry Connection"
            >
              <Text style={styles.retryConnectionText}>
                {isVerifying ? 'Checking Connection...' : 'Retry Connection'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Toast Notification Pill */}
      {toastMessage && (
        <View style={styles.toastContainer}>
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      )}

      {/* Purchase Options Bottom Sheet */}
      <PurchaseOptionsBottomSheet
        visible={isPurchaseModalVisible}
        onClose={() => setIsPurchaseModalVisible(false)}
        secondaryAction={params.sheetSecondary === 'cancel' ? 'cancel' : 'watch-ad'}
      />

      {/* Floating Bottom Navigation Bar (Figma 3-Tab Bar) */}
      <CustomBottomTabBar currentTab="ask-ai" />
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
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: BottomTabInset + 40,
  },
  header: {
    marginBottom: 16,
    marginTop: 4,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: FigmaColors.text,
    letterSpacing: -0.4,
  },
  headerTitleCompact: {
    fontSize: 22,
  },
  headerSubtitle: {
    fontSize: 13.5,
    color: '#6E7476',
    marginTop: 3,
  },
  headerSubtitleCompact: {
    fontSize: 12,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  historyButton: {
    padding: 4,
    borderRadius: 18,
  },
  mainCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 26,
    marginBottom: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
      web: {
        boxShadow: '0px 2px 10px rgba(0, 0, 0, 0.04)',
      } as any,
    }),
  },
  mainCardCompact: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 22,
  },
  textArea: {
    fontSize: 15,
    color: '#33383A',
    minHeight: 96,
    maxHeight: 165,
    lineHeight: 22,
    padding: 0,
  },
  imagePreviewWrapper: {
    width: 44,
    height: 44,
    borderRadius: 8,
    overflow: 'visible',
    position: 'relative',
  },
  imagePreview: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
  },
  removeImageBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#EA4141',
    width: 17,
    height: 17,
    borderRadius: 8.5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  divider: {
    height: 1,
    backgroundColor: '#D6D2D2',
    marginTop: 12,
    marginBottom: 16,
  },
  inputActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    rowGap: 8,
    columnGap: 14,
    marginBottom: 6,
  },
  actionIconButton: {
    width: 40,
    height: 40,
    borderRadius: 9,
    backgroundColor: '#F2F3F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconButtonActive: {
    backgroundColor: '#E3F4F2',
  },
  webSearchButton: {
    width: 40,
    height: 40,
    borderRadius: 9,
    backgroundColor: '#F2F3F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  webSearchButtonActive: {
    backgroundColor: '#1BAA9C',
    ...Shadows.card,
  },
  webSearchButtonShadow: {
    ...Shadows.card,
  },
  webSearchButtonOffline: {
    backgroundColor: '#F5F7F8',
    opacity: 0.75,
  },
  clearPromptSlot: {
    marginLeft: 'auto',
  },
  clearPromptButton: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 9,
    backgroundColor: '#F2F3F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearPromptText: {
    fontSize: 12,
    color: FigmaColors.textSecondary,
    fontWeight: '600',
  },
  optionsSection: {
    marginTop: 26,
    marginBottom: 30,
  },
  optionsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  optionsTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: FigmaColors.text,
  },
  optionsBody: {
    gap: 18,
  },
  optionGroup: {
    gap: 8,
  },
  optionGroupLabel: {
    fontSize: 13,
    color: '#5E6466',
    fontWeight: '500',
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 12,
    rowGap: 8,
  },
  choicePill: {
    minWidth: 74,
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DFE3E4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  choicePillActive: {
    backgroundColor: '#1BAA9C',
    borderColor: '#1BAA9C',
  },
  choicePillText: {
    fontSize: 13,
    fontWeight: '400',
    color: '#4E5555',
  },
  choicePillTextActive: {
    color: '#FFFFFF',
    fontWeight: '500',
  },
  exploreProRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F1FAF9',
    borderWidth: 1,
    borderColor: '#D2ECE8',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 2,
  },
  exploreProLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  exploreProText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0F766E',
  },
  submitButton: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: 192,
    height: 44,
    borderRadius: 10,
    marginTop: 8,
    marginBottom: 4,
    backgroundColor: '#1BAA9C',
    backgroundImage: 'linear-gradient(90deg, #1BAA9C 0%, #1BAA9C 48%, #168E83 72%, #0D554E 100%)',
    ...Platform.select({
      ios: {
        shadowColor: '#0D554E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
      },
      android: {
        elevation: 4,
      },
      web: {
        boxShadow: '0px 3px 8px rgba(13, 85, 78, 0.22)',
      } as any,
    }),
  },
  submitIcon: {
    width: 20,
    height: 20,
    marginRight: 8,
  },
  submitButtonText: {
    fontSize: 13.5,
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
  photoModalCard: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    position: 'relative',
    ...Shadows.modal,
  },
  photoModalIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E0F2F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  photoModalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: FigmaColors.text,
    textAlign: 'center',
    marginBottom: 6,
  },
  photoModalSubtitle: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 18,
  },
  photoModalOptionsList: {
    width: '100%',
    gap: 10,
    marginBottom: 16,
  },
  photoOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFA',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  photoOptionItemDestructive: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  photoOptionIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E0F2F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  photoOptionIconCircleDestructive: {
    backgroundColor: '#FEE2E2',
  },
  photoOptionTextWrapper: {
    flex: 1,
  },
  photoOptionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: FigmaColors.text,
    marginBottom: 2,
  },
  photoOptionTitleDestructive: {
    fontSize: 14,
    fontWeight: '700',
    color: FigmaColors.destructive,
    marginBottom: 2,
  },
  photoOptionDescription: {
    fontSize: 12,
    color: FigmaColors.textSecondary,
  },
  photoCancelButton: {
    width: '100%',
    height: 46,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoCancelButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: FigmaColors.textSecondary,
  },
  voiceModalCard: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    position: 'relative',
    ...Shadows.modal,
  },
  offlineModalCard: {
    width: '100%',
    maxWidth: 350,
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
  liveTranscriptBox: {
    width: '100%',
    backgroundColor: '#F8FAFA',
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    maxHeight: 90,
  },
  liveTranscriptText: {
    fontSize: 13,
    color: FigmaColors.text,
    lineHeight: 18,
    fontStyle: 'italic',
    textAlign: 'center',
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
  offlineIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E0F2F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
  offlineTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: FigmaColors.text,
  },
  offlineSubtitle: {
    fontSize: 14,
    color: FigmaColors.textSecondary,
    marginTop: 4,
    marginBottom: 16,
  },
  offlineInstructionsCard: {
    width: '100%',
    backgroundColor: '#F8FAFA',
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  offlineBullet: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    lineHeight: 18,
  },
  retryConnectionButton: {
    width: '100%',
    backgroundColor: FigmaColors.primary,
    borderRadius: 16,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryConnectionText: {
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
    opacity: 0.84,
    transform: [{ scale: 0.98 }],
  },
  submitButtonSlot: {
    alignSelf: 'center',
  },
  touchPressedOpacity: {
    opacity: 0.92,
  },
});
