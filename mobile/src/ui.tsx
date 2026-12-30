import { ReactNode, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, TextInput, TextInputProps, View } from 'react-native';

export const colors = {
  bg: '#09090d',
  card: '#12131b',
  raised: '#1b1d29',
  border: '#2c2f40',
  text: '#f4f5fb',
  muted: '#b4b9cc',
  faint: '#8a90a6',
  accent: '#6f5ef5',
  blue: '#6bb4ff',
  danger: '#ff8a8a',
  ok: '#7fdca4',
};

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      {title ? (
        <Text style={styles.cardTitle} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

export function Copy({ children, tone }: { children: ReactNode; tone?: 'error' | 'ok' | 'faint' }) {
  const color = tone === 'error' ? colors.danger : tone === 'ok' ? colors.ok : tone === 'faint' ? colors.faint : colors.muted;
  return (
    <Text style={[styles.copy, { color }]} accessibilityLiveRegion={tone === 'error' || tone === 'ok' ? 'polite' : 'none'}>
      {children}
    </Text>
  );
}

export function Field({ label, secret, style, ...props }: TextInputProps & { label: string; secret?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.faint}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          importantForAutofill="no"
          secureTextEntry={secret && !shown}
          style={[styles.input, props.multiline && styles.multiline, style]}
          {...props}
        />
        {secret ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${shown ? 'Hide' : 'Show'} ${label}`}
            onPress={() => setShown(!shown)}
            style={styles.reveal}
          >
            <Text style={styles.revealText}>{shown ? 'Hide' : 'Show'}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  busy,
  disabled,
  grow,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'ghost';
  busy?: boolean;
  disabled?: boolean;
  grow?: boolean;
}) {
  const off = busy || disabled;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(off), busy: Boolean(busy) }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        styles[kind],
        grow && { flex: 1 },
        (pressed || off) && { opacity: 0.6 },
      ]}
    >
      {busy ? <ActivityIndicator color={colors.text} /> : null}
      <Text style={[styles.buttonText, kind === 'danger' && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.toggle}>
      <Text style={[styles.copy, { flex: 1, color: colors.text }]}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.accent, false: colors.border }}
        thumbColor={colors.text}
      />
    </View>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { paddingHorizontal: 20, paddingBottom: 32, gap: 16 },
  kicker: { color: colors.blue, letterSpacing: 2, textTransform: 'uppercase', fontSize: 12, fontWeight: '700' },
  title: { color: colors.text, fontSize: 30, fontWeight: '700' },
  copy: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  card: { backgroundColor: colors.card, borderRadius: 20, padding: 16, gap: 14, borderWidth: 1, borderColor: colors.border },
  cardTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  field: { gap: 6 },
  label: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  inputRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.border, borderRadius: 12 },
  input: { flex: 1, color: colors.text, fontSize: 16, paddingHorizontal: 14, paddingVertical: 12, minHeight: 48 },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
  reveal: { paddingHorizontal: 14, minHeight: 48, justifyContent: 'center' },
  revealText: { color: colors.blue, fontWeight: '600' },
  button: { minHeight: 48, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: colors.accent },
  secondary: { backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.border },
  danger: { backgroundColor: '#2a1519', borderWidth: 1, borderColor: '#5a2a31' },
  ghost: { backgroundColor: 'transparent' },
  buttonText: { color: colors.text, fontWeight: '600', fontSize: 15, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  avatar: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.blue, fontSize: 18, fontWeight: '700' },
  entryTitle: { color: colors.text, fontWeight: '600', fontSize: 16 },
  value: { color: colors.text, fontSize: 16, lineHeight: 23 },
  mono: { color: colors.text, fontSize: 16, lineHeight: 24, fontFamily: 'monospace' },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 8, paddingTop: 6 },
  tab: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  tabActive: { backgroundColor: colors.accent },
  tabText: { color: colors.muted, fontWeight: '600', fontSize: 14 },
});
