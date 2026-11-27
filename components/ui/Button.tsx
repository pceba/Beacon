import React from 'react';
import { ActivityIndicator, StyleSheet, Text, ViewStyle } from 'react-native';
import { Colors } from '../../constants/colors';
import { cardShadow, heroShadow } from '../../constants/spacing';
import { Type } from '../../constants/typography';
import { PressableScale } from '../PressableScale';

type Variant = 'primary' | 'secondary' | 'outline' | 'danger' | 'dangerFill' | 'ghost';
type Size = 'lg' | 'md';

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

export const Button = ({ title, onPress, variant = 'primary', size = 'lg', loading, disabled, style }: Props) => {
  const spinner = variant === 'primary' ? Colors.surface : variant === 'dangerFill' ? Colors.danger : Colors.accent;

  return (
    <PressableScale
      accessibilityLabel={title}
      disabled={disabled || loading}
      onPress={onPress}
      style={[styles.base, styles[size], styles[variant], disabled ? styles.disabled : null, style]}
    >
      {loading ? (
        <ActivityIndicator color={disabled ? Colors.text4 : spinner} />
      ) : (
        <Text style={[styles.label, styles[`${variant}Text`], disabled ? styles.disabledText : null]}>{title}</Text>
      )}
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  lg: { minHeight: 54, borderRadius: 16 },
  md: { minHeight: 48, borderRadius: 14 },
  primary: {
    backgroundColor: Colors.heroBg,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    ...heroShadow,
  },
  secondary: { backgroundColor: Colors.accentSoft },
  outline: { backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.hairline, ...cardShadow },
  danger: { backgroundColor: 'transparent' },
  dangerFill: { backgroundColor: Colors.dangerSoft },
  ghost: { backgroundColor: 'transparent' },
  label: { ...Type.bodyStrong, fontSize: 15.5 },
  primaryText: { color: Colors.surface },
  secondaryText: { color: Colors.accent },
  outlineText: { color: Colors.ink },
  dangerText: { color: Colors.danger },
  dangerFillText: { color: Colors.danger },
  ghostText: { color: Colors.text2 },
  disabled: { backgroundColor: Colors.track, borderColor: 'transparent', shadowOpacity: 0, elevation: 0 },
  disabledText: { color: Colors.text4 },
});
