import { BottomTabInset, FigmaColors, Shadows } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { useState, useCallback } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ConversationHistoryItem,
  getConversations,
  deleteConversation,
  deleteAllConversations,
} from '@/services/history-service';
import { setLatestSolution, setLatestImageUri } from '@/services/solution-store';

export default function HistoryScreen() {
  const router = useRouter();
  const [historyItems, setHistoryItems] = useState<ConversationHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & Selected Item
  const [itemToDelete, setItemToDelete] = useState<ConversationHistoryItem | null>(null);
  const [isDeleteAllModalVisible, setIsDeleteAllModalVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      setIsLoading(true);
      const items = await getConversations();
      setHistoryItems(items);
    } catch (err: any) {
      console.warn('[HistoryScreen] Failed to load history:', err?.message || err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory])
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const handleCopyPrompt = (text: string) => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast('Prompt copied to clipboard');
  };

  const handleCardPress = (item: ConversationHistoryItem) => {
    if (item.solution) {
      setLatestSolution(item.solution);
      setLatestImageUri(item.solution.attachedImageUri || null);
    }
    router.push({
      pathname: '/result',
      params: {
        prompt: item.query,
        category: item.solution?.category || 'History',
        solutionId: item.id,
        attachedImage: item.solution?.attachedImageUri || undefined,
      },
    });
  };

  const handleConfirmDeleteOne = async () => {
    if (itemToDelete) {
      const targetId = itemToDelete.id;
      setItemToDelete(null);
      // Optimistic UI update
      setHistoryItems((prev) => prev.filter((i) => i.id !== targetId));
      showToast('Delete Successfully');
      try {
        await deleteConversation(targetId);
      } catch (err) {
        console.warn('[HistoryScreen] Delete single error:', err);
        loadHistory();
      }
    }
  };

  const handleConfirmDeleteAll = async () => {
    setIsDeleteAllModalVisible(false);
    // Optimistic UI update
    setHistoryItems([]);
    showToast('Delete All Successfully');
    try {
      await deleteAllConversations();
    } catch (err) {
      console.warn('[HistoryScreen] Delete all error:', err);
      loadHistory();
    }
  };

  const filteredItems = searchQuery.trim()
    ? historyItems.filter((i) => i.query.toLowerCase().includes(searchQuery.toLowerCase()))
    : historyItems;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Header */}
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

        <Text style={styles.headerTitle}>Prompt History</Text>

        {historyItems.length > 0 ? (
          <Pressable
            onPress={() => setIsDeleteAllModalVisible(true)}
            style={({ pressed }) => [styles.headerTrashButton, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Delete All Prompts"
          >
            <Ionicons name="trash-outline" size={24} color={FigmaColors.destructive} />
          </Pressable>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      {/* Search Input */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={20} color={FigmaColors.textMuted} style={{ marginRight: 10 }} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search history..."
          placeholderTextColor={FigmaColors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <Pressable onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={FigmaColors.textMuted} />
          </Pressable>
        )}
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {isLoading && historyItems.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={FigmaColors.primary} />
            <Text style={styles.loadingText}>Loading history...</Text>
          </View>
        ) : filteredItems.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name={searchQuery.trim() ? 'search-outline' : 'time-outline'}
                size={36}
                color={FigmaColors.primary}
              />
            </View>
            <Text style={styles.emptyTitle}>
              {searchQuery.trim()
                ? `No results for "${searchQuery}"`
                : 'No prompts in history'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {searchQuery.trim()
                ? 'Try a different search term or clear the filter.'
                : 'When you ask AI for solutions, your questions and plans are archived here.'}
            </Text>
            {searchQuery.trim() ? (
              <Pressable
                onPress={() => setSearchQuery('')}
                style={({ pressed }) => [styles.emptyAskButton, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Clear Search"
              >
                <Text style={styles.emptyAskButtonText}>Clear Search</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => router.push('/ask-ai')}
                style={({ pressed }) => [styles.emptyAskButton, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Ask AI a Question"
              >
                <Text style={styles.emptyAskButtonText}>Ask AI a Question</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={styles.cardsList}>
            {filteredItems.map((item) => (
              <View key={item.id} style={styles.historyCard}>
                {/* Main Card Clickable Body */}
                <Pressable
                  onPress={() => handleCardPress(item)}
                  style={({ pressed }) => [styles.cardMainPressable, pressed && styles.cardPressed]}
                  accessibilityRole="button"
                  accessibilityLabel={item.query}
                >
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.questionBadge}>
                      <Text style={styles.questionMarkText}>?</Text>
                    </View>
                    <Text style={styles.queryText} numberOfLines={3}>
                      {item.query}
                    </Text>
                  </View>

                  {/* Footer tags and date */}
                  <View style={styles.cardFooterRow}>
                    <Text style={styles.dateText}>{item.date}</Text>
                    <View style={styles.footerBadges}>
                      {item.solution?.isInternetSearch && (
                        <View style={styles.webBadgeRow}>
                          <Ionicons name="globe-outline" size={12} color="#0D9488" style={{ marginRight: 3 }} />
                          <Text style={styles.webBadgeText}>Web</Text>
                        </View>
                      )}
                      <Text style={styles.metaBadgeText}>{item.tone}</Text>
                      <Text style={styles.metaBadgeText}>{item.format}</Text>
                    </View>
                  </View>
                </Pressable>

                {/* Sibling Copy Action (Top Right) */}
                <Pressable
                  onPress={() => handleCopyPrompt(item.query)}
                  style={({ pressed }) => [styles.copyButton, pressed && styles.pressed]}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Copy prompt"
                >
                  <Ionicons name="copy-outline" size={18} color={FigmaColors.textSecondary} />
                </Pressable>

                {/* Sibling Delete Action (Bottom Right) */}
                <Pressable
                  onPress={() => setItemToDelete(item)}
                  style={({ pressed }) => [styles.trashSmallButton, pressed && styles.pressed]}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Delete item"
                >
                  <Ionicons name="trash-outline" size={18} color={FigmaColors.destructive} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Modal: Delete Single Prompt */}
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

            <Text style={styles.dialogTitle}>Delete this Prompt?</Text>
            <Text style={styles.dialogSubtitle}>This action can't be undone.</Text>

            {itemToDelete && (
              <View style={styles.previewCard}>
                <View style={styles.previewTopRow}>
                  <View style={styles.questionSmallBadge}>
                    <Text style={styles.questionSmallText}>?</Text>
                  </View>
                  <Text style={styles.previewQueryText} numberOfLines={3}>
                    {itemToDelete.query}
                  </Text>
                </View>
                <View style={styles.previewFooterRow}>
                  <Text style={styles.previewDateText}>{itemToDelete.date}</Text>
                  <Text style={styles.previewMetaText}>{itemToDelete.tone}</Text>
                  <Text style={styles.previewMetaText}>{itemToDelete.format}</Text>
                </View>
              </View>
            )}

            <Pressable
              onPress={handleConfirmDeleteOne}
              style={({ pressed }) => [styles.deletePrimaryButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Confirm delete"
            >
              <Text style={styles.deletePrimaryText}>Delete Prompt</Text>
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

      {/* Modal: Delete All Prompts */}
      <Modal
        visible={isDeleteAllModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsDeleteAllModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.dialogCard}>
            <View style={styles.trashCircleBadge}>
              <Ionicons name="trash-outline" size={28} color={FigmaColors.destructive} />
            </View>

            <Text style={styles.dialogTitle}>Delete All Prompt?</Text>
            <Text style={styles.dialogSubtitle}>This action can't be undone.</Text>

            <View style={styles.counterCard}>
              <View style={styles.questionSmallBadge}>
                <Text style={styles.questionSmallText}>?</Text>
              </View>
              <Text style={styles.counterLabel}>Total Prompts</Text>
              <Text style={styles.counterNumber}>{historyItems.length}</Text>
            </View>

            <Pressable
              onPress={handleConfirmDeleteAll}
              style={({ pressed }) => [styles.deletePrimaryButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Confirm delete all"
            >
              <Text style={styles.deletePrimaryText}>Delete All</Text>
            </Pressable>

            <Pressable
              onPress={() => setIsDeleteAllModalVisible(false)}
              style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Cancel delete all"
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
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: FigmaColors.text,
    letterSpacing: -0.3,
  },
  headerTrashButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginHorizontal: 20,
    paddingHorizontal: 16,
    height: 48,
    borderWidth: 1,
    borderColor: '#D4E2E0',
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: FigmaColors.text,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: BottomTabInset + 40,
  },
  cardsList: {
    gap: 14,
  },
  historyCard: {
    backgroundColor: FigmaColors.cardTint,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#CDE5E2',
    position: 'relative',
    ...Shadows.card,
  },
  cardMainPressable: {
    paddingRight: 28, // Leave room for top-right copy icon
  },
  copyButton: {
    position: 'absolute',
    top: 14,
    right: 14,
    padding: 4,
    zIndex: 10,
  },
  trashSmallButton: {
    position: 'absolute',
    bottom: 12,
    right: 14,
    padding: 4,
    zIndex: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  questionBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: FigmaColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  questionMarkText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  queryText: {
    flex: 1,
    fontSize: 13,
    color: FigmaColors.text,
    lineHeight: 18,
    fontWeight: '500',
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: 'rgba(0, 177, 160, 0.12)',
    paddingRight: 28, // Leave room for bottom-right trash icon
  },
  dateText: {
    fontSize: 12,
    color: FigmaColors.textMuted,
  },
  footerBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  webBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  webBadgeText: {
    fontSize: 11,
    color: '#0F766E',
    fontWeight: '700',
  },
  metaBadgeText: {
    fontSize: 12,
    color: FigmaColors.textSecondary,
    fontWeight: '500',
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
  emptyAskButton: {
    backgroundColor: FigmaColors.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 20,
    marginTop: 8,
    ...Shadows.raisedButton,
  },
  emptyAskButtonText: {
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
  },
  previewCard: {
    width: '100%',
    backgroundColor: '#EDF7F6',
    borderRadius: 18,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#D4EAE7',
  },
  previewTopRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  questionSmallBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: FigmaColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  questionSmallText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  previewQueryText: {
    flex: 1,
    fontSize: 12,
    color: FigmaColors.text,
    lineHeight: 16,
  },
  previewFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: 'rgba(0, 177, 160, 0.1)',
  },
  previewDateText: {
    fontSize: 11,
    color: FigmaColors.textMuted,
  },
  previewMetaText: {
    fontSize: 11,
    color: FigmaColors.textSecondary,
  },
  counterCard: {
    width: '100%',
    backgroundColor: '#FFF5F5',
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FED7D7',
    marginBottom: 20,
    gap: 4,
  },
  counterLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: FigmaColors.text,
    marginTop: 4,
  },
  counterNumber: {
    fontSize: 32,
    fontWeight: '800',
    color: FigmaColors.text,
  },
  deletePrimaryButton: {
    width: '100%',
    backgroundColor: FigmaColors.destructive,
    borderRadius: 16,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  deletePrimaryText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cancelButton: {
    paddingVertical: 10,
  },
  cancelText: {
    fontSize: 15,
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
