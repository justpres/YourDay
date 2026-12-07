import React from 'react';
import { Tabs } from 'expo-router';
import { Archive, BookOpen, CalendarDays, Users } from 'lucide-react-native';
import { useApp } from '@/context/AppContext';
import { PAPER_FONTS } from '@/theme/tokens';

export default function TabLayout() {
  const { theme } = useApp();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.inkAccent,
        tabBarInactiveTintColor: theme.pencilSecondary,
        tabBarStyle: {
          backgroundColor: theme.paperElevated,
          borderTopColor: theme.ruledLine,
          borderTopWidth: 1,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontFamily: PAPER_FONTS.uiSemiBold,
          fontSize: 11,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarIcon: ({ color, size }) => <BookOpen size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: 'Calendar',
          tabBarIcon: ({ color, size }) => <CalendarDays size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="squad"
        options={{
          title: 'Squad',
          tabBarIcon: ({ color, size }) => <Users size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="vault"
        options={{
          title: 'Vault',
          tabBarIcon: ({ color, size }) => <Archive size={size - 2} color={color} />,
        }}
      />
    </Tabs>
  );
}
