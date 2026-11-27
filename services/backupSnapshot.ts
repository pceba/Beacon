import type { Preferences } from './preferencesService';
import type { ReminderSettings } from './reminders';

export type BackupRow = Record<string, unknown>;

export const EXPORT_TABLES = [
  'habits',
  'habit_logs',
  'water_logs',
  'sleep_logs',
  'nutrition_logs',
  'meal_templates',
  'body_metrics',
  'mood_logs',
  'journal_entries',
  'notes',
  'tasks',
  'events',
  'workouts',
  'workout_templates',
] as const;

export type BackupSnapshot = {
  app: 'beacon';
  schemaVersion: 1;
  appVersion: string;
  exportedAt: string;
  summary: {
    totalRecords: number;
    tables: Record<string, number>;
  };
  preferences: Preferences;
  reminders: ReminderSettings;
  tables: Record<string, BackupRow[]>;
};

export const mergeRowsById = (primary: BackupRow[], secondary: BackupRow[]): BackupRow[] => {
  const seen = new Set<string>();
  const merged: BackupRow[] = [];
  for (const row of [...primary, ...secondary]) {
    const id = row.id != null ? String(row.id) : null;
    if (id && seen.has(id)) continue;
    if (id) seen.add(id);
    merged.push(row);
  }
  return merged;
};

export const buildBackupSnapshot = ({
  appVersion,
  exportedAt = new Date().toISOString(),
  preferences,
  reminders,
  tables,
}: {
  appVersion: string;
  exportedAt?: string;
  preferences: Preferences;
  reminders: ReminderSettings;
  tables: Record<string, BackupRow[]>;
}): BackupSnapshot => {
  const counts: Record<string, number> = {};
  let totalRecords = 0;
  for (const [name, rows] of Object.entries(tables)) {
    counts[name] = rows.length;
    totalRecords += rows.length;
  }
  return {
    app: 'beacon',
    schemaVersion: 1,
    appVersion,
    exportedAt,
    summary: { totalRecords, tables: counts },
    preferences,
    reminders,
    tables,
  };
};
