import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Platform,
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
}

const CATEGORIES: ExploreCategory[] = [
  {
    id: 'household',
    title: 'Fix Household Problems',
    subtitle: 'Plumbing leaks, squeaky doors, wall repairs & quick home fixes',
    illustration: require('@/assets/illustrations/household.png'),
    gradientBg: ['#1A2D37', '#101F27'],
    defaultPrompt: 'My sink is draining slowly and making gurgling noises. How do I fix it safely at home?',
  },
  {
    id: 'cooking',
    title: 'Plan & Cook Meals',
    subtitle: 'Recipe ideas, pantry cooking, fast dinners & dietary adjustments',
    illustration: require('@/assets/illustrations/cooking.png'),
    gradientBg: ['#322017', '#1D130D'],
    defaultPrompt: 'I have eggs, spinach, canned tomatoes, and rice. What is a quick, high-protein meal I can cook in 20 minutes?',
  },
  {
    id: 'tech',
    title: 'Fix Tech Issues',
    subtitle: 'Wi-Fi drops, printer connection, slow laptops & device troubleshooting',
    illustration: require('@/assets/illustrations/tech.png'),
    gradientBg: ['#0E2A34', '#071A21'],
    defaultPrompt: 'My laptop Wi-Fi keeps disconnecting every 10 minutes while on battery. How do I diagnose and fix this?',
  },
  {
    id: 'finance',
    title: 'Manage Finances',
    subtitle: 'Weekly budget plans, cutting utility costs, debt payoff & smart saving',
    illustration: require('@/assets/illustrations/finance.png'),
    gradientBg: ['#132A26', '#0A1A17'],
    defaultPrompt: 'Create a simple 50/30/20 monthly budget breakdown and practical tips to reduce grocery spending by 15%.',
  },
];

export default function ExploreScreen() {
  const router = useRouter();

  const handleSelectCategory = (category: ExploreCategory) => {
    router.push({
      pathname: '/ask-ai',
      params: {
        initialCategory: category.title,
        initialPrompt: category.defaultPrompt,
      },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={FigmaColors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Explore More</Text>
        <View style={styles.headerPlaceholder} />
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.introText}>
          Select a category to get guided step-by-step solutions, required tools, and safety cautions.
        </Text>

        <View style={styles.cardsList}>
          {CATEGORIES.map((cat) => (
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
    paddingTop: 8,
    paddingBottom: BottomTabInset + 50,
  },
  introText: {
    fontSize: 14,
    color: FigmaColors.textSecondary,
    marginBottom: 20,
    lineHeight: 20,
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
