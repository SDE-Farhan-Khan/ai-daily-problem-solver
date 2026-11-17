import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Image,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors, BottomTabInset, Shadows } from '@/constants/theme';

interface SuggestionPill {
  id: string;
  iconName: keyof typeof Ionicons.glyphMap;
  text: string;
}

const SUGGESTIONS: SuggestionPill[] = [
  { id: '1', iconName: 'calendar-outline', text: 'I want to plan an event' },
  { id: '2', iconName: 'musical-notes-outline', text: 'I want new music to listen to...' },
  { id: '3', iconName: 'color-palette-outline', text: 'I want to make a picture' },
  { id: '4', iconName: 'bulb-outline', text: 'I need help brainstorming' },
  { id: '5', iconName: 'briefcase-outline', text: 'I need help finding a job' },
  { id: '6', iconName: 'mail-outline', text: 'I want to write an email' },
  { id: '7', iconName: 'videocam-outline', text: 'I want a new movie to watch' },
  { id: '8', iconName: 'people-outline', text: 'I need parenting advice' },
  { id: '9', iconName: 'gift-outline', text: 'Help me with gift ideas' },
];

export default function HomeScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const handleSelectSuggestion = (promptText: string) => {
    router.push({
      pathname: '/ask-ai',
      params: { initialPrompt: promptText },
    });
  };

  const handleCardPress = (category: string) => {
    if (category === 'explore') {
      router.push('/explore');
    } else {
      router.push({
        pathname: '/ask-ai',
        params: { initialCategory: category },
      });
    }
  };

  const filteredSuggestions = searchQuery.trim()
    ? SUGGESTIONS.filter((s) => s.text.toLowerCase().includes(searchQuery.toLowerCase()))
    : SUGGESTIONS;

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
              <Text style={styles.mainTitle}>Instant AI Solutions</Text>
              <Text style={styles.mainTitle}>for Everyday Work</Text>
            </View>
            <Pressable
              onPress={() => router.push('/settings')}
              style={({ pressed }) => [styles.settingsButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Settings"
            >
              <Ionicons name="settings-outline" size={26} color={FigmaColors.text} />
            </Pressable>
          </View>

          {/* Search Bar */}
          <View style={[styles.searchBar, isSearchFocused && styles.searchBarFocused]}>
            <Ionicons name="search-outline" size={20} color={FigmaColors.textMuted} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Ask AI or Search...."
              placeholderTextColor={FigmaColors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setIsSearchFocused(false)}
              returnKeyType="search"
              onSubmitEditing={() => {
                if (searchQuery.trim()) {
                  handleSelectSuggestion(searchQuery);
                }
              }}
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={FigmaColors.textMuted} />
              </Pressable>
            )}
          </View>

          {/* Search Suggestions (When focused or searching) */}
          {(isSearchFocused || searchQuery.length > 0) && (
            <View style={styles.suggestionsContainer}>
              <Text style={styles.suggestionsHeader}>Suggested Prompts</Text>
              <View style={styles.pillsList}>
                {filteredSuggestions.map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => handleSelectSuggestion(item.text)}
                    style={({ pressed }) => [
                      styles.suggestionPill,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons name={item.iconName} size={16} color={FigmaColors.primary} style={styles.pillIcon} />
                    <Text style={styles.pillText} numberOfLines={1}>
                      {item.text}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {/* Section: Daily Smart Guides */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Daily Smart Guides</Text>

            <View style={styles.gridContainer}>
              {/* Card 1: Fix Household Problems */}
              <Pressable
                onPress={() => handleCardPress('Fix Household Problems')}
                style={({ pressed }) => [styles.guideCard, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Fix Household Problems"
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
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: BottomTabInset + 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
    marginTop: 8,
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
    marginBottom: 24,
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
      android: {
        elevation: 2,
      },
    }),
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
    marginBottom: 24,
    ...Shadows.card,
  },
  suggestionsHeader: {
    fontSize: 14,
    fontWeight: '700',
    color: FigmaColors.textSecondary,
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
