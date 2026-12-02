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
  const barBottomPadding = Math.max(effectiveBottomInset, 8);
  const horizontalPadding = windowWidth <= 340 ? 12 : 20;
  const circleSize = windowWidth <= 340 ? 68 : 74;

  // Tabs visible on the bottom bar
  const visibleTabs = [
    {
      name: 'index',
      label: 'Home',
      accessibilityLabel: 'Home',
      icon: 'home-outline' as const,
      path: '/',
    },
    {
      name: 'ask-ai',
      label: 'ASK AI',
      accessibilityLabel: 'Ask AI',
      isAskAi: true,
      path: '/ask-ai',
    },
    {
      name: 'save',
      label: 'Save',
      accessibilityLabel: 'Save',
      icon: 'bookmark-outline' as const,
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

  const renderTabIcon = (tab: (typeof visibleTabs)[0], isFocused: boolean) => {
    const color = isFocused ? '#111111' : '#4E5555';
    if (tab.isAskAi) {
      return (
        <Image
          source={require('@/assets/branding/ask-ai-glyph.png')}
          style={[
            styles.askAiIcon,
            { tintColor: color },
          ]}
          resizeMode="contain"
        />
      );
    }
    return <Ionicons name={tab.icon as any} size={22} color={color} />;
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

          return (
            <Pressable
              key={tab.name}
              onPress={() => handleTabPress(tab, isFocused)}
              style={({ pressed }) => [styles.tabSlot, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={tab.accessibilityLabel}
              focusable={false}
            >
              {isFocused ? (
                <View
                  style={[
                    styles.activeCircle,
                    {
                      width: circleSize,
                      height: circleSize,
                      borderRadius: circleSize / 2,
                    },
                  ]}
                >
                  {renderTabIcon(tab, true)}
                  <Text style={styles.activeTabLabel} numberOfLines={1}>
                    {tab.label}
                  </Text>
                </View>
              ) : (
                <View style={styles.inactiveTabContent}>
                  {renderTabIcon(tab, false)}
                  <Text style={styles.tabLabel} numberOfLines={1}>
                    {tab.label}
                  </Text>
                </View>
              )}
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
    overflow: 'visible',
  },
  barContainer: {
    flexDirection: 'row',
    width: '100%',
    minHeight: 54,
    backgroundColor: '#F5FFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 6,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    overflow: 'visible',
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: -3 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
        borderTopWidth: 1,
        borderColor: '#E5EFEF',
      },
      web: {
        boxShadow: '0px -2px 10px rgba(0, 0, 0, 0.04)',
      } as any,
    }),
  },
  tabSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'visible',
  },
  activeCircle: {
    marginTop: -34,
    marginBottom: 5,
    backgroundColor: '#EDF2F2',
    backgroundImage: 'linear-gradient(180deg, #FFFFFF 0%, #EEF3F3 50%, #C6D5D4 100%)',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.22,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
      web: {
        boxShadow: '0px 5px 12px rgba(0, 0, 0, 0.22)',
      } as any,
    }),
  },
  inactiveTabContent: {
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  askAiIcon: {
    width: 23,
    height: 23,
  },
  tabLabel: {
    fontSize: 10.5,
    lineHeight: 13,
    fontWeight: '500',
    color: '#555C5C',
    marginTop: 3,
  },
  activeTabLabel: {
    fontSize: 10.5,
    lineHeight: 13,
    color: '#111111',
    fontWeight: '700',
    marginTop: 2,
  },
  pressed: {
    opacity: 0.85,
  },
});
