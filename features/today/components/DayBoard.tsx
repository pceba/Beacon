import React, { memo, useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { Droplets, Dumbbell, Flame, Moon, Utensils } from 'lucide-react-native';
import { AnimatedNumber } from '../../../components/ui/AnimatedNumber';
import { Colors } from '../../../constants/colors';
import { Motion } from '../../../constants/motion';
import { useReduceMotion } from '../../../hooks/useReduceMotion';
import { selection } from '../../../lib/haptics';
import { toast } from '../../../lib/toast';
import { formatFlexible, formatHours, formatNumber, formatWater } from '../../../utils/format';
import { Entrance } from '../hooks/useEntrance';
import { CellLabel, cellStyles as styles, Track } from './cellParts';

type Props = {
  waterMl: number;
  waterGoal: number;
  sleep: number;
  sleepGoal: number;
  moved: boolean;
  calories: number;
  caloriesGoal: number;
  proteinG?: number;
  proteinGoal?: number;
  enter: Entrance['enter'];
  onWater: (delta: number) => void;
  onSleep: () => void;
  onMove: () => void;
  onTrain: () => void;
  onMeal: () => void;
};

const PILL_SLOP = { top: 10, bottom: 10, left: 8, right: 8 };

const percent = (value: number, goal: number) => Math.min(100, Math.round((value / Math.max(goal, 1)) * 100));

// Libro del día: cuadrícula 2×2 de instrumentos de salud.
export const DayBoard = memo(({ waterMl, waterGoal, sleep, sleepGoal, moved, calories, caloriesGoal, proteinG = 0, proteinGoal = 0, enter, onWater, onSleep, onMove, onTrain, onMeal }: Props) => (
  <Animated.View entering={enter(2)} style={styles.board}>
    <WaterCell value={waterMl} goal={waterGoal} onAdd={onWater} />
    <SleepCell hours={sleep} goal={sleepGoal} onPress={onSleep} />
    <MoveCell done={moved} onPress={onMove} onTrain={onTrain} />
    <MealCell calories={calories} goal={caloriesGoal} proteinG={proteinG} proteinGoal={proteinGoal} onPress={onMeal} />
  </Animated.View>
));

const WaterCell = memo(({ value, goal, onAdd }: { value: number; goal: number; onAdd: (delta: number) => void }) => {
  const reduce = useReduceMotion();
  const pillScale = useSharedValue(1);
  const pillStyle = useAnimatedStyle(() => ({ transform: [{ scale: pillScale.value }] }));

  const add = useCallback(() => {
    if (!reduce) {
      pillScale.value = withSequence(withSpring(1.16, Motion.springPop), withSpring(1, Motion.spring));
    }
    onAdd(250);
  }, [onAdd, pillScale, reduce]);
  const subtract = useCallback(() => {
    if (value <= 0) return;
    const step = Math.min(250, value);
    selection();
    onAdd(-step);
    toast.show({
      message: `−${formatWater(step)} de agua`,
      action: { label: 'Deshacer', onPress: () => onAdd(step) },
    });
  }, [onAdd, value]);

  const met = value >= goal && goal > 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Agua"
      accessibilityHint="Toca para sumar 250 ml. Mantén pulsado para restar."
      onPress={add}
      onLongPress={subtract}
      style={({ pressed }) => [styles.cell, met ? styles.cellMet : null, pressed ? styles.cellPressed : null]}
    >
      <CellLabel name="Agua" color={Colors.water} soft={Colors.waterSoft} icon={Droplets} met={met}>
        <Animated.View style={[styles.pill, pillStyle]}>
          <Text maxFontSizeMultiplier={1.25} style={styles.pillText}>+250</Text>
        </Animated.View>
      </CellLabel>
      <View style={styles.valueBlock}>
        <View style={styles.valueRow}>
          <AnimatedNumber value={value} kind="water" style={styles.figure} />
        </View>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={[styles.caption, met ? styles.captionMet : null]}>
          {met ? `Meta ${formatWater(goal)} cumplida` : `Meta ${formatWater(goal)}`}
        </Text>
      </View>
      <Track percent={percent(value, goal)} color={met ? Colors.success : Colors.water} trackColor={met ? Colors.successSoft : Colors.waterSoft} />
    </Pressable>
  );
});

