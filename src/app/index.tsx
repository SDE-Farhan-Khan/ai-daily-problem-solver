import React, { useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Image,
  Platform,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors, BottomTabInset, Shadows } from '@/constants/theme';
import CustomBottomTabBar from '@/components/custom-bottom-tab-bar';

interface SuggestionPill {
  id: string;
  iconName: keyof typeof Ionicons.glyphMap;
  text: string;
  category?: string;
}

const SUGGESTIONS: SuggestionPill[] = [
  { id: '1', iconName: 'water-outline', text: 'My dishwasher leaves white spots on glasses', category: 'Fix Household Problems' },
  { id: '2', iconName: 'construct-outline', text: 'My sink is draining slowly and gurgling', category: 'Fix Household Problems' },
  { id: '3', iconName: 'build-outline', text: 'How to lubricate a squeaky door hinge', category: 'Fix Household Problems' },
  { id: '4', iconName: 'wifi-outline', text: 'My laptop Wi-Fi keeps disconnecting', category: 'Fix Tech Issues' },
  { id: '5', iconName: 'battery-charging-outline', text: 'My phone battery drains too fast', category: 'Fix Tech Issues' },
  { id: '6', iconName: 'print-outline', text: 'Printer shows offline error on Windows', category: 'Fix Tech Issues' },
  { id: '7', iconName: 'restaurant-outline', text: 'Quick 20-minute dinner with eggs and rice', category: 'Plan & Cook Meals' },
  { id: '8', iconName: 'nutrition-outline', text: 'Healthy meal prep plan for a busy work week', category: 'Plan & Cook Meals' },
  { id: '9', iconName: 'wallet-outline', text: 'Create a practical 50/30/20 monthly budget', category: 'Manage Finances' },
  { id: '10', iconName: 'bulb-outline', text: 'I need help brainstorming a project plan' },
  { id: '11', iconName: 'briefcase-outline', text: 'Help me write a professional follow-up email' },
  { id: '12', iconName: 'calendar-outline', text: 'Plan a household weekend maintenance checklist' },
];

