import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { MOTION, useSharedReducedMotion } from '@/constants/motion';

export interface AccordionCollapseProps {
  expanded: boolean;
  duration?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

const EASE_OUT_CUBIC = Easing.out(Easing.cubic);

/**
 * Fabric-safe UI-thread accordion collapse built on React Native Reanimated 4.
 * Replaces legacy LayoutAnimation on Android New Architecture so both expand
 * and collapse animate smoothly with zero text clipping and zero residual gap.
 */
export default function AccordionCollapse({
  expanded,
  duration = MOTION.accordion,
  style,
  children,
}: AccordionCollapseProps) {
  const reducedMotion = useSharedReducedMotion();
  const [settledExpanded, setSettledExpanded] = useState(expanded);
  const measuredHeightRef = useRef(0);
  const expandedRef = useRef(expanded);
  const settledExpandedRef = useRef(expanded);
  const prevExpandedRef = useRef(expanded);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const heightSV = useSharedValue(0);
  const opacitySV = useSharedValue(expanded ? 1 : 0);
  const useAutoHeightSV = useSharedValue(expanded ? 1 : 0);

  expandedRef.current = expanded;
  settledExpandedRef.current = settledExpanded;

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextHeight = event.nativeEvent.layout.height;
      if (nextHeight <= 0) return;

      const prevHeight = measuredHeightRef.current;
      measuredHeightRef.current = nextHeight;

      if (expandedRef.current) {
        if (settledExpandedRef.current) {
          heightSV.value = nextHeight;
        } else if (prevHeight === 0) {
          // Measured for the first time while opening
          if (reducedMotion) {
            heightSV.value = nextHeight;
            opacitySV.value = 1;
            useAutoHeightSV.value = 1;
            setSettledExpanded(true);
          } else {
            heightSV.value = withTiming(nextHeight, {
              duration,
              easing: EASE_OUT_CUBIC,
            });
            opacitySV.value = withTiming(1, {
              duration,
              easing: EASE_OUT_CUBIC,
            });
            clearSettleTimer();
            settleTimerRef.current = setTimeout(() => {
              if (expandedRef.current) {
                useAutoHeightSV.value = 1;
                setSettledExpanded(true);
              }
              settleTimerRef.current = null;
            }, duration + 25);
          }
        }
      }
    },
    [clearSettleTimer, duration, heightSV, opacitySV, reducedMotion, useAutoHeightSV]
  );

  useEffect(() => {
    if (prevExpandedRef.current === expanded) {
      return;
    }
    prevExpandedRef.current = expanded;
    clearSettleTimer();
    cancelAnimation(heightSV);
    cancelAnimation(opacitySV);

    if (reducedMotion) {
      if (expanded) {
        heightSV.value = measuredHeightRef.current;
        opacitySV.value = 1;
        useAutoHeightSV.value = 1;
        setSettledExpanded(true);
      } else {
        setSettledExpanded(false);
        useAutoHeightSV.value = 0;
        heightSV.value = 0;
        opacitySV.value = 0;
      }
      return;
    }

    if (expanded) {
      setSettledExpanded(false);
      useAutoHeightSV.value = 0;
      const targetHeight = measuredHeightRef.current;
      if (targetHeight > 0) {
        heightSV.value = withTiming(targetHeight, {
          duration,
          easing: EASE_OUT_CUBIC,
        });
        opacitySV.value = withTiming(1, {
          duration,
          easing: EASE_OUT_CUBIC,
        });
        settleTimerRef.current = setTimeout(() => {
          if (expandedRef.current) {
            useAutoHeightSV.value = 1;
            setSettledExpanded(true);
          }
          settleTimerRef.current = null;
        }, duration + 25);
      }
    } else {
      const startHeight = measuredHeightRef.current;
      if (useAutoHeightSV.value === 1 && startHeight > 0) {
        heightSV.value = startHeight;
      }
      setSettledExpanded(false);
      useAutoHeightSV.value = 0;
      heightSV.value = withTiming(0, {
        duration,
        easing: EASE_OUT_CUBIC,
      });
      opacitySV.value = withTiming(0, {
        duration: Math.max(120, Math.round(duration * 0.8)),
        easing: EASE_OUT_CUBIC,
      });
    }
  }, [
    clearSettleTimer,
    duration,
    expanded,
    heightSV,
    opacitySV,
    reducedMotion,
    useAutoHeightSV,
  ]);

  useEffect(() => {
    return () => {
      clearSettleTimer();
      cancelAnimation(heightSV);
      cancelAnimation(opacitySV);
    };
  }, [clearSettleTimer, heightSV, opacitySV]);

  const containerAnimatedStyle = useAnimatedStyle(() => {
    if (useAutoHeightSV.value === 1) {
      return {
        opacity: opacitySV.value,
      };
    }
    return {
      height: heightSV.value,
      opacity: opacitySV.value,
      overflow: 'hidden',
    };
  });

  return (
    <Animated.View
      pointerEvents={expanded ? 'auto' : 'none'}
      importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}
      style={[containerAnimatedStyle, style]}
    >
      <View
        collapsable={false}
        onLayout={handleLayout}
        style={!settledExpanded ? styles.measureLayer : undefined}
      >
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  measureLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});
