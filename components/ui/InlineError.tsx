import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertCircle } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { cardShadow, Radius, Spacing } from '../../constants/spacing';
import { Type } from '../../constants/typography';
import { Button } from './Button';

type Props = { title: string; body: string; onRetry: () => void };

export const InlineError = ({ title, body, onRetry }: Props) => (
  <View style={styles.wrap}>
    <View style={styles.head}>
      <View style={styles.icon}>
        <AlertCircle color={Colors.danger} size={16} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{body}</Text>
      </View>
    </View>
    <Button title="Reintentar" variant="outline" size="md" onPress={onRetry} />
  </View>
);

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.md,
    padding: 16,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(184, 42, 32, 0.14)',
    ...cardShadow,
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: Colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, gap: 3 },
  title: { ...Type.bodyStrong, fontSize: 15, color: Colors.ink },
  body: { ...Type.caption, color: Colors.text2 },
});
