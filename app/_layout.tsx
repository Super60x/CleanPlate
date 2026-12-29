import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProfileProvider, useProfile } from '../src/contexts/ProfileContext';
import { SubscriptionProvider } from '../src/contexts/SubscriptionContext';
import { colors } from '../src/theme/tokens';

if (typeof window !== 'undefined' && window.location?.search?.includes('reset=1')) {
  try {
    window.localStorage.clear();
  } catch {
    // ignore storage errors
  }
  window.history.replaceState({}, '', '/');
}

function RootNavigator() {
  const { onboardingCompleted, isLoading } = useProfile();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const firstSegment = segments[0];
    const inOnboarding = firstSegment === '(onboarding)';

    if (!onboardingCompleted && !inOnboarding) {
      router.replace('/(onboarding)');
    } else if (onboardingCompleted && (inOnboarding || !firstSegment)) {
      router.replace('/(tabs)');
    }
  }, [isLoading, onboardingCompleted, segments, router]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(onboarding)" />
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ProfileProvider>
        <SubscriptionProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </SubscriptionProvider>
      </ProfileProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
