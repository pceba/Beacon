export const HABIT_COLORS = ['#1C4ED8', '#0F7A45', '#C2410C', '#3A4D8F', '#C23127', '#3E4652'] as const;

export const HABIT_ICON_IDS = ['sun', 'droplets', 'book', 'dumbbell', 'moon', 'heart', 'leaf', 'pen'] as const;
export type HabitIconId = (typeof HABIT_ICON_IDS)[number];
