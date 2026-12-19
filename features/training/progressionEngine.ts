import { LoggedSet } from '../../utils/exerciseProgress';
import { formatFlexible } from '../../utils/format';
import { repsText, weightText } from './numbers';

// Motor 100 % local de sobrecarga progresiva (doble progresión: consolidar reps → subir carga).

export type ProgressionTarget = {
  mode: 'weight' | 'reps';
  weightKg: number | null;
  reps: number;
  weightInput: string;
  repsInput: string;
  label: string;
  reason: string;
};

const weightIncrement = (kg: number): number => {
  if (kg >= 60) return 2.5;
  if (kg >= 20) return 2;
  return 1;
};

export const suggestProgression = (previous: LoggedSet[] | null): ProgressionTarget | null => {
  if (!previous?.length) return null;

  const valid = previous.filter((set) => set.reps != null && set.reps > 0);
  if (valid.length === 0) return null;

  const weighted = valid.filter((set) => set.weightKg != null && set.weightKg > 0);

  if (weighted.length > 0) {
    const topWeight = Math.max(...weighted.map((set) => set.weightKg as number));
    const atTop = weighted.filter((set) => set.weightKg === topWeight);
    const repsList = atTop.map((set) => set.reps as number);
    const maxReps = Math.max(...repsList);
    const minReps = Math.min(...repsList);
    const consolidated = (atTop.length >= 2 && minReps >= 8 && minReps === maxReps) || minReps >= 10;

    if (consolidated) {
      const nextWeight = Math.round((topWeight + weightIncrement(topWeight)) * 4) / 4;
      const nextReps = Math.max(6, maxReps - 2);
      return {
        mode: 'weight',
        weightKg: nextWeight,
        reps: nextReps,
        weightInput: weightText(nextWeight),
        repsInput: repsText(nextReps),
        label: `Subir a ${formatFlexible(nextWeight, 2)} kg × ${nextReps}`,
        reason: 'Consolidaste las series anteriores',
      };
    }

    const nextReps = maxReps + 1;
    return {
      mode: 'reps',
      weightKg: topWeight,
      reps: nextReps,
      weightInput: weightText(topWeight),
      repsInput: repsText(nextReps),
      label: `Objetivo: ${formatFlexible(topWeight, 2)} kg × ${nextReps}`,
      reason: '+1 rep sobre tu última sesión',
    };
  }

  // Peso corporal (sin carga externa)
  const topReps = Math.max(...valid.map((set) => set.reps as number));
  const nextReps = topReps + 1;
  return {
    mode: 'reps',
    weightKg: null,
    reps: nextReps,
    weightInput: '',
    repsInput: repsText(nextReps),
    label: `Objetivo: × ${nextReps} reps`,
    reason: '+1 rep sobre tu última sesión',
  };
};
