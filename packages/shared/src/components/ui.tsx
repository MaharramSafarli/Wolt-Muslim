import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { colors, font, radius, space } from '../theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  icon,
  style,
  size = 'lg',
  right,
}: {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  size?: 'sm' | 'md' | 'lg';
  right?: ReactNode;
}) {
  const v = {
    primary: { bg: colors.primary, fg: '#fff' },
    secondary: { bg: colors.primarySoft, fg: colors.primary },
    ghost: { bg: 'transparent', fg: colors.primary },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    success: { bg: colors.success, fg: '#fff' },
  }[variant];
  const h = { sm: 36, md: 44, lg: 54 }[size];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: v.bg, height: h, opacity: disabled ? 0.45 : pressed ? 0.85 : 1, paddingHorizontal: size === 'sm' ? 14 : 20 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={size === 'sm' ? 16 : 20} color={v.fg} style={{ marginRight: 8 }} />}
          <Text style={{ color: v.fg, fontWeight: '700', fontSize: size === 'sm' ? 14 : 16, flexShrink: 1 }} numberOfLines={1}>
            {title}
          </Text>
          {right}
        </>
      )}
    </Pressable>
  );
}

export function Input({ label, error, style, ...props }: TextInputProps & { label?: string; error?: string | null }) {
  return (
    <View style={{ marginBottom: space.md }}>
      {label && <Text style={styles.label}>{label}</Text>}
      <TextInput
        placeholderTextColor={colors.textMuted}
        {...props}
        style={[styles.input, props.multiline && { height: 96, paddingTop: 14, textAlignVertical: 'top' }, error ? { borderColor: colors.danger } : null, style]}
      />
      {error ? <Text style={{ color: colors.danger, fontSize: 12, marginTop: 4 }}>{error}</Text> : null}
    </View>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.card, style, pressed && { opacity: 0.9 }]}>
        {children}
      </Pressable>
    );
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: string }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && { backgroundColor: colors.primary }]}>
      {icon ? <Text style={{ marginRight: 6 }}>{icon}</Text> : null}
      <Text style={{ fontWeight: '600', color: active ? '#fff' : colors.text, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = 'info' }: { label: string; tone?: 'info' | 'warning' | 'success' | 'danger' | 'neutral' }) {
  const t = {
    info: [colors.primarySoft, colors.primary],
    warning: [colors.warningSoft, '#B7791F'],
    success: [colors.successSoft, '#138A3E'],
    danger: [colors.dangerSoft, colors.danger],
    neutral: [colors.bgSoft, colors.textSecondary],
  }[tone];
  return (
    <View style={{ backgroundColor: t[0], paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' }}>
      <Text style={{ color: t[1], fontWeight: '700', fontSize: 12 }}>{label}</Text>
    </View>
  );
}

export function Row({ children, style, gap = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Section({ title, children, right, style }: { title?: string; children: ReactNode; right?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginBottom: space.xl }, style]}>
      {title ? (
        <Row style={{ justifyContent: 'space-between', marginBottom: space.md }}>
          <Text style={font.h2}>{title}</Text>
          {right}
        </Row>
      ) : null}
      {children}
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

export function Empty({ icon = 'file-tray-outline', title, text, action }: { icon?: IconName; title: string; text?: string; action?: ReactNode }) {
  return (
    <View style={[styles.center, { padding: space.xxl }]}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={36} color={colors.primary} />
      </View>
      <Text style={[font.h3, { textAlign: 'center', marginTop: space.lg }]}>{title}</Text>
      {text ? <Text style={[font.small, { textAlign: 'center', marginTop: 6 }]}>{text}</Text> : null}
      {action ? <View style={{ marginTop: space.lg }}>{action}</View> : null}
    </View>
  );
}

export function ErrorText({ error }: { error?: unknown }) {
  if (!error) return null;
  return <Text style={{ color: colors.danger, marginVertical: space.sm }}>{(error as Error).message}</Text>;
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: space.md }, style]} />;
}

export function IconButton({ icon, onPress, color = colors.text, bg = colors.bgSoft, size = 40, badge }: { icon: IconName; onPress?: () => void; color?: string; bg?: string; size?: number; badge?: number }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 }]}>
      <Ionicons name={icon} size={size * 0.5} color={color} />
      {badge ? (
        <View style={styles.dot}>
          <Text style={{ color: '#fff', fontSize: 10, fontWeight: '800' }}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function ListItem({ icon, title, subtitle, onPress, right, danger }: { icon?: IconName; title: string; subtitle?: string; onPress?: () => void; right?: ReactNode; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.listItem, pressed && onPress && { backgroundColor: colors.bgSoft }]}>
      {icon && (
        <View style={styles.listIcon}>
          <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.text} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={[font.body, { fontWeight: '600' }, danger && { color: colors.danger }]}>{title}</Text>
        {subtitle ? <Text style={font.small}>{subtitle}</Text> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null)}
    </Pressable>
  );
}

export function Stepper({ value, onChange, min = 0 }: { value: number; onChange: (v: number) => void; min?: number }) {
  return (
    <Row gap={4} style={{ backgroundColor: colors.primarySoft, borderRadius: radius.pill, padding: 2 }}>
      <IconButton icon={value - 1 <= min && min === 0 ? 'trash-outline' : 'remove'} size={32} bg="transparent" color={colors.primary} onPress={() => onChange(Math.max(min, value - 1))} />
      <Text style={{ minWidth: 20, textAlign: 'center', fontWeight: '700', color: colors.primary }}>{value}</Text>
      <IconButton icon="add" size={32} bg="transparent" color={colors.primary} onPress={() => onChange(value + 1)} />
    </Row>
  );
}

export function SummaryLine({ label, value, bold, style }: { label: string; value: string; bold?: boolean; style?: StyleProp<TextStyle> }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginVertical: 4 }}>
      <Text style={[bold ? font.h3 : font.body, !bold && { color: colors.textSecondary }, style]}>{label}</Text>
      <Text style={[bold ? font.h3 : font.body, style]}>{value}</Text>
    </Row>
  );
}

export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={[styles.toggle, { backgroundColor: value ? colors.success : colors.border }]}>
      <View style={[styles.knob, { transform: [{ translateX: value ? 20 : 0 }] }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  label: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },
  input: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.bgSoft,
    paddingHorizontal: space.lg,
    fontSize: 16,
    color: colors.text,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  card: { backgroundColor: colors.bg, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: colors.border },
  chip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, height: 38, borderRadius: radius.pill, backgroundColor: colors.bgSoft },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  listItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: space.lg, gap: space.md },
  listIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bgSoft, alignItems: 'center', justifyContent: 'center' },
  toggle: { width: 50, height: 30, borderRadius: 15, padding: 3 },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff' },
});
