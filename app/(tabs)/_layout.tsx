import React from 'react';
import { Tabs } from 'expo-router';
import { Archive, BookMarked, BookOpen, CalendarDays, Users } from 'lucide-react-native';
import { useApp } from '@/context/AppContext';
import { useResponsiveLayout } from '@/theme/responsive';
import { PAPER_FONTS, SPACING } from '@/theme/tokens';

export default function TabLayout() {
  const { theme } = useApp();
  const layout = useResponsiveLayout();
  const { insets } = layout;
  const bottomInset = Math.max(insets.bottom, SPACING.xs);
  const targetBandWidth = layout.isExpanded ? 640 : 540;
  const tabletSidePad = layout.isTabletWidth
    ? Math.max(SPACING.md, Math.floor((layout.width - targetBandWidth) / 2))
    : 0;
  const paddingLeft = Math.max(insets.left, tabletSidePad);
  const paddingRight = Math.max(insets.right, tabletSidePad);
  const barBaseHeight = layout.isShortHeight ? 52 : 60;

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
          height: barBaseHeight + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: layout.isShortHeight ? 4 : SPACING.xs,
          paddingLeft,
          paddingRight,
        },
        tabBarLabelStyle: {
          fontFamily: PAPER_FONTS.uiSemiBold,
          fontSize: layout.isCompact ? 10 : 11,
          paddingHorizontal: 3,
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
        name="books"
        options={{
          title: 'Books',
          tabBarIcon: ({ color, size }) => <BookMarked size={size - 2} color={color} />,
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
