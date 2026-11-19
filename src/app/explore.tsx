import React, { useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Platform,
  TextInput,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors, BottomTabInset, Shadows } from '@/constants/theme';

interface ExploreCategory {
  id: string;
  title: string;
  subtitle: string;
  illustration: any;
  gradientBg: [string, string];
  defaultPrompt: string;
  keywords: string[];
}

const CATEGORIES: ExploreCategory[] = [
  {
    id: 'household',
    title: 'Fix Household Problems',
    subtitle: 'Plumbing leaks, squeaky doors, wall repairs & quick home fixes',
    illustration: require('@/assets/illustrations/household.png'),
    gradientBg: ['#1A2D37', '#101F27'],
    defaultPrompt: 'My sink is draining slowly and making gurgling noises. How do I fix it safely at home?',
    keywords: ['plumbing', 'sink', 'leak', 'door', 'drain', 'toilet', 'pipe', 'dishwasher', 'repair', 'clean'],
  },
  {
    id: 'cooking',
    title: 'Plan & Cook Meals',
    subtitle: 'Recipe ideas, pantry cooking, fast dinners & dietary adjustments',
    illustration: require('@/assets/illustrations/cooking.png'),
    gradientBg: ['#322017', '#1D130D'],
    defaultPrompt: 'I have eggs, spinach, canned tomatoes, and rice. What is a quick, high-protein meal I can cook in 20 minutes?',
    keywords: ['recipe', 'food', 'dinner', 'dinner', 'lunch', 'breakfast', 'diet', 'vegetables', 'meat', 'bake'],
  },
  {
    id: 'tech',
    title: 'Fix Tech Issues',
    subtitle: 'Wi-Fi drops, printer connection, slow laptops & device troubleshooting',
    illustration: require('@/assets/illustrations/tech.png'),
    gradientBg: ['#0E2A34', '#071A21'],
    defaultPrompt: 'My laptop Wi-Fi keeps disconnecting every 10 minutes while on battery. How do I diagnose and fix this?',
    keywords: ['wifi', 'internet', 'laptop', 'computer', 'phone', 'printer', 'router', 'windows', 'battery', 'device'],
  },
  {
    id: 'finance',
    title: 'Manage Finances',
    subtitle: 'Weekly budget plans, cutting utility costs, debt payoff & smart saving',
    illustration: require('@/assets/illustrations/finance.png'),
    gradientBg: ['#132A26', '#0A1A17'],
    defaultPrompt: 'Create a simple 50/30/20 monthly budget breakdown and practical tips to reduce grocery spending by 15%.',
    keywords: ['budget', 'money', 'save', 'saving', 'debt', 'bills', 'groceries', 'utilities', 'expenses', 'plan'],
  },
];

