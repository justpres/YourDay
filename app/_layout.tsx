import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Caveat_600SemiBold } from '@expo-google-fonts/caveat';
import { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold } from '@expo-google-fonts/nunito';
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { LockGateOverlay } from '@/components/LockGateOverlay';
import { AppProvider, useApp } from '@/context/AppContext';
import { DAY_PAPER_THEME } from '@/theme/tokens';

function RootNavigator() {
  const { theme } = useApp();
  return (
    <View style={[styles.flex, { backgroundColor: theme.paperCanvas }]}>
      <StatusBar style={theme.mode === 'midnight_sketchpad' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="composer"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="story/[id]"
          options={{ presentation: 'fullScreenModal', animation: 'fade' }}
        />
      </Stack>
      <LockGateOverlay />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Caveat_600SemiBold,
    PatrickHand_400Regular,
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
  });

  if (!fontsLoaded && !fontError) {
    return (
      <View style={[styles.loading, { backgroundColor: DAY_PAPER_THEME.paperCanvas }]}>
        <ActivityIndicator size="large" color={DAY_PAPER_THEME.inkAccent} />
      </View>
    );
  }

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={styles.flex}>
        <SafeAreaProvider>
          <AppProvider>
            <RootNavigator />
          </AppProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
