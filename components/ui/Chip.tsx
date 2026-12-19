import React, { memo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Colors } from '../../constants/colors';
import { Radius } from '../../constants/spacing';
import { Type } from '../../constants/typography';
import { selection } from '../../lib/haptics';

type Props = {
  label: string;
  selected?: boolean;
  color?: string;
  soft?: string;
  onPress?: () => void;
};

export const Chip = memo(({ label, selected, color = Colors.ink, soft = Colors.surface, onPress }: Props) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ selected: !!selected }}
    disabled={!onPress}
    hitSlop={4}
    onPress={() => {
      selection();
      onPress?.();
    }}
    style={({ pressed }) => [
      styles.chip,
      selected ? styles.chipOn : { backgroundColor: soft },
      pressed ? styles.pressed : null,
    ]}
  >
    <Text style={[styles.label, { color: selected ? Colors.surface : color }]}>{label}</Text>
  </Pressable>
));

const styles = StyleSheet.create({
  chip: {
    minHeight: 36,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  chipOn: { backgroundColor: Colors.heroBg, borderColor: Colors.heroBg },
  pressed: { opacity: 0.74, transform: [{ scale: 0.96 }] },
  label: { ...Type.caption, fontFamily: 'Inter_600SemiBold' },
});
