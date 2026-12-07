import YouTubePreviewCard from '@/components/youtube-preview-card';
import { parseAnswerTextWithYouTube } from '@/utils/youtube-preview';
import React, { useMemo } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';

export interface AnswerRichTextProps {
  text: string;
  textStyle?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  onOpenLinkError?: (message: string) => void;
}

/**
 * Lightweight presentation wrapper for AI answer text blocks.
 * - Zero overhead fast path: renders plain <Text> when no YouTube video URLs exist.
 * - When valid YouTube video URLs are present (plain or Markdown), preserves surrounding
 *   explanation text and renders 16:9 clickable YouTube thumbnail preview cards below.
 */
const AnswerRichText = React.memo(function AnswerRichText({
  text,
  textStyle,
  containerStyle,
  onOpenLinkError,
}: AnswerRichTextProps) {
  const parsed = useMemo(() => parseAnswerTextWithYouTube(text), [text]);

  if (!parsed.hasYouTubeVideos) {
    return <Text style={textStyle}>{text}</Text>;
  }

  return (
    <View style={containerStyle}>
      {parsed.cleanedText.length > 0 && (
        <Text style={textStyle}>{parsed.cleanedText}</Text>
      )}
      <View
        style={[
          styles.cardsContainer,
          parsed.cleanedText.length > 0 && styles.cardsContainerWithProse,
        ]}
      >
        {parsed.videos.map((video) => (
          <YouTubePreviewCard
            key={video.videoId}
            videoId={video.videoId}
            url={video.url}
            title={video.title}
            onOpenError={onOpenLinkError}
          />
        ))}
      </View>
    </View>
  );
});

export default AnswerRichText;

const styles = StyleSheet.create({
  cardsContainer: {
    gap: 10,
  },
  cardsContainerWithProse: {
    marginTop: 10,
  },
});
