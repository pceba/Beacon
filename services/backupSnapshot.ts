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
  'workout_exercises',
  'workout_sets',
  'workout_templates',
  'workout_template_exercises',
  'projects',
  'project_items',
] as const;

export type ExportTable = (typeof EXPORT_TABLES)[number];

export const CHILD_TABLE_PARENT: Partial<Record<ExportTable, { parentTable: ExportTable; foreignKey: string }>> = {
  workout_exercises: { parentTable: 'workouts', foreignKey: 'workout_id' },
  workout_sets: { parentTable: 'workout_exercises', foreignKey: 'exercise_id' },
  workout_template_exercises: { parentTable: 'workout_templates', foreignKey: 'template_id' },
};

const KNOWN_TABLES = new Set<string>(EXPORT_TABLES);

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

export type ParsedBackupResult =
  | { ok: true; snapshot: BackupSnapshot; tableCount: number }
  | { ok: false; error: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const parseBackupSnapshot = (raw: string): ParsedBackupResult => {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'El JSON está vacío.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'El texto no es un JSON válido.' };
  }
  if (!isRecord(parsed)) {
    return { ok: false, error: 'El archivo no tiene el formato de una copia de Beacon.' };
  }
  if (parsed.app !== 'beacon' || parsed.schemaVersion !== 1) {
    return { ok: false, error: 'Esta copia no es compatible con Beacon (versión de esquema no reconocida).' };
  }
  if (!isRecord(parsed.tables)) {
    return { ok: false, error: 'La copia no contiene datos de tablas válidos.' };
  }

  const tables: Record<string, BackupRow[]> = {};
  const counts: Record<string, number> = {};
  let totalRecords = 0;
  let tableCount = 0;

  for (const table of EXPORT_TABLES) {
    if (!(table in parsed.tables)) continue;
    const rawRows = parsed.tables[table];
    if (!Array.isArray(rawRows)) continue;
    const rows = rawRows.filter((row): row is BackupRow => isRecord(row));
    tables[table] = rows;
    counts[table] = rows.length;
    totalRecords += rows.length;
    if (rows.length > 0) tableCount += 1;
  }

  // Ignora cualquier tabla desconocida pero avisa si no quedó ninguna tabla válida.
  if (Object.keys(tables).length === 0) {
    const hasUnknown = Object.keys(parsed.tables).some((name) => !KNOWN_TABLES.has(name));
    return {
      ok: false,
      error: hasUnknown
        ? 'La copia no contiene tablas compatibles con esta versión.'
        : 'La copia no contiene registros para restaurar.',
    };
  }

  const snapshot: BackupSnapshot = {
    app: 'beacon',
    schemaVersion: 1,
    appVersion: typeof parsed.appVersion === 'string' ? parsed.appVersion : 'desconocida',
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    summary: { totalRecords, tables: counts },
    preferences: parsed.preferences as Preferences,
    reminders: parsed.reminders as ReminderSettings,
    tables,
  };

  return { ok: true, snapshot, tableCount };
};
