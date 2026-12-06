import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export interface ScalePressableProps extends PressableProps {
  /** Scale target on press down (default 0.97). */
  scaleTo?: number;
  /** Press-down animation duration in ms (default 100). */
  pressInDuration?: number;
  /** Release / cancel animation duration in ms (default 150). */
  pressOutDuration?: number;
  /** Optional tap cooldown in ms to prevent duplicate navigation/actions (default 0). */
  cooldownMs?: number;
  /** Layout style applied to the outer Animated.View slot (e.g. width or alignSelf). */
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Reusable touch-feedback wrapper using React Native's built-in Animated.View
 * around a standard Pressable (never createAnimatedComponent(Pressable)), so
 * function styles and Figma card/button visuals render identically on Android Fabric.
 */
export default function ScalePressable({
  scaleTo = 0.97,
  pressInDuration = 100,
  pressOutDuration = 150,
  cooldownMs = 0,
  containerStyle,
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  children,
  ...rest
}: ScalePressableProps) {
  const [scaleValue] = useState(() => new Animated.Value(1));
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const reduceMotionRef = useRef(false);
  const lastPressTimeRef = useRef(0);

  useEffect(() => {
    let mounted = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) {
          reduceMotionRef.current = Boolean(enabled);
        }
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        if (mounted) {
          reduceMotionRef.current = Boolean(enabled);
        }
      }
    );

    return () => {
      mounted = false;
      subscription?.remove();
      activeAnimRef.current?.stop();
      activeAnimRef.current = null;
    };
  }, []);

  const handlePressIn = useCallback(
    (event: GestureResponderEvent) => {
      if (!disabled && !reduceMotionRef.current) {
        activeAnimRef.current?.stop();
        const anim = Animated.timing(scaleValue, {
          toValue: scaleTo,
          duration: pressInDuration,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        });
        activeAnimRef.current = anim;
        anim.start();
      }
      onPressIn?.(event);
    },
    [disabled, scaleValue, scaleTo, pressInDuration, onPressIn]
  );

  const handlePressOut = useCallback(
    (event: GestureResponderEvent) => {
      activeAnimRef.current?.stop();
      if (reduceMotionRef.current) {
        scaleValue.setValue(1);
      } else {
        const anim = Animated.timing(scaleValue, {
          toValue: 1,
          duration: pressOutDuration,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        });
        activeAnimRef.current = anim;
        anim.start();
      }
      onPressOut?.(event);
    },
    [scaleValue, pressOutDuration, onPressOut]
  );

  const handlePress = useCallback(
    (event: GestureResponderEvent) => {
      if (disabled) return;
      if (cooldownMs > 0) {
        const now = Date.now();
        if (now - lastPressTimeRef.current < cooldownMs) {
          return;
        }
        lastPressTimeRef.current = now;
      }
      onPress?.(event);
    },
    [disabled, cooldownMs, onPress]
  );

  return (
    <Animated.View
      style={[
        containerStyle,
        {
          transform: [{ scale: scaleValue }],
        },
      ]}
    >
      <Pressable
        {...rest}
        disabled={disabled}
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