const SleepCell = memo(({ hours, goal, onPress }: { hours: number; goal: number; onPress: () => void }) => {
  const met = hours >= goal && goal > 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Sueño"
      onPress={onPress}
      style={({ pressed }) => [styles.cell, styles.cellEdge, met ? styles.cellMet : null, pressed ? styles.cellPressed : null]}
    >
      <CellLabel name="Sueño" color={Colors.sleep} soft={Colors.sleepSoft} icon={Moon} met={met} />
      {hours > 0 ? (
        <View style={styles.valueBlock}>
          <View style={styles.valueLine}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.3} style={styles.figure}>
              {formatFlexible(hours, 1)}
            </Text>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={styles.unit}>
              h
            </Text>
          </View>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={[styles.caption, met ? styles.captionMet : null]}>
            {met ? 'Descanso cumplido' : `Meta ${formatHours(goal)}`}
          </Text>
        </View>
      ) : (
        <View style={styles.copy}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.25} style={styles.stateTitle}>
            Sin registrar
          </Text>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={styles.caption}>Toca para añadir</Text>
        </View>
      )}
      <Track percent={percent(hours, goal)} color={met ? Colors.success : Colors.sleepLow} trackColor={met ? Colors.successSoft : Colors.sleepSoft} />
    </Pressable>
  );
});

const MoveCell = memo(({ done, onPress, onTrain }: { done: boolean; onPress: () => void; onTrain: () => void }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={done ? 'Movimiento hecho' : 'Marcar movimiento'}
    onPress={onPress}
    style={({ pressed }) => [styles.cell, styles.cellBottom, done ? styles.cellMet : null, pressed ? styles.cellPressed : null]}
  >
    <CellLabel name="Activo" color={Colors.workout} soft={Colors.workoutSoft} icon={Flame} met={done}>
      <Pressable accessibilityRole="button" accessibilityLabel="Empezar entreno" hitSlop={PILL_SLOP} onPress={onTrain} style={[styles.pill, styles.pillWorkout]}>
        <Dumbbell color={Colors.workout} size={11} strokeWidth={2.4} />
        <Text maxFontSizeMultiplier={1.2} style={[styles.pillText, styles.pillWorkoutText]}>Entreno</Text>
      </Pressable>
    </CellLabel>
    <View style={styles.copy}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.25} style={[styles.stateTitle, done ? styles.stateTitleDone : null]}>
        {done ? 'Hecho' : 'Sin marcar'}
      </Text>
      <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={[styles.caption, done ? styles.captionMet : null]}>
        {done ? 'Registrado hoy' : 'Toca si te has movido'}
      </Text>
    </View>
    <Track percent={done ? 100 : 0} color={done ? Colors.success : Colors.workout} trackColor={done ? Colors.successSoft : Colors.workoutSoft} />
  </Pressable>
));

const MealCell = memo(({ calories, goal, proteinG, proteinGoal, onPress }: { calories: number; goal: number; proteinG: number; proteinGoal: number; onPress: () => void }) => {
  const left = Math.max(0, goal - calories);
  const met = calories > 0 && left === 0;
  const proteinMet = proteinGoal > 0 && proteinG >= proteinGoal;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Comida"
      onPress={onPress}
      style={({ pressed }) => [styles.cell, styles.cellEdge, styles.cellBottom, met ? styles.cellMet : null, pressed ? styles.cellPressed : null]}
    >
      <CellLabel name="Comida" color={Colors.food} soft={Colors.foodSoft} icon={Utensils} met={met}>
        {proteinGoal > 0 ? (
          <View style={[styles.pill, proteinMet ? styles.pillFoodMet : styles.pillFood]}>
            <Text maxFontSizeMultiplier={1.2} style={[styles.pillText, proteinMet ? styles.pillFoodMetText : styles.pillFoodText]}>
              {formatNumber(proteinG)}g P
            </Text>
          </View>
        ) : null}
      </CellLabel>
      <View style={styles.valueBlock}>
        <View style={styles.valueLine}>
          <AnimatedNumber value={calories} kind="kcal" style={styles.figure} />
          <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={styles.unit}>
            kcal
          </Text>
        </View>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={[styles.caption, met ? styles.captionMet : null]}>
          {calories === 0
            ? `Meta ${formatNumber(goal)} kcal`
            : proteinGoal > 0
              ? `${formatNumber(proteinG)}/${formatNumber(proteinGoal)} g proteína`
              : met
                ? 'Objetivo cubierto'
                : `Quedan ${formatNumber(left)} kcal`}
        </Text>
      </View>
      <Track percent={percent(calories, goal)} color={met ? Colors.success : Colors.food} trackColor={met ? Colors.successSoft : Colors.foodSoft} />
    </Pressable>
  );
});