export default function ExploreScreen() {
  const router = useRouter();
  const searchInputRef = useRef<any>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return CATEGORIES;
    const q = searchQuery.toLowerCase().trim();
    return CATEGORIES.filter(
      (cat) =>
        cat.title.toLowerCase().includes(q) ||
        cat.subtitle.toLowerCase().includes(q) ||
        cat.defaultPrompt.toLowerCase().includes(q) ||
        cat.keywords.some((k) => k.includes(q))
    );
  }, [searchQuery]);

  const handleSelectCategory = (category: ExploreCategory) => {
    Keyboard.dismiss();
    router.navigate({
      pathname: '/ask-ai',
      params: {
        initialCategory: category.title,
        initialPrompt: category.defaultPrompt,
      },
    });
  };

  const handleAskDirect = () => {
    Keyboard.dismiss();
    router.navigate({
      pathname: '/ask-ai',
      params: {
        initialPrompt: searchQuery.trim(),
        initialCategory: 'General Fix',
      },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.navigate('/');
            }
          }}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={FigmaColors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Explore More</Text>
        <View style={styles.headerPlaceholder} />
      </View>

      {/* Search Bar - Clean View container so Android soft keyboard does not get dismissed by parent touch handlers */}
      <View
        style={styles.searchBar}
        accessibilityRole="search"
      >
        <Ionicons name="search-outline" size={20} color={FigmaColors.textMuted} style={styles.searchIcon} />
        <TextInput
          ref={searchInputRef}
          style={styles.searchInput}
          placeholder="Search categories or problem topics..."
          placeholderTextColor={FigmaColors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
          blurOnSubmit={false}
          onSubmitEditing={() => {
            if (searchQuery.trim() && filteredCategories.length === 0) {
              handleAskDirect();
            }
          }}
        />
        {searchQuery.length > 0 && (
          <Pressable
            onPress={() => {
              setSearchQuery('');
              Keyboard.dismiss();
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Ionicons name="close-circle" size={18} color={FigmaColors.textMuted} />
          </Pressable>
        )}
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Text style={styles.introText}>
          Select a category to get guided step-by-step solutions, required tools, and safety cautions.
        </Text>

        {filteredCategories.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="search-outline" size={32} color={FigmaColors.textMuted} />
            </View>
            <Text style={styles.emptyTitle}>No categories match "{searchQuery}"</Text>
            <Text style={styles.emptySubtitle}>
              You can ask AI to solve this problem directly without a pre-set category.
            </Text>

            <Pressable
              onPress={handleAskDirect}
              style={({ pressed }) => [styles.askDirectButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`Ask AI about: ${searchQuery}`}
            >
              <Ionicons name="sparkles" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.askDirectButtonText} numberOfLines={1}>
                Ask AI: "{searchQuery}"
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setSearchQuery('')}
              style={({ pressed }) => [styles.clearFilterButton, pressed && styles.pressed]}
            >
              <Text style={styles.clearFilterText}>Clear search filter</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.cardsList}>
            {filteredCategories.map((cat) => (
              <Pressable
                key={cat.id}
                onPress={() => handleSelectCategory(cat)}
                style={({ pressed }) => [
                  styles.categoryCard,
                  { backgroundColor: cat.gradientBg[0] },
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={cat.title}
              >
                <View style={styles.cardGlowOverlay} />

                <View style={styles.cardHeaderRow}>
                  <View style={styles.illustrationContainer}>
                    <Image source={cat.illustration} style={styles.illustration} resizeMode="contain" />
                  </View>
                  <View style={styles.arrowIconWrapper}>
                    <Ionicons name="arrow-forward-circle" size={28} color={FigmaColors.primary} />
                  </View>
                </View>

                <View style={styles.cardTextContent}>
                  <Text style={styles.cardTitle}>{cat.title}</Text>
                  <Text style={styles.cardSubtitle}>{cat.subtitle}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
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
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: FigmaColors.text,
    letterSpacing: -0.3,
  },
  headerPlaceholder: {
    width: 40,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: BottomTabInset + 50,
  },
  introText: {
    fontSize: 14,
    color: FigmaColors.textSecondary,
    marginBottom: 16,
    lineHeight: 20,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    marginHorizontal: 20,
    paddingHorizontal: 16,
    height: 50,
    borderWidth: 1.5,
    borderColor: '#D4E2E0',
    marginBottom: 12,
    ...Shadows.card,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: FigmaColors.text,
    height: '100%',
  },
  emptyContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    marginTop: 8,
    ...Shadows.card,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F1F5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: FigmaColors.text,
    textAlign: 'center',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 18,
  },
  askDirectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FigmaColors.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 20,
    width: '100%',
    marginBottom: 10,
    ...Shadows.raisedButton,
  },
  askDirectButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    flexShrink: 1,
  },
  clearFilterButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  clearFilterText: {
    fontSize: 13,
    fontWeight: '600',
    color: FigmaColors.textSecondary,
  },
  cardsList: {
    gap: 16,
  },
  categoryCard: {
    borderRadius: 24,
    padding: 20,
    minHeight: 160,
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  cardGlowOverlay: {
    position: 'absolute',
    top: -30,
    right: -30,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(0, 177, 160, 0.08)',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  illustrationContainer: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  illustration: {
    width: 52,
    height: 52,
  },
  arrowIconWrapper: {
    opacity: 0.9,
  },
  cardTextContent: {
    gap: 6,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  cardSubtitle: {
    fontSize: 13,
    color: '#D1E1DF',
    lineHeight: 18,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
});
