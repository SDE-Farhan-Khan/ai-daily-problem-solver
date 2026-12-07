import ScalePressable from '@/components/scale-pressable';
import { FigmaColors } from '@/constants/theme';
import { getYouTubeThumbnailUrl } from '@/utils/youtube-preview';
import { Ionicons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';

export interface YouTubePreviewCardProps {
  videoId: string;
  url: string;
  title?: string;
  authorName?: string;
  thumbnailUrl?: string;
  /** 'compact' renders the strict Figma 3-column Related Guides card (white rounded card, inset thumbnail, centered 2-line title, no overlays). */
  variant?: 'default' | 'compact';
  onOpenError?: (message: string) => void;
}

/**
 * Reusable YouTube thumbnail preview card.
 * - 'compact': matches the exact Figma "Related Guides (YouTube Links)" 3-column thumbnail card.
 * - 'default': full-width 16:9 preview card for inline prose / Web Sources citations.
 */
const YouTubePreviewCard = React.memo(function YouTubePreviewCard({
  videoId,
  url,
  title,
  authorName,
  thumbnailUrl: customThumbnailUrl,
  variant = 'default',
  onOpenError,
}: YouTubePreviewCardProps) {
  const [thumbnailFailed, setThumbnailFailed] = useState(false);
  const openingRef = useRef(false);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reset fallback state if the card is ever reused for a different video ID
  useEffect(() => {
    setThumbnailFailed(false);
  }, [videoId]);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) {
        clearTimeout(cooldownTimerRef.current);
        cooldownTimerRef.current = null;
      }
    };
  }, []);

  const displayTitle = title?.trim() || 'Watch on YouTube';
  const hasCustomTitle = Boolean(title?.trim());
  const displaySubtitle = authorName?.trim()
    ? `${authorName.trim()} · YouTube`
    : hasCustomTitle
      ? 'Watch on YouTube'
      : 'YouTube Video';
  const thumbnailUrl = customThumbnailUrl || getYouTubeThumbnailUrl(videoId);

  const handlePress = useCallback(async () => {
    if (openingRef.current) return;
    openingRef.current = true;
    try {
      await Linking.openURL(url);
    } catch (err) {
      console.warn('[YouTubePreviewCard] Could not open URL:', url, err);
      onOpenError?.('Unable to open YouTube video');
    } finally {
      if (cooldownTimerRef.current) {
        clearTimeout(cooldownTimerRef.current);
      }
      cooldownTimerRef.current = setTimeout(() => {
        openingRef.current = false;
        cooldownTimerRef.current = null;
      }, 500);
    }
  }, [onOpenError, url]);

  const handleImageError = useCallback(() => {
    setThumbnailFailed(true);
  }, []);

  // Strict Figma compact card for the 3-column "Related Guides (YouTube Links)" row:
  // white rounded rectangle, inset 16:9 real thumbnail at top, centered 2-line title below,
  // no oversized play overlay, no YouTube badge, no visible URL.
  if (variant === 'compact') {
    return (
      <ScalePressable
        containerStyle={styles.compactSlot}
        scaleTo={0.96}
        cooldownMs={600}
        onPress={handlePress}
        style={({ pressed }) => [styles.compactCard, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={`${displayTitle}, open on YouTube`}
      >
        <View style={styles.compactThumbnailFrame}>
          {thumbnailFailed ? (
            <View style={styles.compactThumbnailFallback}>
              <Ionicons name="videocam-outline" size={20} color={FigmaColors.textMuted} />
            </View>
          ) : (
            <ExpoImage
              source={{ uri: thumbnailUrl }}
              style={styles.thumbnailImage}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={150}
              onError={handleImageError}
            />
          )}
        </View>
        <View style={styles.compactTitleWrap}>
          <Text style={styles.compactTitle} numberOfLines={2} ellipsizeMode="tail">
            {displayTitle}
          </Text>
        </View>
      </ScalePressable>
    );
  }

  // Clean fallback card when thumbnail cannot be loaded (no empty container or broken image icon)
  if (thumbnailFailed) {
    return (
      <ScalePressable
        scaleTo={0.98}
        cooldownMs={600}
        onPress={handlePress}
        style={({ pressed }) => [styles.fallbackCard, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={`${displayTitle}, open on YouTube`}
      >
        <View style={styles.fallbackIconCircle}>
          <Ionicons name="logo-youtube" size={18} color="#DC2626" />
        </View>
        <View style={styles.fallbackTextContainer}>
          <Text style={styles.fallbackTitle} numberOfLines={2}>
            {displayTitle}
          </Text>
          <Text style={styles.fallbackUrl} numberOfLines={1}>
            {url}
          </Text>
        </View>
        <Ionicons name="open-outline" size={16} color={FigmaColors.primary} />
      </ScalePressable>
    );
  }

  return (
    <ScalePressable
      scaleTo={0.97}
      cooldownMs={600}
      onPress={handlePress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="link"
      accessibilityLabel={`${displayTitle}, watch on YouTube`}
    >
      {/* 16:9 Thumbnail Container with Play Icon Overlay */}
      <View style={styles.thumbnailFrame}>
        <ExpoImage
          source={{ uri: thumbnailUrl }}
          style={styles.thumbnailImage}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={150}
          onError={handleImageError}
        />

        {/* Subtle dark scrim for crisp play-icon contrast */}
        <View style={styles.thumbnailScrim} pointerEvents="none" />

        {/* Centered Play Button Overlay */}
        <View style={styles.playOverlayContainer} pointerEvents="none">
          <View style={styles.playCircle}>
            <Ionicons name="play" size={22} color="#FFFFFF" style={styles.playIconOffset} />
          </View>
        </View>

        {/* Subtle YouTube corner pill */}
        <View style={styles.youtubeCornerPill} pointerEvents="none">
          <Ionicons name="logo-youtube" size={12} color="#EF4444" />
          <Text style={styles.youtubeCornerText}>YouTube</Text>
        </View>
      </View>

      {/* Clean Figma Footer */}
      <View style={styles.footer}>
        <Text style={styles.title} numberOfLines={2}>
          {displayTitle}
        </Text>
        <View style={styles.metaRow}>
          <View style={styles.metaLeft}>
            <Ionicons name="logo-youtube" size={13} color="#DC2626" />
            <Text style={styles.metaLabel} numberOfLines={1}>
              {displaySubtitle}
            </Text>
          </View>
          <Text style={styles.openActionText}>Open ↗</Text>
        </View>
      </View>
    </ScalePressable>
  );
});

export default YouTubePreviewCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2EBEA',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  thumbnailFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#0F172A',
    position: 'relative',
    overflow: 'hidden',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  thumbnailScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.16)',
  },
  playOverlayContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIconOffset: {
    marginLeft: 2,
  },
  youtubeCornerPill: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  youtubeCornerText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  footer: {
    paddingHorizontal: 13,
    paddingVertical: 11,
    backgroundColor: '#F8FAFA',
    gap: 4,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '700',
    color: FigmaColors.text,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  metaLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: FigmaColors.textSecondary,
  },
  openActionText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: FigmaColors.primary,
  },
  fallbackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFA',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2EBEA',
  },
  fallbackIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  fallbackTextContainer: {
    flex: 1,
    marginRight: 8,
  },
  fallbackTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: FigmaColors.text,
    lineHeight: 18,
    marginBottom: 2,
  },
  fallbackUrl: {
    fontSize: 11,
    fontWeight: '500',
    color: FigmaColors.primary,
  },
  compactSlot: {
    flex: 1,
    minWidth: 0,
  },
  compactCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingTop: 5,
    paddingHorizontal: 5,
    paddingBottom: 8,
    borderWidth: 1,
    borderColor: '#E5EFEF',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 5,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  compactThumbnailFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#EDF4F4',
  },
  compactThumbnailFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EDF4F4',
  },
  compactTitleWrap: {
    marginTop: 6,
    paddingHorizontal: 2,
    minHeight: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  compactTitle: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#3B4244',
    lineHeight: 13.5,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.9,
  },
});
