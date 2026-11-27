import { HABIT_COLORS, HabitIconId } from '../../constants/habits';

export const ONBOARDED_KEY = 'lifepp_onboarded';

export type StarterHabit = {
  id: string;
  name: string;
  icon: HabitIconId;
  color: string;
};

export const STARTER_HABITS: readonly StarterHabit[] = [
  { id: 'read', name: 'Leer 15 min', icon: 'book', color: HABIT_COLORS[0] },
  { id: 'walk', name: 'Caminar', icon: 'sun', color: HABIT_COLORS[2] },
  { id: 'stretch', name: 'Estirar', icon: 'heart', color: HABIT_COLORS[1] },
  { id: 'meditate', name: 'Meditar', icon: 'leaf', color: HABIT_COLORS[3] },
  { id: 'screens', name: 'Sin pantallas antes de dormir', icon: 'moon', color: HABIT_COLORS[5] },
  { id: 'journal', name: 'Escribir 3 líneas', icon: 'pen', color: HABIT_COLORS[4] },
];

export type OnboardingCheck = {
  onboardedFlag: string | null;
  displayName: string;
  habitCount: number;
  waterMl: number;
  sleep: number;
  calories: number;
  moved: boolean;
};

// Solo se muestra a personas realmente nuevas: si ya existe cualquier dato o nombre, se marca como vista en silencio.
export const shouldShowOnboarding = (check: OnboardingCheck): boolean => {
  if (check.onboardedFlag === '1') return false;
  if (check.displayName.trim().length > 0) return false;
  if (check.habitCount > 0) return false;
  if (check.waterMl > 0 || check.sleep > 0 || check.calories > 0 || check.moved) return false;
  return true;
};
