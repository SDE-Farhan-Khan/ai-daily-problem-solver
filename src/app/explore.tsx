import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FigmaColors, BottomTabInset } from '@/constants/theme';
import { getCachedReducedMotion, subscribeReducedMotion } from '@/constants/motion';
import CustomBottomTabBar from '@/components/custom-bottom-tab-bar';
import ScalePressable from '@/components/scale-pressable';

interface ExploreCategory {
  id: string;
  title: string;
  displayTitle: string;
  align: 'left' | 'right';
  illustration: any;
  bgImage: any;
  defaultPrompt: string;
}

const CATEGORIES: ExploreCategory[] = [
  {
    id: 'household',
    title: 'Fix Household Problems',
    displayTitle: 'Fix Household\nProblems',
    align: 'left',
    illustration: require('@/assets/illustrations/household.png'),
    bgImage: require('@/assets/illustrations/explore-bg-household.png'),
    defaultPrompt:
      'My sink is draining slowly and making gurgling noises. How do I fix it safely at home?',
  },
  {
    id: 'cooking',
    title: 'Plan & Cook Meals',
    displayTitle: 'Plan & Cook\nMeals',
    align: 'right',
    illustration: require('@/assets/illustrations/cooking.png'),
    bgImage: require('@/assets/illustrations/explore-bg-cooking.png'),
    defaultPrompt:
      'I have eggs, spinach, canned tomatoes, and rice. What is a quick, high-protein meal I can cook in 20 minutes?',
  },
  {
    id: 'tech',
    title: 'Fix Tech Issues',
    displayTitle: 'Fix Tech Issues',
    align: 'left',
    illustration: require('@/assets/illustrations/tech.png'),
    bgImage: require('@/assets/illustrations/explore-bg-tech.png'),
    defaultPrompt:
      'My laptop Wi-Fi keeps disconnecting every 10 minutes while on battery. How do I diagnose and fix this?',
  },
  {
    id: 'finance',
    title: 'Manage Finances',
    displayTitle: 'Manage Finances',
    align: 'right',
    illustration: require('@/assets/illustrations/finance.png'),
    bgImage: require('@/assets/illustrations/explore-bg-finance.png'),
    defaultPrompt:
      'Create a simple 50/30/20 monthly budget breakdown and practical tips to reduce grocery spending by 15%.',
  },
];

export default function ExploreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isCompactWidth = windowWidth <= 340;
  const horizontalPadding = isCompactWidth ? 16 : 22;
  const bottomClearance = BottomTabInset + Math.max(insets.bottom, 12) + 24;

  // One-time subtle staggered entrance for the 4 category cards (45ms cadence, 240ms)
  const [cardAnims] = useState(() =>
    CATEGORIES.map(() => ({
      opacity: new Animated.Value(getCachedReducedMotion() ? 1 : 0),
      translateY: new Animated.Value(getCachedReducedMotion() ? 0 : 10),
    }))
  );
  const entranceAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    const snapVisible = () => {
      entranceAnimRef.current?.stop();
      entranceAnimRef.current = null;
      cardAnims.forEach((item) => {
        item.opacity.setValue(1);
        item.translateY.setValue(0);
      });
    };

    const unsubscribe = subscribeReducedMotion((enabled) => {
      if (enabled) snapVisible();
    });

    if (getCachedReducedMotion()) {
      snapVisible();
      return () => unsubscribe();
    }

    const anim = Animated.parallel(
      cardAnims.map((item, idx) =>
        Animated.sequence([
          Animated.delay(idx * 45),
          Animated.parallel([
            Animated.timing(item.opacity, {
              toValue: 1,
              duration: 240,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(item.translateY, {
              toValue: 0,
              duration: 240,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
          ]),
        ])
      )
    );
    entranceAnimRef.current = anim;
    anim.start();

    return () => {
      unsubscribe();
      entranceAnimRef.current?.stop();
      entranceAnimRef.current = null;
    };
  }, [cardAnims]);

  const handleSelectCategory = (category: ExploreCategory) => {
    router.navigate({
      pathname: '/ask-ai',
      params: {
        initialCategory: category.title,
        initialPrompt: '',
      },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Header matching Figma Explore More */}
      <View style={[styles.header, { paddingHorizontal: horizontalPadding }]}>
        <ScalePressable
          scaleTo={0.92}
          cooldownMs={350}
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/');
            }
          }}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressedOpacity]}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={10}
        >
          <Ionicons name="arrow-back" size={24} color="#3A3F40" />
        </ScalePressable>
        <Text style={styles.headerTitle}>Explore More</Text>
        <View style={styles.headerPlaceholder} />
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: horizontalPadding,
            paddingBottom: bottomClearance,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.cardsList}>
          {CATEGORIES.map((cat, idx) => {
            const isRight = cat.align === 'right';
            const anim = cardAnims[idx];
            return (
              <Animated.View
                key={cat.id}
                style={{
                  opacity: anim.opacity,
                  transform: [{ translateY: anim.translateY }],
                }}
              >
                <ScalePressable
                  scaleTo={0.97}
                  cooldownMs={350}
                  onPress={() => handleSelectCategory(cat)}
                  style={({ pressed }) => [styles.categoryCard, pressed && styles.pressedOpacity]}
                  accessibilityRole="button"
                  accessibilityLabel={cat.title}
                >
                  <Image
                    source={cat.bgImage}
                    style={styles.cardBgImage}
                    resizeMode="cover"
                  />
                  <View style={styles.cardOverlayScrim} />

                  <View
                    style={[
                      styles.cardContentBlock,
                      isRight ? styles.cardContentRight : styles.cardContentLeft,
                    ]}
                  >
                    <View style={styles.cardFeatureStack}>
                      <Image
                        source={cat.illustration}
                        style={styles.illustration}
                        resizeMode="contain"
                      />
                      <Text style={styles.cardTitle}>{cat.displayTitle}</Text>
                    </View>
                  </View>
                </ScalePressable>
              </Animated.View>
            );
          })}
        </View>
      </ScrollView>

      {/* Shared Bottom Navigation Bar with Home Active */}
      <CustomBottomTabBar currentTab="index" />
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
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 14,
  },
  backButton: {
    width: 36,
    height: 36,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: FigmaColors.text,
    letterSpacing: -0.2,
  },
  headerPlaceholder: {
    width: 36,
  },
  scrollContent: {
    paddingTop: 6,
  },
  cardsList: {
    gap: 15,
  },
  categoryCard: {
    height: 138,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#161F22',
    position: 'relative',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.14,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
      web: {
        boxShadow: '0px 4px 12px rgba(0, 0, 0, 0.14)',
      } as any,
    }),
  },
  cardBgImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  cardOverlayScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(8, 16, 18, 0.34)',
  },
  cardContentBlock: {
    flex: 1,
    justifyContent: 'center',
  },
  cardContentLeft: {
    alignItems: 'flex-start',
    paddingLeft: 20,
  },
  cardContentRight: {
    alignItems: 'flex-end',
    paddingRight: 20,
  },
  cardFeatureStack: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 112,
  },
  illustration: {
    width: 62,
    height: 62,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 4,
  },
  pressedOpacity: {
    opacity: 0.9,
  },
});
