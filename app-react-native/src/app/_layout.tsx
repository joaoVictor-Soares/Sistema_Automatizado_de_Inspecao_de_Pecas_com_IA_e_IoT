
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { DarkTheme, ThemeProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { AnimatedSplashOverlay } from '@/components/animated-icon';

SplashScreen.preventAutoHideAsync();

function NavegacaoPrincipal() {
  const { carregando, autenticado } = useAuth();

  if (carregando) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#050805',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <ActivityIndicator size="large" color="#00ff66" />
      </View>
    );
  }

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!autenticado}>
          <Stack.Screen name="login" />
        </Stack.Protected>

        <Stack.Protected guard={autenticado}>
          <Stack.Screen name="(tabs)" />
        </Stack.Protected>
      </Stack>

      <AnimatedSplashOverlay />
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider value={DarkTheme}>
      <AuthProvider>
        <NavegacaoPrincipal />
      </AuthProvider>
    </ThemeProvider>
  );
}
