import { Platform, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { blankQuery, readLocalDb, runLocalQuery } from '../lib/localStore';
import { invalidateAll } from '../lib/query';
import { supabase } from '../lib/supabase';
import { keyOf } from '../utils/dates';
import { getCurrentUserId } from './authService';
import {
  BackupRow,
  BackupSnapshot,
  buildBackupSnapshot,
  CHILD_TABLE_PARENT,
  EXPORT_TABLES,
  ExportTable,
  mergeRowsById,
  parseBackupSnapshot,
} from './backupSnapshot';
import { getPreferences, savePreferences } from './preferencesService';
import { applyReminders, getReminders } from './reminders';

export { buildBackupSnapshot, EXPORT_TABLES, mergeRowsById, parseBackupSnapshot };
export type { BackupRow, BackupSnapshot };

const CHUNK_SIZE = 100;

const chunkArray = <T,>(items: T[], size = CHUNK_SIZE): T[][] => {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
};

const fetchChildRows = async (
  table: ExportTable,
  foreignKey: string,
  parentRows: BackupRow[],
  localRows: BackupRow[],
): Promise<BackupRow[]> => {
  const parentIds = parentRows
    .map((row) => (row.id != null ? String(row.id) : null))
    .filter((id): id is string => Boolean(id));
  if (parentIds.length === 0) return [...localRows];

  const remoteRows: BackupRow[] = [];
  for (const ids of chunkArray(parentIds)) {
    try {
      const { data, error } = await supabase.from(table).select('*').in(foreignKey, ids);
      if (!error && Array.isArray(data)) {
        remoteRows.push(...(data as BackupRow[]));
      }
    } catch {
      return [...localRows];
    }
  }
  return mergeRowsById(remoteRows, localRows);
};

export const collectBackup = async (appVersion: string): Promise<BackupSnapshot> => {
  const [userId, preferences, reminders, localDb] = await Promise.all([
    getCurrentUserId(),
    getPreferences(),
    getReminders(),
    readLocalDb(),
  ]);

  const tables: Record<string, BackupRow[]> = {};
  const userOwnedTables = EXPORT_TABLES.filter((table) => !(table in CHILD_TABLE_PARENT));
  await Promise.all(
    userOwnedTables.map(async (table) => {
      const localRows = localDb[table] ?? [];
      try {
        const { data, error } = await supabase.from(table).select('*').eq('user_id', userId);
        const remoteRows = !error && Array.isArray(data) ? (data as BackupRow[]) : [];
        tables[table] = mergeRowsById(remoteRows, localRows);
      } catch {
        tables[table] = [...localRows];
      }
    }),
  );

  // Tablas hijas sin user_id: en orden para que workout_sets pueda consultar los ids de workout_exercises.
  for (const table of EXPORT_TABLES) {
    const relation = CHILD_TABLE_PARENT[table];
    if (!relation) continue;
    const localRows = localDb[table] ?? [];
    const parentRows = tables[relation.parentTable] ?? [];
    tables[table] = await fetchChildRows(table, relation.foreignKey, parentRows, localRows);
  }

  return buildBackupSnapshot({ appVersion, preferences, reminders, tables });
};

const downloadWebJson = (filename: string, json: string): boolean => {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') return false;
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
};

export const exportBackup = async (
  appVersion: string,
): Promise<{ totalRecords: number; filename: string; method: 'download' | 'share' | 'clipboard' }> => {
  const snapshot = await collectBackup(appVersion);
  const json = JSON.stringify(snapshot, null, 2);
  const filename = `beacon-backup-${keyOf(new Date())}.json`;

  if (Platform.OS === 'web') {
    if (downloadWebJson(filename, json)) {
      return { totalRecords: snapshot.summary.totalRecords, filename, method: 'download' };
    }
    await Clipboard.setStringAsync(json);
    return { totalRecords: snapshot.summary.totalRecords, filename, method: 'clipboard' };
  }

  await Share.share({
    title: 'Copia de seguridad de Beacon',
    message: json,
  });
  return { totalRecords: snapshot.summary.totalRecords, filename, method: 'share' };
};

export const copyBackupToClipboard = async (appVersion: string): Promise<{ totalRecords: number }> => {
  const snapshot = await collectBackup(appVersion);
  await Clipboard.setStringAsync(JSON.stringify(snapshot, null, 2));
  return { totalRecords: snapshot.summary.totalRecords };
};

export type RestoreBackupResult = {
  restoredRecords: number;
  failedTables: string[];
  mode: 'cloud' | 'local' | 'mixed';
};

export const restoreBackupSnapshot = async (snapshot: BackupSnapshot): Promise<RestoreBackupResult> => {
  const userId = await getCurrentUserId();
  let restoredRecords = 0;
  let cloudWrites = 0;
  let localWrites = 0;
  const failedTables: string[] = [];

  for (const table of EXPORT_TABLES) {
    const rawRows = snapshot.tables[table];
    if (!rawRows || rawRows.length === 0) continue;

    const isChild = table in CHILD_TABLE_PARENT;
    const rows = isChild ? rawRows : rawRows.map((row) => ({ ...row, user_id: userId }));

    let tableFailed = false;
    for (const chunk of chunkArray(rows)) {
      try {
        const { error } = await supabase.from(table).upsert(chunk, { onConflict: 'id' });
        if (error) throw error;
        cloudWrites += chunk.length;
        restoredRecords += chunk.length;
      } catch {
        try {
          const result = await runLocalQuery(table, {
            ...blankQuery(),
            op: 'upsert',
            payload: chunk,
            onConflict: 'id',
          });
          if (result.error) throw result.error;
          localWrites += chunk.length;
          restoredRecords += chunk.length;
        } catch {
          tableFailed = true;
        }
      }
    }
    if (tableFailed) failedTables.push(table);
  }

  if (snapshot.preferences && typeof snapshot.preferences === 'object') {
    await savePreferences(snapshot.preferences).catch(() => undefined);
  }
  if (snapshot.reminders && typeof snapshot.reminders === 'object' && Platform.OS !== 'web') {
    await applyReminders(snapshot.reminders).catch(() => undefined);
  }

  await invalidateAll();

  const mode = cloudWrites > 0 && localWrites > 0 ? 'mixed' : localWrites > 0 ? 'local' : 'cloud';
  return { restoredRecords, failedTables, mode };
};

export const pickWebJsonFile = (): Promise<string | null> =>
  new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.style.display = 'none';
    const cleanup = () => {
      if (input.parentNode) input.parentNode.removeChild(input);
    };
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        cleanup();
        resolve(null);
        return;
      }
      file
        .text()
        .then((text) => {
          cleanup();
          resolve(text);
        })
        .catch(() => {
          cleanup();
          resolve(null);
        });
    };
    input.oncancel = () => {
      cleanup();
      resolve(null);
    };
    document.body.appendChild(input);
    input.click();
  });
