import React, { memo } from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Colors } from '../../constants/colors';
import { cardShadow, Radius } from '../../constants/spacing';

type Props = {
  children: React.ReactNode;
  inset?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
};

export const Card = memo(({ children, inset, style, onPress }: Props) => {
  const box = [styles.card, inset ? styles.inset : null, style];
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [box, pressed ? styles.pressed : null]}>
        {children}
      </Pressable>
    );
  }
  return <View style={box}>{children}</View>;
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.hairline,
    ...cardShadow,
  },
  inset: { paddingVertical: 0, paddingHorizontal: 18 },
  pressed: { opacity: 0.86 },
});
