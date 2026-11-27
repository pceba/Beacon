export type Preferences = {
  displayName: string;
  waterMl: number;
  calories: number;
  sleepHours: number;
  // 0 significa sin objetivo de proteína activo.
  proteinG: number;
};

export const defaultPreferences: Preferences = {
  displayName: '',
  waterMl: 2000,
  calories: 2000,
  sleepHours: 7,
  proteinG: 0,
};

export const stepProteinGoal = (current: number, direction: 1 | -1): number => {
  if (direction > 0) {
    if (current <= 0) return 100;
    return Math.min(350, current + 10);
  }
  if (current <= 60) return 0;
  return current - 10;
};
