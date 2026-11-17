import React, { useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors, BottomTabInset, Shadows } from '@/constants/theme';

interface SavedGuide {
  id: string;
  title: string;
  category: string;
  format: string;
  difficulty: string;
  timeEstimate: string;
  progressPercent: number;
  illustration: any;
}

const INITIAL_SAVED_GUIDES: SavedGuide[] = [
  {
    id: '1',
    title: 'Diagnose Laptop Wi-Fi Issues',
    category: 'Tech',
    format: 'Steps',
    difficulty: 'Expert',
    timeEstimate: '20-30 min',
    progressPercent: 50,
    illustration: require('@/assets/illustrations/tech.png'),
  },
  {
    id: '2',
    title: 'Fix a Wobbly Ceiling Fan',
    category: 'Household',
    format: 'Checklist',
    difficulty: 'Detailed',
    timeEstimate: '10-20 min',
    progressPercent: 70,
    illustration: require('@/assets/illustrations/household.png'),
  },
  {
    id: '3',
    title: 'Time management and household coordination',
    category: 'Productivity',
    format: 'Checklist',
    difficulty: 'PRO',
    timeEstimate: '20-40 min',
    progressPercent: 15,
    illustration: require('@/assets/illustrations/cooking.png'),
  },
  {
    id: '4',
    title: '50/30/20 Monthly Household Budgeting',
    category: 'Finance',
    format: 'Steps',
    difficulty: 'Simple',
    timeEstimate: '15-25 min',
    progressPercent: 100,
    illustration: require('@/assets/illustrations/finance.png'),
  },
];

export default function SaveScreen() {
  const [savedGuides, setSavedGuides] = useState(INITIAL_SAVED_GUIDES);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const handleDeleteItem = (id: string) => {
    setSavedGuides((prev) => prev.filter((g) => g.id !== id));
    showToast('Removed from Save List');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Save List</Text>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.headerSubtext}>
          Track your ongoing fixes, checklists, and saved AI guides.
        </Text>

        <View style={styles.guidesList}>
          {savedGuides.map((guide) => (
            <View key={guide.id} style={styles.guideCard}>
              <View style={styles.cardTopRow}>
                {/* Thumbnail */}
                <View style={styles.thumbnailWrapper}>
                  <Image source={guide.illustration} style={styles.thumbnail} resizeMode="contain" />
                </View>

                {/* Info */}
                <View style={styles.cardInfo}>
                  <View style={styles.titleAndMenuRow}>
                    <Text style={styles.guideTitle} numberOfLines={2}>
                      {guide.title}
                    </Text>
                    <Pressable
                      onPress={() => handleDeleteItem(guide.id)}
                      style={styles.menuButton}
                      hitSlop={8}
                    >
                      <Ionicons name="ellipsis-vertical" size={18} color={FigmaColors.textSecondary} />
                    </Pressable>
                  </View>

                  {/* Badges */}
                  <View style={styles.badgesRow}>
                    <View style={styles.tagBadge}>
                      <Text style={styles.tagText}>{guide.format}</Text>
                    </View>
                    <View style={[styles.tagBadge, styles.difficultyBadge]}>
                      <Text style={styles.difficultyText}>{guide.difficulty}</Text>
                    </View>
                    <Text style={styles.timeText}>{guide.timeEstimate}</Text>
                  </View>

                  {/* Progress Bar */}
                  <View style={styles.progressContainer}>
                    <View style={styles.progressBarTrack}>
                      <View
                        style={[
                          styles.progressBarFill,
                          { width: `${guide.progressPercent}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.progressLabel}>
                      {guide.progressPercent}% Complete
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Toast Notification */}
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
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: FigmaColors.text,
    letterSpacing: -0.4,
  },
  headerSubtext: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    marginBottom: 16,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: BottomTabInset + 40,
  },
  guidesList: {
    gap: 16,
  },
  guideCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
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
        borderColor: '#E2EBEA',
      },
    }),
  },
  cardTopRow: {
    flexDirection: 'row',
    gap: 14,
  },
  thumbnailWrapper: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: '#F3F8F8',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2EBEA',
  },
  thumbnail: {
    width: 44,
    height: 44,
  },
  cardInfo: {
    flex: 1,
    justifyContent: 'space-between',
  },
  titleAndMenuRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  guideTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: FigmaColors.text,
    lineHeight: 20,
  },
  menuButton: {
    padding: 2,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 8,
  },
  tagBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#F1F5F5',
  },
  tagText: {
    fontSize: 11,
    color: FigmaColors.textSecondary,
    fontWeight: '600',
  },
  difficultyBadge: {
    backgroundColor: '#E0F2F1',
  },
  difficultyText: {
    fontSize: 11,
    color: FigmaColors.primaryDark,
    fontWeight: '700',
  },
  timeText: {
    fontSize: 11,
    color: FigmaColors.textMuted,
  },
  progressContainer: {
    gap: 4,
    marginTop: 2,
  },
  progressBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E8EEEE',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: FigmaColors.primary,
    borderRadius: 3,
  },
  progressLabel: {
    fontSize: 10,
    color: FigmaColors.textMuted,
    textAlign: 'right',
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
});
