import { Colors } from '../../constants/colors';
import { formatFlexible, formatNumber, formatWater } from '../../utils/format';
import { Day, mean } from './insightsMath';

export type PatternKind = 'sleepHabits' | 'workoutMood' | 'water' | 'topHabit';

export type PatternInsight = {
  id: PatternKind;
  kind: PatternKind;
  title: string;
  body: string;
  badge: string;
  color: string;
  soft: string;
};

export type PatternsInput = {
  days: Day[];
  sleepMap: Map<string, number>;
  sleepGoalHours: number;
  waterMap: Map<string, number>;
  waterGoalMl: number;
  moodMap: Map<string, number>;
  workoutDays: Set<string>;
  habitRows: Array<{ name: string; rate: number; cells: Array<{ on: boolean }> }>;
};

// Patrones reales calculados en el dispositivo (sin IA externa). Solo se muestran si hay señal suficiente.
export const buildPatterns = ({
  days,
  sleepMap,
  sleepGoalHours,
  waterMap,
  waterGoalMl,
  moodMap,
  workoutDays,
  habitRows,
}: PatternsInput): PatternInsight[] => {
  const results: PatternInsight[] = [];

  // 1. Correlación Sueño × Hábitos
  if (habitRows.length > 0) {
    const wellRates: number[] = [];
    const lowRates: number[] = [];
    days.forEach((day, index) => {
      const hours = sleepMap.get(day.key);
      if (hours == null || hours <= 0) return;
      const done = habitRows.filter((row) => row.cells[index]?.on).length;
      const rate = (done / habitRows.length) * 100;
      if (hours >= sleepGoalHours) wellRates.push(rate);
      else lowRates.push(rate);
    });
    if (wellRates.length >= 2 && lowRates.length >= 2) {
      const wellAvg = Math.round(mean(wellRates));
      const lowAvg = Math.round(mean(lowRates));
      const diff = wellAvg - lowAvg;
      if (diff >= 10) {
        results.push({
          id: 'sleepHabits',
          kind: 'sleepHabits',
          title: 'Dormir bien impulsa tus hábitos',
          body: `Con ≥ ${formatFlexible(sleepGoalHours, 1)} h cumples un ${formatNumber(wellAvg)} %, frente al ${formatNumber(lowAvg)} % cuando duermes menos.`,
          badge: `+${formatNumber(diff)} %`,
          color: Colors.sleep,
          soft: Colors.sleepSoft,
        });
      }
    }
  }

  // 2. Correlación Entreno × Ánimo
  const trainMoods: number[] = [];
  const restMoods: number[] = [];
  days.forEach((day) => {
    const mood = moodMap.get(day.key);
    if (mood == null) return;
    if (workoutDays.has(day.key)) trainMoods.push(mood);
    else restMoods.push(mood);
  });
  if (trainMoods.length >= 2 && restMoods.length >= 2) {
    const trainAvg = mean(trainMoods);
    const restAvg = mean(restMoods);
    const diff = trainAvg - restAvg;
    if (diff >= 0.3) {
      results.push({
        id: 'workoutMood',
        kind: 'workoutMood',
        title: 'Entrenar mejora tu ánimo',
        body: `Tu ánimo medio sube a ${formatFlexible(trainAvg, 1)} los días de entreno frente a ${formatFlexible(restAvg, 1)} en descanso.`,
        badge: `+${formatFlexible(diff, 1)}`,
        color: Colors.workout,
        soft: Colors.workoutSoft,
      });
    }
  }

  // 3. Consistencia de hidratación
  const waterDays = days.filter((day) => (waterMap.get(day.key) ?? 0) > 0);
  if (waterDays.length >= 4 && waterGoalMl > 0) {
    const hits = waterDays.filter((day) => (waterMap.get(day.key) ?? 0) >= waterGoalMl).length;
    const hitRatio = hits / waterDays.length;
    if (hitRatio >= 0.6) {
      results.push({
        id: 'water',
        kind: 'water',
        title: 'Buen ritmo de hidratación',
        body: `Has alcanzado tu meta de ${formatWater(waterGoalMl)} en ${formatNumber(hits)} de ${formatNumber(waterDays.length)} días registrados.`,
        badge: `${formatNumber(hits)}/${formatNumber(waterDays.length)}`,
        color: Colors.water,
        soft: Colors.waterSoft,
      });
    }
  }

  // 4. Hábito ancla (si aún hay hueco en los 3 patrones)
  if (results.length < 3 && habitRows.length >= 2) {
    const best = [...habitRows].sort((a, b) => b.rate - a.rate)[0];
    if (best && best.rate >= 70) {
      results.push({
        id: 'topHabit',
        kind: 'topHabit',
        title: 'Tu hábito más constante',
        body: `«${best.name}» lidera el periodo con un ${formatNumber(best.rate)} % de cumplimiento.`,
        badge: `${formatNumber(best.rate)} %`,
        color: Colors.food,
        soft: Colors.foodSoft,
      });
    }
  }

  return results.slice(0, 3);
};
