import React, { useMemo, useState } from 'react';
import { KeyboardTypeOptions, Platform, StyleSheet, Text, TextInput, TextStyle, View } from 'react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/spacing';
import { Type } from '../../constants/typography';

type Props = {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  multiline?: boolean;
  numberOfLines?: number;
  keyboardType?: KeyboardTypeOptions;
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  error?: string;
  onBlur?: () => void;
};

const webInput = (Platform.OS === 'web' ? { outlineStyle: 'none', outlineWidth: 0 } : {}) as TextStyle;

export const TextField = ({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  numberOfLines,
  keyboardType,
  secureTextEntry,
  autoCapitalize,
  error,
  onBlur,
}: Props) => {
  const [focused, setFocused] = useState(false);
  const borderColor = useMemo(
    () => (error ? Colors.danger : focused ? Colors.accent : Colors.hairline),
    [error, focused],
  );

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={[styles.label, focused ? styles.labelFocused : null, error ? styles.labelError : null]}>{label}</Text> : null}
      <TextInput
        style={[
          styles.input,
          webInput,
          { borderColor, borderWidth: focused || error ? 1.5 : 1 },
          multiline ? styles.multiline : null,
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.text4}
        multiline={multiline}
        numberOfLines={numberOfLines}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCapitalize === 'none' ? false : undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          onBlur?.();
        }}
        selectionColor={Colors.accent}
        accessibilityLabel={label}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  label: { ...Type.label, fontSize: 11, color: Colors.text3, paddingLeft: 2 },
  labelFocused: { color: Colors.accent },
  labelError: { color: Colors.danger },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    color: Colors.ink,
    ...Type.body,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  multiline: { minHeight: 120, textAlignVertical: 'top' },
  error: { ...Type.caption, color: Colors.danger, paddingLeft: 2 },
});
