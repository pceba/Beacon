import React, { useCallback, useRef } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import ReanimatedSwipeable, { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { interpolate, SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { Trash2 } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius } from '../../constants/spacing';
import { Type } from '../../constants/typography';
import { warning } from '../../lib/haptics';

type Props = {
  children: React.ReactNode;
  label: string;
  onDelete: () => void;
};

type SwipePhase = 'idle' | 'triggered';

const RightAction = ({
  progress,
  label,
  onPress,
}: {
  progress: SharedValue<number>;
  label: string;
  onPress: () => void;
}) => {
  const animStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.35, 1], [0, 0.7, 1], 'clamp'),
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.82, 1], 'clamp') }],
  }));

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.action}>
      <Animated.View style={[styles.actionInner, animStyle]}>
        <Trash2 color={Colors.surface} size={16} strokeWidth={2.3} />
        <Text style={styles.actionText}>Eliminar</Text>
      </Animated.View>
    </Pressable>
  );
};

export const SwipeRow = ({ children, label, onDelete }: Props) => {
  const swipeable = useRef<SwipeableMethods>(null);
  const phase = useRef<SwipePhase>('idle');

  const triggerDelete = useCallback(() => {
    if (phase.current === 'triggered') return;
    phase.current = 'triggered';
    warning();
    onDelete();
    // Si la fila sigue montada (p. ej. al fallar el borrado), se cierra para poder reintentar.
    swipeable.current?.close();
  }, [onDelete]);

  const reset = useCallback(() => {
    phase.current = 'idle';
  }, []);

  return (
    <ReanimatedSwipeable
      ref={swipeable}
      friction={1.8}
      overshootRight={false}
      rightThreshold={52}
      renderRightActions={(progress) => <RightAction progress={progress} label={label} onPress={triggerDelete} />}
      onSwipeableOpen={triggerDelete}
      onSwipeableClose={reset}
    >
      {children}
    </ReanimatedSwipeable>
  );
};

const styles = StyleSheet.create({
  action: {
    backgroundColor: Colors.danger,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
    borderRadius: Radius.md,
    marginLeft: 8,
  },
  actionInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionText: { ...Type.bodyStrong, fontSize: 13.5, color: Colors.surface },
});
