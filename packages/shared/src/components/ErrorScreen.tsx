import { Component, type ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { create } from 'zustand';
import { colors, font, space } from '../theme';
import { Button } from './ui';

/** Last unexpected error (instead of the app closing, it is shown with a retry button). */
export const useAppError = create<{ error: Error | null }>(() => ({ error: null }));

// JavaScript errors outside rendering (timers, promises, callbacks) would close the app in a release build.
const g = globalThis as unknown as { ErrorUtils?: { getGlobalHandler: () => (e: Error, fatal?: boolean) => void; setGlobalHandler: (h: (e: Error, fatal?: boolean) => void) => void } };
if (g.ErrorUtils) {
  const previous = g.ErrorUtils.getGlobalHandler();
  g.ErrorUtils.setGlobalHandler((e, fatal) => {
    console.error(e);
    useAppError.setState({ error: e instanceof Error ? e : new Error(String(e)) });
    if (!fatal) previous?.(e, fatal);
  });
}

export function ErrorView({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: space.xl, backgroundColor: colors.bg }}>
      <Text style={{ fontSize: 48, textAlign: 'center' }}>😕</Text>
      <Text style={[font.h2, { textAlign: 'center', marginVertical: space.md }]}>Gözlənilməz xəta baş verdi</Text>
      <Text style={[font.small, { textAlign: 'center', marginBottom: space.lg }]}>Bu ekranın şəklini çəkib dəstəyə göndərin.</Text>
      <View style={{ backgroundColor: colors.bgSoft, borderRadius: 12, padding: space.md, marginBottom: space.lg }}>
        <Text selectable style={{ fontSize: 12, color: colors.danger, fontWeight: '700' }}>
          {error.name}: {error.message}
        </Text>
        <Text selectable style={{ fontSize: 10, color: colors.textSecondary, marginTop: 6 }}>
          {(error.stack ?? '').split('\n').slice(0, 12).join('\n')}
        </Text>
      </View>
      <Button title="Yenidən cəhd et" onPress={onRetry} />
    </ScrollView>
  );
}

/** Catches errors while drawing screens. */
export class ErrorBoundary extends Component<{ children?: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error(error);
  }
  render() {
    if (this.state.error) return <ErrorView error={this.state.error} onRetry={() => this.setState({ error: null })} />;
    return this.props.children;
  }
}
