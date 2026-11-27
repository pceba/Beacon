import React, { memo, useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { MoreHorizontal } from 'lucide-react-native';
import { Colors } from '../../../constants/colors';
import { cardShadow, Radius, Spacing } from '../../../constants/spacing';
import { Type } from '../../../constants/typography';
import { useReduceMotion } from '../../../hooks/useReduceMotion';
import { ElapsedTimer } from './ElapsedTimer';

type Live = { mode: 'live'; startedAt: string; onMenu: () => void; onFinish: () => void; finishing?: boolean };
type Edit = { mode: 'edit'; title: string; onMenu: () => void; onClose: () => void };

const PulsingDot = () => {
  const reduce = useReduceMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduce) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(withSequence(withTiming(0.35, { duration: 850 }), withTiming(1, { duration: 850 })), -1, false);
  }, [pulse, reduce]);

  const dotStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return <Animated.View style={[styles.liveDot, dotStyle]} />;
};

// Barra de 58: en curso «⋯ · [● 18:24] · Terminar»; al editar «Cancelar · fecha · ⋯ Listo».
export const SessionTopBar = memo((props: Live | Edit) => {
  const more = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Más opciones"
      onPress={props.onMenu}
      style={({ pressed }) => [styles.icon, pressed ? styles.pressed : null]}
    >
      <MoreHorizontal color={Colors.ink} size={20} />
    </Pressable>
  );

  if (props.mode === 'live') {
    return (
      <View style={styles.bar}>
        <View style={styles.side}>{more}</View>
        <View style={styles.timerPill}>
          <PulsingDot />
          <ElapsedTimer startedAt={props.startedAt} color={Colors.heroText} />
        </View>
        <View style={[styles.side, styles.right]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Terminar entreno"
            disabled={props.finishing}
            onPress={props.onFinish}
            style={({ pressed }) => [styles.finish, props.finishing ? styles.finishing : null, pressed ? styles.pressed : null]}
          >
            <Text style={styles.finishText}>Terminar</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.bar}>
      <View style={styles.side}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancelar" onPress={props.onClose} style={styles.text}>
          <Text style={styles.cancel}>Cancelar</Text>
        </Pressable>
      </View>
      <Text numberOfLines={1} style={styles.title}>
        {props.title}
      </Text>
      <View style={[styles.side, styles.right]}>
        {more}
        <Pressable accessibilityRole="button" accessibilityLabel="Listo" onPress={props.onClose} style={styles.text}>
          <Text style={styles.done}>Listo</Text>
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  bar: { height: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.md },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  right: { justifyContent: 'flex-end' },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    ...cardShadow,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroBg,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  liveDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#60A5FA' },
  text: { minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.md },
  cancel: { ...Type.body, color: Colors.text2 },
  done: { ...Type.bodyStrong, color: Colors.accent },
  title: { ...Type.bodyStrong, color: Colors.ink },
  finish: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: Spacing.s16,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroBg,
  },
  finishing: { opacity: 0.55 },
  finishText: { ...Type.bodyStrong, fontSize: 14, color: Colors.surface },
  pressed: { opacity: 0.76, transform: [{ scale: 0.96 }] },
});
