import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Colors } from '../../constants/colors';
import { cardShadow } from '../../constants/spacing';
import { Type } from '../../constants/typography';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { selection } from '../../lib/haptics';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  value: T;
  options: Array<Option<T>>;
  onChange: (value: T) => void;
  tone?: 'light' | 'dark';
};

const PAD = 4;
const GAP = 4;
const TIMING = { duration: 180, easing: Easing.out(Easing.cubic) };

export const Segmented = <T extends string>({ value, options, onChange, tone = 'light' }: Props<T>) => {
  const reduce = useReduceMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const count = Math.max(options.length, 1);
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const innerWidth = Math.max(0, trackWidth - PAD * 2 - GAP * (count - 1));
  const itemWidth = innerWidth / count;
  const targetX = activeIndex * (itemWidth + GAP);

  const offset = useSharedValue(0);
  const initialized = useSharedValue(false);

  useEffect(() => {
    if (itemWidth <= 0) return;
    if (!initialized.value || reduce) {
      offset.value = targetX;
      initialized.value = true;
      return;
    }
    offset.value = withTiming(targetX, TIMING);
  }, [initialized, itemWidth, offset, reduce, targetX]);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value }],
  }));

  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0 && next !== trackWidth) setTrackWidth(next);
  };

  const dark = tone === 'dark';

  return (
    <View accessibilityRole="tablist" onLayout={onLayout} style={[styles.track, dark ? styles.trackDark : null]}>
      {itemWidth > 0 ? (
        <Animated.View pointerEvents="none" style={[styles.thumb, { width: itemWidth }, thumbStyle]} />
      ) : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            onPress={() => {
              if (option.value === value) return;
              selection();
              onChange(option.value);
            }}
            style={[styles.item, itemWidth <= 0 && selected ? styles.itemFallbackOn : null]}
            hitSlop={4}
          >
            <Text numberOfLines={1} style={[styles.label, dark ? styles.labelDark : null, selected ? styles.labelOn : null]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    position: 'relative',
    flexDirection: 'row',
    backgroundColor: Colors.track,
    borderRadius: 15,
    padding: PAD,
    gap: GAP,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  trackDark: {
    backgroundColor: Colors.heroSurface,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  thumb: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: 11,
    backgroundColor: Colors.surface,
    ...cardShadow,
  },
  item: { flex: 1, minHeight: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  itemFallbackOn: { backgroundColor: Colors.surface, ...cardShadow },
  label: { ...Type.caption, color: Colors.text2, textAlign: 'center' },
  labelDark: { color: Colors.heroMuted },
  labelOn: { ...Type.bodyStrong, color: Colors.ink, fontSize: 13, lineHeight: 18 },
});
