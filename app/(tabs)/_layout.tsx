import React from 'react';
import { useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Logo } from '@/components/Logo';
import { c, font } from '@/theme/tokens';
import { HomeButton } from '@/components/HomeButton';

type Icon = React.ComponentProps<typeof Ionicons>['name'];
const icon = (on: Icon, off: Icon) => ({ color, focused, size }: { color: string; focused: boolean; size: number }) => <Ionicons name={focused ? on : off} color={color} size={size - 2} />;

export default function TabsLayout() {
  const narrow = useWindowDimensions().width < 360;
  return (
    <Tabs
      screenOptions={({ route }) => ({
        // every tab but home gets a house, top left, to jump straight back
        headerLeft: route.name === 'index' ? undefined : () => <HomeButton inHeader />,
        headerStyle: { backgroundColor: c.bg },
        headerTintColor: c.text,
        headerTitleStyle: { fontFamily: font.display, fontSize: 22, letterSpacing: 0.4 },
        headerTitleAlign: 'left',
        headerShadowVisible: false,
        tabBarStyle: { backgroundColor: c.tabBar, borderTopColor: c.primary, borderTopWidth: 2, height: 62, paddingTop: 6 },
        tabBarActiveTintColor: c.text,
        tabBarInactiveTintColor: c.faint,
        // narrow phones: smaller labels so "Outside Line" fits
        tabBarLabelStyle: { fontFamily: font.bodySemi, fontSize: narrow ? 9.5 : 11, marginBottom: 6 },
        sceneStyle: { backgroundColor: c.bg },
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Race week', headerTitle: () => <Logo size={22} />, tabBarIcon: icon('flag', 'flag-outline') as never }} />
      <Tabs.Screen name="outside-line" options={{ title: 'Outside Line', headerShown: false, tabBarIcon: icon('git-branch', 'git-branch-outline') as never }} />
      <Tabs.Screen name="season" options={{ title: 'Season', headerTitle: 'SEASON', tabBarIcon: icon('trophy', 'trophy-outline') as never }} />
      <Tabs.Screen name="groups" options={{ title: 'Groups', headerTitle: 'GROUPS', tabBarIcon: icon('people', 'people-outline') as never }} />
      <Tabs.Screen name="me" options={{ title: 'Garage', headerTitle: 'GARAGE', tabBarIcon: icon('construct', 'construct-outline') as never }} />
    </Tabs>
  );
}
