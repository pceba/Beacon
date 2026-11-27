import React, { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Minus, Plus } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { selection } from '../../lib/haptics';
import { Type, tabular } from '../../constants/typography';

type Props = {
  value: string;
  onDecrement: () => void;
  onIncrement: () => void;
  decrementLabel: string;
  incrementLabel: string;
};

// Ciclo de repetición al mantener pulsado: idle -> waiting (400 ms) -> repeating (cada 120 ms) -> idle.
type HoldState =
  | { phase: 'idle' }
  | { phase: 'waiting'; delay: ReturnType<typeof setTimeout> }
  | { phase: 'repeating'; interval: ReturnType<typeof setInterval> };

export const Stepper = ({ value, onDecrement, onIncrement, decrementLabel, incrementLabel }: Props) => {
  const holdRef = useRef<HoldState>({ phase: 'idle' });
  const decRef = useRef(onDecrement);
  const incRef = useRef(onIncrement);
  decRef.current = onDecrement;
  incRef.current = onIncrement;

  const stop = useCallback(() => {
    const current = holdRef.current;
    if (current.phase === 'waiting') clearTimeout(current.delay);
    else if (current.phase === 'repeating') clearInterval(current.interval);
    holdRef.current = { phase: 'idle' };
  }, []);

  useEffect(() => stop, [stop]);

  const startHold = useCallback(
    (direction: 'dec' | 'inc') => {
      stop();
      const step = () => {
        if (direction === 'dec') decRef.current();
        else incRef.current();
        selection();
      };
      step();
      const delay = setTimeout(() => {
        const interval = setInterval(step, 120);
        holdRef.current = { phase: 'repeating', interval };
      }, 400);
      holdRef.current = { phase: 'waiting', delay };
    },
    [stop],
  );

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={decrementLabel}
        onPressIn={() => startHold('dec')}
        onPressOut={stop}
        style={({ pressed }) => [styles.step, pressed ? styles.stepPressed : null]}
      >
        <Minus color={Colors.ink} size={17} strokeWidth={2.3} />
      </Pressable>
      <Text maxFontSizeMultiplier={1.3} style={styles.value}>
        {value}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={incrementLabel}
        onPressIn={() => startHold('inc')}
        onPressOut={stop}
        style={({ pressed }) => [styles.step, pressed ? styles.stepPressed : null]}
      >
        <Plus color={Colors.ink} size={17} strokeWidth={2.3} />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  step: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  stepPressed: { backgroundColor: Colors.track, transform: [{ scale: 0.92 }] },
  value: { ...Type.section, fontSize: 16, ...tabular, color: Colors.ink, minWidth: 64, textAlign: 'center' },
});
