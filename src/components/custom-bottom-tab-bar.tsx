import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
  Image,
  Keyboard,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors } from '@/constants/theme';

export interface CustomBottomTabBarProps {
  currentTab?: 'index' | 'ask-ai' | 'save';
  state?: {
    index: number;
    routes: Array<{ key: string; name: string }>;
  };
  descriptors?: Record<string, any>;
  emitter?: {
    emit: (options: any) => any;
  };
  navigateToTab?: (routeKey: string) => void;
  insets?: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
}

export default function CustomBottomTabBar({
  currentTab,
  state,
  navigateToTab,
  insets,
}: CustomBottomTabBarProps) {
  const safeAreaInsets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const router = useRouter();
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'android' ? 'keyboardDidShow' : 'keyboardWillShow';
    const hideEvent = Platform.OS === 'android' ? 'keyboardDidHide' : 'keyboardWillHide';

    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardVisible(false));

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  if (isKeyboardVisible) {
    return null;
  }

  const currentRouteName =
    currentTab || (state ? state.routes[state.index]?.name : 'index') || 'index';

  // Apply safe-area bottom inset directly inside the white bar container so the background
  // extends seamlessly down to the bottom edge (eliminating any disconnected gap behind
  // Android gesture navigation or three-button system navigation, without double-insets).
  const effectiveBottomInset =
    typeof insets?.bottom === 'number' ? insets.bottom : safeAreaInsets.bottom;
  const barBottomPadding = Math.max(effectiveBottomInset, 6);
  const horizontalPadding = windowWidth <= 340 ? 12 : 20;

  // Tabs visible on the bottom bar
  const visibleTabs = [
    {
      name: 'index',
      label: 'Home',
      icon: 'home-outline' as const,
      activeIcon: 'home' as const,
      path: '/',
    },
    {
      name: 'ask-ai',
      label: 'Ask AI',
      isCenter: true,
      path: '/ask-ai',
    },
    {
      name: 'save',
      label: 'Save',
      icon: 'bookmark-outline' as const,
      activeIcon: 'bookmark' as const,
      path: '/save',
    },
  ];

  const handleTabPress = (tabItem: (typeof visibleTabs)[0], isFocused: boolean) => {
    if (isFocused) return;

    if (navigateToTab && state) {
      const targetRoute = state.routes.find((r) => r.name === tabItem.name);
      if (targetRoute) {
        navigateToTab(targetRoute.key);
        return;
      }
    }

    if (tabItem.name === 'index') {
      router.navigate('/');
    } else {
      router.navigate(tabItem.path as any);
    }
  };

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View
        style={[
          styles.barContainer,
          {
            paddingHorizontal: horizontalPadding,
            paddingBottom: barBottomPadding,
          },
        ]}
      >
        {visibleTabs.map((tab) => {
          const isFocused = tab.name === currentRouteName;

          if (tab.isCenter) {
            return (
              <View key={tab.name} style={styles.centerTabContainer}>
                <Pressable
                  onPress={() => handleTabPress(tab, isFocused)}
                  style={({ pressed }) => [
                    styles.centerButton,
                    isFocused && styles.centerButtonActive,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={isFocused ? { selected: true } : {}}
                  accessibilityLabel="Ask AI"
                  focusable={false}
                >
                  <View
                    style={[
                      styles.centerInnerCircle,
                      isFocused && styles.centerInnerCircleActive,
                    ]}
                  >
                    <Image
                      source={require('@/assets/branding/ask-ai-glyph.png')}
                      style={[styles.centerIcon, isFocused && styles.centerIconActive]}
                      resizeMode="contain"
                    />
                  </View>
                </Pressable>
                <Text
                  style={[styles.tabLabel, isFocused && styles.activeTabLabel]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </View>
            );
          }

          return (
            <Pressable
              key={tab.name}
              onPress={() => handleTabPress(tab, isFocused)}
              style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={tab.label}
              focusable={false}
            >
              <View
                style={[styles.iconContainer, isFocused && styles.activeIconContainer]}
              >
                <Ionicons
                  name={(isFocused ? tab.activeIcon : tab.icon) as any}
                  size={22}
                  color={isFocused ? FigmaColors.primary : FigmaColors.textMuted}
                />
              </View>
              <Text
                style={[styles.tabLabel, isFocused && styles.activeTabLabel]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'transparent',
  },
  barContainer: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 8,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: -3 },
        shadowOpacity: 0.07,
        shadowRadius: 10,
      },
      android: {
        elevation: 10,
        borderTopWidth: 1,
        borderColor: '#E2EBEA',
      },
    }),
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 4,
  },
  iconContainer: {
    width: 44,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeIconContainer: {
    backgroundColor: '#E6F5F3',
    borderWidth: 1,
    borderColor: '#CBEAE6',
  },
  centerTabContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 4,
  },
  centerButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginTop: -24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#DCE9E8',
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.14,
        shadowRadius: 8,
      },
      android: {
        elevation: 7,
      },
    }),
  },
  centerButtonActive: {
    borderColor: FigmaColors.primary,
    ...Platform.select({
      ios: {
        shadowColor: FigmaColors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 9,
      },
    }),
  },
  centerInnerCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F8F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerInnerCircleActive: {
    backgroundColor: '#E0F2F1',
  },
  centerIcon: {
    width: 24,
    height: 24,
    tintColor: FigmaColors.textMuted,
  },
  centerIconActive: {
    tintColor: FigmaColors.primary,
  },
  tabLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '500',
    color: FigmaColors.textMuted,
    marginTop: 3,
  },
  activeTabLabel: {
    color: FigmaColors.primary,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.82,
  },
});
