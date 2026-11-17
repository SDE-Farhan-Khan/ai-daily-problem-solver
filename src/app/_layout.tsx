import React from 'react';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import CustomBottomTabBar from '@/components/custom-bottom-tab-bar';
import { FigmaColors } from '@/constants/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  React.useEffect(() => {
    // Hide splash screen once initial layout is ready
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <>
      <StatusBar style="dark" />
      <Tabs
        tabBar={(props) => <CustomBottomTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: FigmaColors.background },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
          }}
        />
        <Tabs.Screen
          name="ask-ai"
          options={{
            title: 'ASK AI',
          }}
        />
        <Tabs.Screen
          name="save"
          options={{
            title: 'Save',
          }}
        />
        <Tabs.Screen
          name="explore"
          options={{
            href: null,
            title: 'Explore More',
          }}
        />
        <Tabs.Screen
          name="history"
          options={{
            href: null,
            title: 'Prompt History',
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            href: null,
            title: 'Settings',
          }}
        />
      </Tabs>
    </>
  );
}
