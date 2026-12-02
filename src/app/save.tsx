import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Modal,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors, BottomTabInset, Shadows } from '@/constants/theme';
import CustomBottomTabBar from '@/components/custom-bottom-tab-bar';
import {
  SavedSolutionItem,
  getSavedSolutions,
  removeSavedSolution,
  getCategoryIllustration,
} from '@/services/saved-solutions-service';
import { setLatestSolution, setLatestImageUri } from '@/services/solution-store';
import { SolutionResponse } from '@/services/solution-service';

export default function SaveScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomClearance = BottomTabInset + Math.max(insets.bottom, 12) + 20;
  const [savedGuides, setSavedGuides] = useState<SavedSolutionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [itemToDelete, setItemToDelete] = useState<SavedSolutionItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const loadSavedGuides = useCallback(async () => {
    try {
      setIsLoading(true);
      const items = await getSavedSolutions();
      setSavedGuides(items);
    } catch (err: any) {
      console.warn('[SaveScreen] Failed to load saved guides:', err?.message || err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSavedGuides();
    }, [loadSavedGuides])
  );

  const handleOpenGuide = (guide: SavedSolutionItem) => {
    if (guide.solution) {
      const restoredSolution: SolutionResponse = {
        ...guide.solution,
        steps: guide.steps || guide.solution.steps,
      };
      setLatestSolution(restoredSolution);
      setLatestImageUri(guide.solution.attachedImageUri || null);
    }
    router.push({
      pathname: '/result',
      params: {
        prompt: guide.originalQuestion || guide.title,
        category: guide.category,
        solutionId: guide.id,
        attachedImage: guide.solution?.attachedImageUri || undefined,
      },
    });
  };

  const handleConfirmDelete = async () => {
    if (itemToDelete) {
      const targetId = itemToDelete.id;
      setItemToDelete(null);
      // Optimistic UI update
      setSavedGuides((prev) => prev.filter((g) => g.id !== targetId));
      showToast('Delete Successfully');
      try {
        await removeSavedSolution(targetId);
      } catch (err) {
        console.warn('[SaveScreen] Remove error:', err);
        loadSavedGuides();
      }
    }
  };

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Pressable
          onPress={handleGoBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={6}
        >
          <Ionicons name="arrow-back" size={22} color={FigmaColors.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          Save List
        </Text>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomClearance }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.headerSubtext}>
          Track your ongoing fixes, checklists, and saved AI guides.
        </Text>

        {isLoading && savedGuides.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={FigmaColors.primary} />
            <Text style={styles.loadingText}>Loading saved guides...</Text>
          </View>
        ) : savedGuides.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="bookmark-outline" size={36} color={FigmaColors.primary} />
            </View>
            <Text style={styles.emptyTitle}>No Saved Guides</Text>
            <Text style={styles.emptySubtitle}>
              When you generate a solution or checklist, tap the bookmark icon to save it here.
            </Text>
            <Pressable
              onPress={() => router.push('/ask-ai')}
              style={({ pressed }) => [styles.emptyExploreButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Create a Plan with AI"
            >
              <Text style={styles.emptyExploreButtonText}>Create a Plan with AI</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.guidesList}>
            {savedGuides.map((guide) => (
              <View key={guide.id} style={styles.guideCard}>
                {/* Main Card Clickable Body */}
                <Pressable
                  onPress={() => handleOpenGuide(guide)}
                  style={({ pressed }) => [styles.cardMainPressable, pressed && styles.cardPressed]}
                  accessibilityRole="button"
                  accessibilityLabel={`Open guide ${guide.title}`}
                >
                  {/* Thumbnail */}
                  <View style={styles.thumbnailWrapper}>
                    <Image
                      source={getCategoryIllustration(guide.category)}
                      style={styles.thumbnail}
                      resizeMode="contain"
                    />
                  </View>

                  {/* Info */}
                  <View style={styles.cardInfo}>
                    <Text style={styles.guideTitle} numberOfLines={2}>
                      {guide.title}
                    </Text>

                    {/* Badges */}
                    <View style={styles.badgesRow}>
                      {guide.solution?.isInternetSearch && (
                        <View style={[styles.tagBadge, styles.webTagBadge]}>
                          <Ionicons name="globe-outline" size={10} color="#0F766E" style={{ marginRight: 3 }} />
                          <Text style={styles.webTagText}>Web</Text>
                        </View>
                      )}
                      <View style={styles.tagBadge}>
                        <Text style={styles.tagText}>{guide.outputFormat}</Text>
                      </View>
                      <View style={[styles.tagBadge, styles.difficultyBadge]}>
                        <Text style={styles.difficultyText}>{guide.responseLevel}</Text>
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
                </Pressable>

                {/* Sibling Delete Action (Not nested) */}
                <Pressable
                  onPress={() => setItemToDelete(guide)}
                  style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${guide.title}`}
                >
                  <Ionicons name="trash-outline" size={18} color={FigmaColors.destructive} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Modal: Delete Item Confirmation */}
      <Modal
        visible={itemToDelete !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setItemToDelete(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.dialogCard}>
            <View style={styles.trashCircleBadge}>
              <Ionicons name="trash-outline" size={28} color={FigmaColors.destructive} />
            </View>

            <Text style={styles.dialogTitle}>Remove from Saved?</Text>
            <Text style={styles.dialogSubtitle}>You can always regenerate this plan anytime.</Text>

            {itemToDelete && (
              <View style={styles.previewSnippet}>
                <Text style={styles.previewSnippetTitle} numberOfLines={2}>
                  {itemToDelete.title}
                </Text>
              </View>
            )}

            <Pressable
              onPress={handleConfirmDelete}
              style={({ pressed }) => [styles.deletePrimaryButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Confirm delete"
            >
              <Text style={styles.deletePrimaryText}>Remove Guide</Text>
            </Pressable>

            <Pressable
              onPress={() => setItemToDelete(null)}
              style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Cancel delete"
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Toast Notification */}
      {toastMessage && (
        <View style={styles.toastContainer}>
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      )}

      {/* Floating Bottom Navigation Bar (Figma 3-Tab Bar) */}
      <CustomBottomTabBar currentTab="save" />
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
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 6,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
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
    flex: 1,
    fontSize: 26,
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
    position: 'relative',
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
  cardMainPressable: {
    flexDirection: 'row',
    gap: 14,
    paddingRight: 28, // Room for delete icon on the top right
  },
  deleteButton: {
    position: 'absolute',
    top: 14,
    right: 14,
    padding: 6,
    zIndex: 10,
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
  guideTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: FigmaColors.text,
    lineHeight: 20,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 8,
  },
  tagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#F1F5F5',
  },
  webTagBadge: {
    backgroundColor: '#CCFBF1',
  },
  webTagText: {
    fontSize: 11,
    color: '#0F766E',
    fontWeight: '700',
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
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: FigmaColors.textSecondary,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#E0F2F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: FigmaColors.text,
  },
  emptySubtitle: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 18,
  },
  emptyExploreButton: {
    backgroundColor: FigmaColors.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 20,
    marginTop: 8,
    ...Shadows.raisedButton,
  },
  emptyExploreButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    ...Shadows.modal,
  },
  trashCircleBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: FigmaColors.destructiveTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  dialogTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: FigmaColors.text,
  },
  dialogSubtitle: {
    fontSize: 13,
    color: FigmaColors.textSecondary,
    marginTop: 4,
    marginBottom: 16,
    textAlign: 'center',
  },
  previewSnippet: {
    width: '100%',
    backgroundColor: '#F8FAFA',
    padding: 12,
    borderRadius: 14,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  previewSnippetTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: FigmaColors.text,
  },
  deletePrimaryButton: {
    width: '100%',
    backgroundColor: FigmaColors.destructive,
    borderRadius: 16,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  deletePrimaryText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cancelButton: {
    paddingVertical: 8,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: FigmaColors.destructive,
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
  cardPressed: {
    opacity: 0.85,
  },
  pressed: {
    opacity: 0.7,
  },
});
