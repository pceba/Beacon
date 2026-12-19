import React, { memo, useCallback } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, TextStyle, View } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/spacing';
import { Type } from '../../constants/typography';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  accessibilityLabel: string;
  tone?: 'light' | 'dark';
  autoFocus?: boolean;
  autoCorrect?: boolean;
  maxLength?: number;
};

const webInputNoOutline: TextStyle | null = Platform.OS === 'web' ? ({ outlineWidth: 0 } as TextStyle) : null;

export const SearchField = memo(
  ({ value, onChangeText, placeholder, accessibilityLabel, tone = 'light', autoFocus, autoCorrect, maxLength }: Props) => {
    const dark = tone === 'dark';
    const clear = useCallback(() => onChangeText(''), [onChangeText]);

    return (
      <View style={[styles.wrap, dark ? styles.wrapDark : styles.wrapLight]}>
        <Search color={dark ? Colors.heroSubtle : Colors.text3} size={dark ? 15 : 17} strokeWidth={2.2} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={dark ? Colors.heroSubtle : Colors.text4}
          accessibilityLabel={accessibilityLabel}
          autoFocus={autoFocus}
          autoCorrect={autoCorrect}
          maxLength={maxLength}
          returnKeyType="done"
          style={[styles.input, dark ? styles.inputDark : styles.inputLight, webInputNoOutline]}
        />
        {value.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Limpiar búsqueda"
            hitSlop={8}
            onPress={clear}
            style={({ pressed }) => [dark ? null : styles.clearLight, pressed ? styles.pressed : null]}
          >
            <X color={dark ? Colors.heroMuted : Colors.text2} size={14} strokeWidth={2.4} />
          </Pressable>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  wrapLight: {
    gap: Spacing.sm,
    backgroundColor: Colors.fill,
    borderColor: Colors.hairline,
    paddingHorizontal: Spacing.md,
    minHeight: 48,
  },
  wrapDark: {
    gap: 8,
    backgroundColor: Colors.heroSurface,
    borderColor: Colors.heroBorder,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  input: { flex: 1, paddingVertical: 0 },
  inputLight: { ...Type.body, color: Colors.ink, minHeight: 46 },
  inputDark: { ...Type.body, fontSize: 14.5, color: Colors.heroText, minHeight: 40 },
  clearLight: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.track,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.72, transform: [{ scale: 0.95 }] },
});
