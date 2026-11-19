import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Platform, Image, Keyboard } from 'react-native';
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

export default function CustomBottomTabBar({ currentTab, state, navigateToTab }: CustomBottomTabBarProps) {
  const safeAreaInsets = useSafeAreaInsets();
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

  const currentRouteName = currentTab || (state ? state.routes[state.index]?.name : 'index') || 'index';

  // Tabs visible on the bottom bar
  const visibleTabs = [
    { name: 'index', label: 'Home', icon: 'home-outline' as const, activeIcon: 'home' as const, path: '/' },
    { name: 'ask-ai', label: 'ASK AI', isCenter: true, path: '/ask-ai' },
    { name: 'save', label: 'Save', icon: 'bookmark-outline' as const, activeIcon: 'bookmark' as const, path: '/save' },
  ];

  const handleTabPress = (tabItem: typeof visibleTabs[0], isFocused: boolean) => {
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
    <View style={[styles.wrapper, { paddingBottom: Math.max(safeAreaInsets.bottom, 12) }]}>
      <View style={styles.barContainer}>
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
                  <View style={[styles.centerInnerCircle, isFocused && styles.centerInnerCircleActive]}>
                    <Image
                      source={require('@/assets/branding/ask-ai-glyph.png')}
                      style={[styles.centerIcon, isFocused && styles.centerIconActive]}
                      resizeMode="contain"
                    />
                  </View>
                </Pressable>
                <Text style={[styles.tabLabel, isFocused && styles.activeTabLabel]}>
                  {tab.label}
                </Text>
              </View>
            );
          }

          return (
            <Pressable
              key={tab.name}
              onPress={() => handleTabPress(tab, isFocused)}
              style={({ pressed }) => [
                styles.tabItem,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={tab.label}
              focusable={false}
            >
              <View style={[styles.iconContainer, isFocused && styles.activeIconContainer]}>
                <Ionicons
                  name={(isFocused ? tab.activeIcon : tab.icon) as any}
                  size={24}
                  color={isFocused ? FigmaColors.text : FigmaColors.textMuted}
                />
              </View>
              <Text style={[styles.tabLabel, isFocused && styles.activeTabLabel]}>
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
    alignItems: 'center',
  },
  barContainer: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 8,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      },
      android: {
        elevation: 12,
        borderTopWidth: 1,
        borderColor: '#E2E8F0',
      },
    }),
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 6,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeIconContainer: {
    backgroundColor: '#EDF5F5',
    borderWidth: 1.5,
    borderColor: '#D4E8E6',
    ...Platform.select({
      ios: {
        shadowColor: '#00B1A0',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  centerTabContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 6,
  },
  centerButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginTop: -28,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#E4EDED',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  centerButtonActive: {
    borderColor: FigmaColors.primary,
    ...Platform.select({
      ios: {
        shadowColor: FigmaColors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 8,
      },
      android: {
        elevation: 10,
      },
    }),
  },
  centerInnerCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F3F8F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerInnerCircleActive: {
    backgroundColor: '#E0F2F1',
  },
  centerIcon: {
    width: 28,
    height: 28,
    tintColor: FigmaColors.textSecondary,
  },
  centerIconActive: {
    tintColor: FigmaColors.primary,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: FigmaColors.textMuted,
    marginTop: 2,
  },
  activeTabLabel: {
    color: FigmaColors.text,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.8,
  },
});