export default function HomeScreen() {
  const router = useRouter();
  const searchInputRef = useRef<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const isSearchActive = isSearchFocused || searchQuery.trim().length > 0;

  const handleClearSearch = () => {
    setSearchQuery('');
    setIsSearchFocused(false);
    Keyboard.dismiss();
    searchInputRef.current?.blur();
  };

  const handleSelectSuggestion = (promptText: string, category?: string) => {
    Keyboard.dismiss();
    searchInputRef.current?.blur();
    router.navigate({
      pathname: '/ask-ai',
      params: {
        initialPrompt: promptText,
        initialCategory: category,
      },
    });
  };

  const handleCardPress = (category: string) => {
    Keyboard.dismiss();
    if (category === 'explore') {
      router.navigate('/explore');
    } else {
      router.navigate({
        pathname: '/ask-ai',
        params: { initialCategory: category },
      });
    }
  };

  const filteredSuggestions = useMemo(() => {
    if (!searchQuery.trim()) return SUGGESTIONS.slice(0, 7);
    const query = searchQuery.toLowerCase().trim();
    return SUGGESTIONS.filter(
      (s) =>
        s.text.toLowerCase().includes(query) ||
        (s.category && s.category.toLowerCase().includes(query))
    );
  }, [searchQuery]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Fixed Top Container: Header & Search Bar (Stationary to prevent Android soft keyboard blur cycles) */}
      <View style={styles.topFixedContainer}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.titleWrapper}>
            <Text style={styles.mainTitle}>Instant AI Solutions</Text>
            <Text style={styles.mainTitle}>for Everyday Work</Text>
          </View>
          <Pressable
            onPress={() => router.push('/settings')}
            style={({ pressed }) => [styles.settingsButton, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Settings"
            focusable={false}
          >
            <Ionicons name="settings-outline" size={26} color={FigmaColors.text} />
          </Pressable>
        </View>

        {/* Search Bar - Fixed layout geometry with stable right action slot to prevent Android input resize */}
        <View
          style={[styles.searchBar, isSearchActive && styles.searchBarFocused]}
          accessibilityRole="search"
        >
          <Ionicons name="search-outline" size={20} color={FigmaColors.textMuted} style={styles.searchIcon} />
          <TextInput
            ref={searchInputRef}
            style={styles.searchInput}
            placeholder="Ask AI or Search...."
            placeholderTextColor={FigmaColors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setIsSearchFocused(true)}
            returnKeyType="search"
            blurOnSubmit={false}
            onSubmitEditing={() => {
              if (searchQuery.trim()) {
                handleSelectSuggestion(searchQuery);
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
        </View>
      </View>

      {/* Scrollable Content: Both suggestions and guides remain permanently mounted to prevent Android focus destruction */}
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* Search Suggestions (Figma Screen 3: Home Screen 1.png) */}
        <View
          style={[
            styles.suggestionsContainer,
            !isSearchActive && styles.hiddenSection,
          ]}
          focusable={false}
        >
          <View style={styles.suggestionsTopRow}>
            <Text style={styles.suggestionsHeader}>
              {searchQuery.trim() ? `Matching Results (${filteredSuggestions.length})` : 'Suggested Prompts'}
            </Text>
            {searchQuery.length > 0 && (
              <Pressable
                onPress={handleClearSearch}
                hitSlop={8}
                focusable={false}
              >
                <Text style={styles.clearSearchLink}>Clear</Text>
              </Pressable>
            )}
          </View>

          {filteredSuggestions.length === 0 ? (
            <View style={styles.emptySuggestionsContainer} focusable={false}>
              <View style={styles.emptySearchIconCircle}>
                <Ionicons name="search-outline" size={24} color={FigmaColors.textMuted} />
              </View>
              <Text style={styles.emptySuggestionsTitle}>
                No suggestions matching "{searchQuery}"
              </Text>
              <Text style={styles.emptySuggestionsSubtitle}>
                You can ask the AI about this problem directly:
              </Text>
              <Pressable
                onPress={() => handleSelectSuggestion(searchQuery)}
                style={({ pressed }) => [styles.askDirectButton, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Ask AI: ${searchQuery}`}
                focusable={false}
              >
                <Ionicons name="sparkles" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text style={styles.askDirectButtonText} numberOfLines={1}>
                  Ask AI: "{searchQuery}"
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.pillsList} focusable={false}>
              {filteredSuggestions.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => handleSelectSuggestion(item.text, item.category)}
                  style={({ pressed }) => [
                    styles.suggestionPill,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={item.text}
                  focusable={false}
                >
                  <Ionicons name={item.iconName} size={16} color={FigmaColors.primary} style={styles.pillIcon} />
                  <Text style={styles.pillText} numberOfLines={1}>
                    {item.text}
                  </Text>
                  <Ionicons name="arrow-forward" size={14} color={FigmaColors.textMuted} />
                </Pressable>
              ))}
            </View>
          )}
        </View>

        {/* Idle Home Content (Figma Screen 2: Home Screen.png) */}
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
            <Pressable
              onPress={() => handleCardPress('Fix Household Problems')}
              style={({ pressed }) => [styles.guideCard, pressed && styles.pressed]}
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
              <Text style={styles.cardTitle}>Fix Tech{'\n'}Issues</Text>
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
              onPress={() => router.push('/explore')}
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
              <Text style={styles.cardTitle}>Explore{'\n'}More...</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {/* Floating Bottom Navigation Bar (Figma 3-Tab Bar) */}
      <CustomBottomTabBar currentTab="index" />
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
  topFixedContainer: {
    paddingHorizontal: 20,
    paddingTop: 8,
    backgroundColor: FigmaColors.background,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: BottomTabInset + 40,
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
    fontSize: 26,
    fontWeight: '800',
    color: FigmaColors.text,
    letterSpacing: -0.4,
    lineHeight: 34,
  },
  settingsButton: {
    padding: 8,
    borderRadius: 20,
    marginLeft: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F5',
    borderRadius: 24,
    paddingHorizontal: 16,
    height: 52,
    borderWidth: 1.5,
    borderColor: 'transparent',
    marginBottom: 8,
  },
  searchBarFocused: {
    backgroundColor: '#FFFFFF',
    borderColor: FigmaColors.primary,
    ...Platform.select({
      ios: {
        shadowColor: FigmaColors.primary,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 6,
      },
      android: {},
    }),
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
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: FigmaColors.text,
    height: '100%',
  },
  suggestionsContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginTop: 4,
    marginBottom: 24,
    ...Shadows.card,
  },
  suggestionsTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  clearSearchLink: {
    fontSize: 13,
    color: FigmaColors.primary,
    fontWeight: '700',
  },
  suggestionsHeader: {
    fontSize: 13,
    fontWeight: '700',
    color: FigmaColors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  emptySuggestionsContainer: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
  },
  emptySearchIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F1F5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptySuggestionsTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: FigmaColors.text,
    textAlign: 'center',
    marginBottom: 4,
  },
  emptySuggestionsSubtitle: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    textAlign: 'center',
    marginBottom: 14,
  },
  askDirectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FigmaColors.primary,
    paddingVertical: 12,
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
  pillsList: {
    gap: 8,
  },
  suggestionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFA',
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pillIcon: {
    marginRight: 10,
  },
  pillText: {
    fontSize: 14,
    color: FigmaColors.text,
    fontWeight: '500',
    flex: 1,
  },
  section: {
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: FigmaColors.text,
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
    paddingVertical: 24,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 180,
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
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  cardIllustration: {
    width: 72,
    height: 72,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: FigmaColors.text,
    textAlign: 'center',
    lineHeight: 21,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
});
