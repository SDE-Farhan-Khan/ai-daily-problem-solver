import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Image,
  Platform,
  Keyboard,
  BackHandler,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors, BottomTabInset, Shadows } from '@/constants/theme';
import CustomBottomTabBar from '@/components/custom-bottom-tab-bar';

export interface QuickActionChip {
  id: string;
  emoji: string;
  icon: any;
  label: string;
  prompt: string;
  featured?: boolean;
}

export const QUICK_ACTION_SUGGESTIONS: QuickActionChip[] = [
  {
    id: 'qa-1',
    emoji: '🗓️',
    icon: require('@/assets/icons/suggestions/event.png'),
    label: 'I want to plan an event',
    prompt: 'I want to plan an event',
    featured: true,
  },
  {
    id: 'qa-2',
    emoji: '🎵',
    icon: require('@/assets/icons/suggestions/music.png'),
    label: 'I want new music to listen to...',
    prompt: 'I want new music to listen to',
  },
  {
    id: 'qa-3',
    emoji: '🎨',
    icon: require('@/assets/icons/suggestions/picture.png'),
    label: 'I want to make a picture',
    prompt: 'I want to make a picture',
  },
  {
    id: 'qa-4',
    emoji: '💡',
    icon: require('@/assets/icons/suggestions/brainstorm.png'),
    label: 'I need help brainstorming',
    prompt: 'I need help brainstorming',
  },
  {
    id: 'qa-5',
    emoji: '💼',
    icon: require('@/assets/icons/suggestions/job.png'),
    label: 'I need help finding a job',
    prompt: 'I need help finding a job',
  },
  {
    id: 'qa-6',
    emoji: '📝',
    icon: require('@/assets/icons/suggestions/email.png'),
    label: 'I want to write an email',
    prompt: 'I want to write an email',
  },
  {
    id: 'qa-7',
    emoji: '🎬',
    icon: require('@/assets/icons/suggestions/movie.png'),
    label: 'I want a new movie to watch',
    prompt: 'I want a new movie to watch',
  },
  {
    id: 'qa-8',
    emoji: '👨‍👩‍👧',
    icon: require('@/assets/icons/suggestions/parenting.png'),
    label: 'I need parenting advice',
    prompt: 'I need parenting advice',
  },
  {
    id: 'qa-9',
    emoji: '🎉',
    icon: require('@/assets/icons/suggestions/party.png'),
    label: 'I want to plan a party',
    prompt: 'I want to plan a party',
  },
  {
    id: 'qa-10',
    emoji: '🎁',
    icon: require('@/assets/icons/suggestions/gift.png'),
    label: 'Help me with gift ideas',
    prompt: 'Help me with gift ideas',
  },
];

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isCompactWidth = windowWidth <= 340;
  const horizontalPadding = isCompactWidth ? 16 : 20;
  const bottomClearance = BottomTabInset + Math.max(insets.bottom, 12) + 20;

  const searchInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  // Native-driver touch feedback for the Fix Household Problems card only
  const [householdCardScale] = useState(() => new Animated.Value(1));
  const householdAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const reduceMotionRef = useRef(false);
  const lastHouseholdTapRef = useRef(0);

  useEffect(() => {
    let mounted = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) {
          reduceMotionRef.current = Boolean(enabled);
        }
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        if (mounted) {
          reduceMotionRef.current = Boolean(enabled);
        }
      }
    );

    return () => {
      mounted = false;
      subscription?.remove();
      householdAnimRef.current?.stop();
      householdAnimRef.current = null;
    };
  }, []);

  const handleHouseholdPressIn = useCallback(() => {
    if (reduceMotionRef.current) return;
    householdAnimRef.current?.stop();
    const anim = Animated.timing(householdCardScale, {
      toValue: 0.97,
      duration: 100,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    householdAnimRef.current = anim;
    anim.start();
  }, [householdCardScale]);

  const handleHouseholdPressOut = useCallback(() => {
    householdAnimRef.current?.stop();
    if (reduceMotionRef.current) {
      householdCardScale.setValue(1);
      return;
    }
    const anim = Animated.timing(householdCardScale, {
      toValue: 1,
      duration: 150,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    householdAnimRef.current = anim;
    anim.start();
  }, [householdCardScale]);

  const handleHouseholdCardPress = useCallback(() => {
    const now = Date.now();
    if (now - lastHouseholdTapRef.current < 400) {
      return;
    }
    lastHouseholdTapRef.current = now;
    Keyboard.dismiss();
    router.navigate({
      pathname: '/ask-ai',
      params: { initialCategory: 'Fix Household Problems', initialPrompt: '' },
    });
  }, [router]);

  const searchQueryRef = useRef(searchQuery);
  const isSearchFocusedRef = useRef(isSearchFocused);

  useEffect(() => {
    searchQueryRef.current = searchQuery;
  }, [searchQuery]);

  useEffect(() => {
    isSearchFocusedRef.current = isSearchFocused;
  }, [isSearchFocused]);

  const isSearchActive = isSearchFocused || searchQuery.trim().length > 0;

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
    setIsSearchFocused(false);
    searchInputRef.current?.blur();
    Keyboard.dismiss();
  }, []);

  // Restore default Home view cleanly when Android keyboard hides with an empty query
  useEffect(() => {
    const hideEvent = Platform.OS === 'android' ? 'keyboardDidHide' : 'keyboardWillHide';
    const hideSub = Keyboard.addListener(hideEvent, () => {
      if (isSearchFocusedRef.current && searchQueryRef.current.trim().length === 0) {
        searchInputRef.current?.blur();
        setIsSearchFocused(false);
      }
    });
    return () => hideSub.remove();
  }, []);

  // Pressing Android hardware Back while search is active exits search mode cleanly
  useEffect(() => {
    if (!isSearchActive) return;
    const backSub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleClearSearch();
      return true;
    });
    return () => backSub.remove();
  }, [isSearchActive, handleClearSearch]);

  const handleSelectSuggestion = (promptText: string) => {
    setIsSearchFocused(false);
    setSearchQuery('');
    searchInputRef.current?.blur();
    Keyboard.dismiss();
    // Transfer editable prompt into Ask AI without auto-consuming Gemini or Tavily API credits
    router.navigate({
      pathname: '/ask-ai',
      params: {
        initialPrompt: promptText,
      },
    });
  };

  const handleCardPress = (category: string) => {
    Keyboard.dismiss();
    if (category === 'explore') {
      router.push('/explore');
    } else {
      router.navigate({
        pathname: '/ask-ai',
        params: { initialCategory: category, initialPrompt: '' },
      });
    }
  };

  const filteredSuggestions = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return QUICK_ACTION_SUGGESTIONS;
    return QUICK_ACTION_SUGGESTIONS.filter(
      (s) =>
        s.label.toLowerCase().includes(query) ||
        s.prompt.toLowerCase().includes(query)
    );
  }, [searchQuery]);

  const suggestionRows = useMemo(() => {
    const rows: QuickActionChip[][] = [];
    for (let i = 0; i < filteredSuggestions.length; i += 2) {
      rows.push(filteredSuggestions.slice(i, i + 2));
    }
    return rows;
  }, [filteredSuggestions]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Stationary Top Header & Search Bar (prevents Android soft-keyboard focus loss) */}
      <View style={[styles.topFixedContainer, { paddingHorizontal: horizontalPadding }]}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.titleWrapper}>
            <Text style={[styles.mainTitle, isCompactWidth && styles.mainTitleCompact]}>
              Instant AI Solutions
            </Text>
            <Text style={[styles.mainTitle, isCompactWidth && styles.mainTitleCompact]}>
              for Everyday Work
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/settings')}
            style={({ pressed }) => [styles.settingsButton, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Settings"
            hitSlop={8}
            focusable={false}
          >
            <Image
              source={require('@/assets/icons/settings-gears.png')}
              style={styles.settingsIcon}
              resizeMode="contain"
            />
          </Pressable>
        </View>

        {/* Rounded Search Bar (First-tap reliable focus with stable right action slot) */}
        <Pressable
          onPress={() => searchInputRef.current?.focus()}
          style={[
            styles.searchBar,
            !isCompactWidth && styles.searchBarInsetRight,
            isSearchActive && styles.searchBarFocused,
          ]}
          accessibilityRole="search"
          accessible={false}
        >
          <Ionicons
            name="search-outline"
            size={18}
            color="#6E7476"
            style={styles.searchIcon}
          />
          <TextInput
            ref={searchInputRef}
            style={styles.searchInput}
            placeholder="Ask AI or Search...."
            placeholderTextColor="#6E7476"
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setIsSearchFocused(true)}
            returnKeyType="search"
            blurOnSubmit={false}
            onSubmitEditing={() => {
              if (searchQuery.trim()) {
                handleSelectSuggestion(searchQuery.trim());
              }
            }}
          />
          <View style={styles.searchRightActionSlot}>
            {searchQuery.length > 0 ? (
              <Pressable
                onPress={handleClearSearch}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                focusable={false}
              >
                <Ionicons name="close-circle" size={18} color={FigmaColors.textMuted} />
              </Pressable>
            ) : isSearchFocused ? (
              <Pressable
                onPress={handleClearSearch}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Cancel search"
                focusable={false}
              >
                <Ionicons name="close" size={18} color={FigmaColors.textMuted} />
              </Pressable>
            ) : null}
          </View>
        </Pressable>
      </View>

      {/* Scrollable Content: Both search chips and category guides remain mounted to avoid Android focus loss */}
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: horizontalPadding,
            paddingTop: isSearchActive ? 18 : 16,
            paddingBottom: isSearchActive ? 24 : bottomClearance,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* Search-Focused State: Exact Figma 5-Row × 2-Column Suggestion Pills */}
        <View
          style={[
            styles.quickActionsSection,
            !isSearchActive && styles.hiddenSection,
          ]}
          focusable={false}
        >
          {filteredSuggestions.length === 0 ? (
            <View style={styles.emptySuggestionsCard} focusable={false}>
              <View style={styles.emptySearchIconCircle}>
                <Ionicons name="search-outline" size={22} color={FigmaColors.textMuted} />
              </View>
              <Text style={styles.emptySuggestionsTitle}>
                No quick suggestions matching &quot;{searchQuery}&quot;
              </Text>
              <Text style={styles.emptySuggestionsSubtitle}>
                Continue to Ask AI to edit and submit your prompt:
              </Text>
              <Pressable
                onPress={() => handleSelectSuggestion(searchQuery.trim())}
                style={({ pressed }) => [styles.askDirectButton, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Ask AI: ${searchQuery}`}
                focusable={false}
              >
                <Ionicons name="sparkles" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text style={styles.askDirectButtonText} numberOfLines={1}>
                  Ask AI: &quot;{searchQuery}&quot;
                </Text>
              </Pressable>
            </View>
          ) : (
            <View
              style={[
                styles.pillsRowsContainer,
                isCompactWidth && styles.pillsRowsContainerCompact,
              ]}
              focusable={false}
            >
              {suggestionRows.map((rowItems, rowIndex) => (
                <View
                  key={`row-${rowIndex}`}
                  style={[styles.pillRow, isCompactWidth && styles.pillRowCompact]}
                  focusable={false}
                >
                  {rowItems.map((item) => {
                    const showFeaturedOutline = item.featured && searchQuery.trim().length === 0;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => handleSelectSuggestion(item.prompt)}
                        style={({ pressed }) => [
                          styles.quickChip,
                          isCompactWidth && styles.quickChipCompact,
                          showFeaturedOutline && styles.quickChipFeatured,
                          pressed && styles.pressed,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={item.prompt}
                        focusable={false}
                      >
                        <Image
                          source={item.icon}
                          style={[
                            styles.quickChipIcon,
                            isCompactWidth && styles.quickChipIconCompact,
                          ]}
                          resizeMode="contain"
                        />
                        <Text
                          style={[
                            styles.quickChipText,
                            isCompactWidth && styles.quickChipTextCompact,
                          ]}
                          numberOfLines={1}
                          ellipsizeMode="tail"
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Default Home State: Daily Smart Guides 2-Column Grid */}
        <View
          style={[
            styles.section,
            isSearchActive && styles.hiddenSection,
          ]}
          focusable={false}
        >
          <Text style={styles.sectionTitle}>Daily Smart Guides</Text>

          <View style={styles.gridContainer} focusable={false}>
            {/* Card 1: Fix Household Problems */}
            <Animated.View
              style={[
                styles.householdCardSlot,
                { transform: [{ scale: householdCardScale }] },
              ]}
            >
              <Pressable
                onPress={handleHouseholdCardPress}
                onPressIn={handleHouseholdPressIn}
                onPressOut={handleHouseholdPressOut}
                style={({ pressed }) => [
                  styles.guideCard,
                  styles.householdCardFill,
                  pressed && styles.householdCardPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Fix Household Problems"
                focusable={false}
              >
                <View style={styles.illustrationWrapper}>
                  <Image
                    source={require('@/assets/illustrations/household.png')}
                    style={styles.cardIllustration}
                    resizeMode="contain"
                  />
                </View>
                <Text style={styles.cardTitle}>Fix Household{'\n'}Problems</Text>
              </Pressable>
            </Animated.View>

            {/* Card 2: Fix Tech Issues */}
            <Pressable
              onPress={() => handleCardPress('Fix Tech Issues')}
              style={({ pressed }) => [styles.guideCard, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Fix Tech Issues"
              focusable={false}
            >
              <View style={styles.illustrationWrapper}>
                <Image
                  source={require('@/assets/illustrations/tech.png')}
                  style={styles.cardIllustration}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.cardTitle}>Fix Tech Issues</Text>
            </Pressable>

            {/* Card 3: Plan & Cook Meals */}
            <Pressable
              onPress={() => handleCardPress('Plan & Cook Meals')}
              style={({ pressed }) => [styles.guideCard, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Plan & Cook Meals"
              focusable={false}
            >
              <View style={styles.illustrationWrapper}>
                <Image
                  source={require('@/assets/illustrations/cooking.png')}
                  style={styles.cardIllustration}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.cardTitle}>Plan & Cook{'\n'}Meals</Text>
            </Pressable>

            {/* Card 4: Explore More... */}
            <Pressable
              onPress={() => handleCardPress('explore')}
              style={({ pressed }) => [styles.guideCard, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Explore More"
              focusable={false}
            >
              <View style={styles.illustrationWrapper}>
                <Image
                  source={require('@/assets/illustrations/explore.png')}
                  style={styles.cardIllustration}
                  resizeMode="contain"
                />
              </View>
              <Text style={[styles.cardTitle, styles.cardTitleBold]}>Explore More...</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {/* Shared Bottom Navigation Bar with Continuous Android Safe Area (hidden in search-focused mode) */}
      {!isSearchActive && <CustomBottomTabBar currentTab="index" />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: FigmaColors.background,
  },
  topFixedContainer: {
    paddingTop: 10,
    backgroundColor: FigmaColors.background,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
    marginTop: 4,
  },
  titleWrapper: {
    flex: 1,
  },
  mainTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: FigmaColors.text,
    letterSpacing: -0.4,
    lineHeight: 32,
  },
  mainTitleCompact: {
    fontSize: 22,
    lineHeight: 28,
  },
  settingsButton: {
    padding: 4,
    borderRadius: 20,
    marginLeft: 10,
    marginTop: 2,
  },
  settingsIcon: {
    width: 28,
    height: 28,
    tintColor: '#2B3030',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F2F2',
    borderRadius: 26,
    paddingHorizontal: 16,
    height: 52,
    borderWidth: 1.25,
    borderColor: 'transparent',
    marginBottom: 0,
  },
  searchBarInsetRight: {
    marginRight: 18,
  },
  searchBarFocused: {
    backgroundColor: '#F5F4F4',
    borderColor: '#C5E4E0',
  },
  searchRightActionSlot: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  hiddenSection: {
    display: 'none',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: FigmaColors.text,
    height: '100%',
    ...Platform.select({
      web: {
        outlineStyle: 'none',
      } as any,
    }),
  },
  quickActionsSection: {
    marginTop: 0,
  },
  pillsRowsContainer: {
    gap: 11,
    width: '100%',
  },
  pillsRowsContainerCompact: {
    gap: 9,
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 6,
    width: '100%',
  },
  pillRowCompact: {
    columnGap: 5,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 9999,
    height: 29,
    paddingLeft: 8,
    paddingRight: 10,
    borderWidth: 0.75,
    borderColor: '#E5ECEC',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
      },
      android: {
        elevation: 1,
      },
      web: {
        boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.04)',
      } as any,
    }),
  },
  quickChipCompact: {
    height: 27,
    paddingLeft: 6,
    paddingRight: 8,
  },
  quickChipFeatured: {
    borderWidth: 1.25,
    borderColor: '#1BAA9C',
  },
  quickChipIcon: {
    width: 16,
    height: 16,
    marginRight: 5,
    flexShrink: 0,
  },
  quickChipIconCompact: {
    width: 14,
    height: 14,
    marginRight: 4,
  },
  quickChipText: {
    fontSize: 10.8,
    lineHeight: 14,
    fontWeight: '400',
    color: '#6A7173',
    flexShrink: 1,
  },
  quickChipTextCompact: {
    fontSize: 9.8,
    lineHeight: 13,
  },
  emptySuggestionsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    alignItems: 'center',
    ...Shadows.card,
  },
  emptySearchIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptySuggestionsTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: FigmaColors.text,
    textAlign: 'center',
    marginBottom: 4,
  },
  emptySuggestionsSubtitle: {
    fontSize: 12.5,
    color: FigmaColors.textSecondary,
    textAlign: 'center',
    marginBottom: 14,
  },
  askDirectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FigmaColors.primary,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 20,
    width: '100%',
    ...Shadows.raisedButton,
  },
  askDirectButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    flexShrink: 1,
  },
  section: {
    marginTop: 12,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#525A5A',
    marginBottom: 16,
    letterSpacing: -0.2,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 16,
  },
  guideCard: {
    width: '47.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 22,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 176,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.06,
        shadowRadius: 12,
      },
      android: {
        elevation: 3,
        borderWidth: 1,
        borderColor: '#E8EEEE',
      },
    }),
  },
  illustrationWrapper: {
    width: 78,
    height: 78,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  cardIllustration: {
    width: 70,
    height: 70,
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#4B5252',
    textAlign: 'center',
    lineHeight: 20,
  },
  cardTitleBold: {
    fontWeight: '800',
    color: FigmaColors.text,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  householdCardSlot: {
    width: '47.5%',
  },
  householdCardFill: {
    width: '100%',
  },
  householdCardPressed: {
    opacity: 0.92,
  },
});
