import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { DAY_PAPER_THEME } from '@/theme/tokens';

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[YourDay ErrorBoundary]', error, info.componentStack);
    try {
      if (typeof SplashScreen.hide === 'function') {
        SplashScreen.hide();
      }
    } catch {
      // Ignore sync hide failures
    }
    try {
      SplashScreen.hideAsync().catch(() => undefined);
    } catch {
      // Ignore async hide failures
    }
  }

  handleReset = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <View style={styles.container}>
          <Text style={styles.title}>YourDay hit a snag</Text>
          <Text style={styles.message}>
            {this.state.error.message || 'An unexpected error occurred.'}
          </Text>
          <Pressable onPress={this.handleReset} style={styles.btn}>
            <Text style={styles.btnText}>Try reopening notebook</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DAY_PAPER_THEME.paperCanvas,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: DAY_PAPER_THEME.primaryInk,
  },
  message: {
    fontSize: 13,
    color: DAY_PAPER_THEME.pencilSecondary,
    textAlign: 'center',
  },
  btn: {
    marginTop: 8,
    backgroundColor: DAY_PAPER_THEME.inkAccent,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 14,
  },
  btnText: {
    color: '#FDFBF7',
    fontWeight: '700',
  },
});
