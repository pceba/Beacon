import { HabitLog } from '../types/database';
import { addDays, keyOf } from './dates';

export const habitStreak = (logs: HabitLog[], habitId: string, today = new Date()) => {
  const done = new Set(
    logs.filter((log) => log.habit_id === habitId && log.completed).map((log) => log.log_date.slice(0, 10)),
  );
  let cursor = done.has(keyOf(today)) ? today : addDays(today, -1);
  let count = 0;
  while (done.has(keyOf(cursor))) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
};
