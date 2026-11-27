export type ReminderKey = 'water' | 'habits' | 'tasks' | 'weekly';
export type DailyReminderKey = 'water' | 'habits' | 'tasks';

export type ReminderProgress = {
  waterDone: boolean;
  habitsDone: boolean;
  tasksDone: boolean;
};

export type PlannedNotification =
  | { kind: 'daily'; id: string; hour: number; minute: number }
  | { kind: 'weekly'; id: string; weekday: 1; hour: number; minute: number }
  | { kind: 'date'; id: string; date: Date };

export type ReminderSlotPlan = {
  cancelIds: string[];
  schedule: PlannedNotification[];
  skippedToday: boolean;
};

export const SKIP_WINDOW_DAYS = 7;

export const parseReminderTime = (value: string) => {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute, label: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}` };
};

export const slotCancelIds = (baseId: string, key: ReminderKey): string[] => {
  if (key === 'weekly') return [baseId];
  return [baseId, ...Array.from({ length: SKIP_WINDOW_DAYS }, (_, index) => `${baseId}-d${index + 1}`)];
};

const isSlotDone = (key: DailyReminderKey, progress: ReminderProgress): boolean => {
  if (key === 'water') return progress.waterDone;
  if (key === 'habits') return progress.habitsDone;
  return progress.tasksDone;
};

// Planifica un recordatorio inteligente: si el objetivo de hoy ya está cumplido antes de la hora
// programada, omite hoy y programa los próximos 7 días para no perder avisos aunque no se abra la app.
export const planReminderSlot = ({
  key,
  baseId,
  enabled,
  time,
  progress,
  now = new Date(),
}: {
  key: ReminderKey;
  baseId: string;
  enabled: boolean;
  time: string;
  progress?: ReminderProgress | null;
  now?: Date;
}): ReminderSlotPlan => {
  const cancelIds = slotCancelIds(baseId, key);
  if (!enabled) return { cancelIds, schedule: [], skippedToday: false };

  const parsed = parseReminderTime(time);
  if (!parsed) return { cancelIds, schedule: [], skippedToday: false };

  if (key === 'weekly') {
    return {
      cancelIds,
      schedule: [{ kind: 'weekly', id: baseId, weekday: 1, hour: parsed.hour, minute: parsed.minute }],
      skippedToday: false,
    };
  }

  const todayFire = new Date(now.getFullYear(), now.getMonth(), now.getDate(), parsed.hour, parsed.minute, 0, 0);
  const doneToday = progress ? isSlotDone(key, progress) : false;

  if (doneToday && now.getTime() < todayFire.getTime()) {
    const schedule: PlannedNotification[] = Array.from({ length: SKIP_WINDOW_DAYS }, (_, index) => ({
      kind: 'date',
      id: `${baseId}-d${index + 1}`,
      date: new Date(now.getFullYear(), now.getMonth(), now.getDate() + index + 1, parsed.hour, parsed.minute, 0, 0),
    }));
    return { cancelIds, schedule, skippedToday: true };
  }

  return {
    cancelIds,
    schedule: [{ kind: 'daily', id: baseId, hour: parsed.hour, minute: parsed.minute }],
    skippedToday: false,
  };
};
