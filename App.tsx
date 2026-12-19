import React, { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Colors } from './constants/colors';
import { cardShadow, heroShadow, Radius, Spacing } from './constants/spacing';
import { BeaconMark } from './components/ui/BeaconMark';
import { ToastProvider } from './components/ui/Toast';
import { SheetProvider } from './components/ui/sheet/SheetHost';
import { AddSheet } from './components/add/AddSheet';
import { GeminiSheet } from './features/ai/GeminiSheet';
import { navigationRef } from './navigation/navigationRef';
import { RootNavigator } from './navigation/RootNavigator';
import { migrateMoodOnce } from './services/moodMigration';
import { bindReminderOpen, syncReminders } from './services/reminders';
import { notifyRoute } from './lib/toast';
import { queryClient } from './lib/query';
// Sube a Supabase lo guardado en local en cuanto hay sesión.
import './services/localSync';

const styles = StyleSheet.create({
  stage: { flex: 1, backgroundColor: Colors.track, alignItems: 'center' },
  column: { flex: 1, width: '100%', maxWidth: 480, backgroundColor: Colors.bg },
  splash: { flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center' },
  splashMark: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: Colors.heroBg,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
    ...heroShadow,
  },
  errorWrap: { flex: 1, backgroundColor: Colors.bg },
  errorContent: { flexGrow: 1, justifyContent: 'center', padding: Spacing.xl },
  errorCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.hairline,
    padding: Spacing.xl,
    gap: Spacing.md,
    alignItems: 'center',
    ...cardShadow,
  },
  errorTitle: { color: Colors.ink, fontSize: 21, fontWeight: '600', textAlign: 'center' },
  errorMsg: { color: Colors.text2, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  retryBtn: {
    marginTop: Spacing.sm,
    minHeight: 48,
    paddingHorizontal: 24,
    borderRadius: Radius.md,
    backgroundColor: Colors.heroBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: { color: Colors.surface, fontSize: 15, fontWeight: '600' },
});

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.ink,
    background: Colors.bg,
    card: Colors.surface,
    text: Colors.ink,
    border: Colors.border,
  },
};

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <ScrollView style={styles.errorWrap} contentContainerStyle={styles.errorContent}>
          <View style={styles.errorCard}>
            <View style={styles.splashMark}>
              <BeaconMark size={34} />
            </View>
            <Text style={styles.errorTitle}>Algo ha fallado</Text>
            <Text style={styles.errorMsg}>{this.state.error.message}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reintentar"
              onPress={() => this.setState({ error: null })}
              style={styles.retryBtn}
            >
              <Text style={styles.retryText}>Reintentar</Text>
            </Pressable>
          </View>
        </ScrollView>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  useEffect(() => {
    syncReminders().catch((error) => console.error(error));
    migrateMoodOnce();
    return bindReminderOpen();
  }, []);

  if (!fontsLoaded) {
    return (
      <View style={styles.splash}>
        <View style={styles.splashMark}>
          <BeaconMark size={34} />
        </View>
      </View>
    );
  }

  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <GestureHandlerRootView style={styles.stage}>
          <SafeAreaProvider style={styles.column}>
            <ToastProvider>
              <NavigationContainer
                ref={navigationRef}
                theme={navTheme}
                onStateChange={() => {
                  const route = navigationRef.getCurrentRoute();
                  if (route) notifyRoute(route.name);
                }}
              >
                <StatusBar style="dark" />
                <SheetProvider>
                  <RootNavigator />
                  {/* En la raíz: si viviera dentro de las pestañas, al abrir una pantalla encima
                      estas dejan de pintarse y la hoja no recibiría la orden de cerrarse. */}
                  <AddSheet />
                  <GeminiSheet />
                </SheetProvider>
              </NavigationContainer>
            </ToastProvider>
          </SafeAreaProvider>
        </GestureHandlerRootView>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}
