import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type } from '../../../constants/typography';

export type MenuItem = { key: string; label: string; danger?: boolean; disabled?: boolean };

type Props = { title?: string; items: MenuItem[]; onSelect: (key: string) => void };

// Contenido de una hoja de opciones (⋯): filas de 54 con feedback táctil.
export const ActionMenu = memo(({ title, items, onSelect }: Props) => (
  <View style={styles.wrap}>
    {title ? (
      <Text numberOfLines={1} style={styles.title}>
        {title}
      </Text>
    ) : null}
    {items.map((item, index) => (
      <Pressable
        key={item.key}
        accessibilityRole="button"
        accessibilityLabel={item.label}
        accessibilityState={{ disabled: !!item.disabled }}
        disabled={item.disabled}
        onPress={() => onSelect(item.key)}
        style={({ pressed }) => [
          styles.row,
          index === items.length - 1 ? styles.last : null,
          pressed ? styles.rowPressed : null,
        ]}
      >
        <Text style={[styles.label, item.danger ? styles.danger : null, item.disabled ? styles.disabled : null]}>{item.label}</Text>
      </Pressable>
    ))}
  </View>
));

const styles = StyleSheet.create({
  wrap: { gap: 2 },
  title: { ...Type.headline, fontSize: 19, lineHeight: 24, color: Colors.ink, marginBottom: Spacing.sm, paddingHorizontal: 4 },
  row: {
    minHeight: 54,
    justifyContent: 'center',
    paddingHorizontal: 10,
    marginHorizontal: -10,
    borderRadius: Radius.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  rowPressed: { backgroundColor: Colors.fill },
  last: { borderBottomWidth: 0 },
  label: { ...Type.bodyStrong, fontSize: 15.5, color: Colors.ink },
  danger: { color: Colors.danger },
  disabled: { color: Colors.text4 },
});
