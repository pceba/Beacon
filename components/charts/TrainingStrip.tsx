import React, { memo, useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../constants/colors';
import { selection } from '../../lib/haptics';
import { ChartBar, ColumnChart } from './ColumnChart';

export type TrainDay = { label: string; tag: string; accessibilityLabel: string };

type Props = {
  mode: 'week' | 'bars';
  days: TrainDay[];
  bars: ChartBar[];
  animateKey: string;
  hideTooltip?: boolean;
  onInspect?: (label: string | null) => void;
};

export const TrainingStrip = memo(({ mode, days, bars, animateKey, hideTooltip = false, onInspect }: Props) => {
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  useEffect(() => {
    setSelectedDay(null);
    onInspect?.(null);
  }, [animateKey, mode, onInspect]);

  const onBarSelect = useCallback((bar: ChartBar | null) => onInspect?.(bar ? bar.tooltip : null), [onInspect]);

  if (mode === 'bars') {
    return (
      <ColumnChart
        bars={bars}
        color={Colors.workout}
        selectedColor="#1631A3"
        animateKey={animateKey}
        hideTooltip={hideTooltip}
        onSelect={onBarSelect}
      />
    );
  }

  return (
    <View style={styles.row}>
      {days.map((day, index) => {
        const active = Boolean(day.tag);
        const isSelected = selectedDay === index;
        return (
          <Pressable
            key={`${day.label}-${index}`}
            accessibilityRole="button"
            accessibilityLabel={day.accessibilityLabel}
            accessibilityState={{ selected: isSelected }}
            onPress={() => {
              selection();
              const next = isSelected ? null : index;
              setSelectedDay(next);
              onInspect?.(next != null ? day.accessibilityLabel : null);
            }}
            style={({ pressed }) => [styles.day, pressed ? styles.pressed : null]}
          >
            <View style={[styles.circle, active ? styles.circleOn : null, isSelected ? styles.circleSelected : null]}>
              <Text numberOfLines={1} style={[styles.tag, active ? styles.tagOn : null, isSelected ? styles.tagSelected : null]}>
                {active ? day.tag.toUpperCase() : '·'}
              </Text>
            </View>
            <Text style={[styles.letter, active || isSelected ? styles.letterOn : null]}>{day.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, alignItems: 'center', gap: 6 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.94 }] },
  circle: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleOn: {
    backgroundColor: Colors.accentSoft,
    borderColor: 'rgba(36, 72, 216, 0.24)',
  },
  circleSelected: {
    backgroundColor: Colors.heroBg,
    borderColor: Colors.heroBg,
  },
  tag: { fontFamily: 'Inter_600SemiBold', fontSize: 10.5, letterSpacing: 0.3, color: Colors.text4 },
  tagOn: { color: Colors.workout },
  tagSelected: { color: Colors.heroText },
  letter: { fontFamily: 'Inter_600SemiBold', fontSize: 11, color: Colors.text3 },
  letterOn: { color: Colors.ink },
});
