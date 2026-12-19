export const HABIT_COLORS = ['#0E121A', '#334155', '#136D42', '#9A3412', '#1D4ED8', '#57534E'] as const;

export const HABIT_ICON_IDS = ['sun', 'droplets', 'book', 'dumbbell', 'moon', 'heart', 'leaf', 'pen'] as const;
export type HabitIconId = (typeof HABIT_ICON_IDS)[number];
