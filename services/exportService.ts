import { Platform, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { readLocalDb } from '../lib/localStore';
import { supabase } from '../lib/supabase';
import { keyOf } from '../utils/dates';
import { getCurrentUserId } from './authService';
import { BackupRow, BackupSnapshot, buildBackupSnapshot, EXPORT_TABLES, mergeRowsById } from './backupSnapshot';
import { getPreferences } from './preferencesService';
import { getReminders } from './reminders';

export { buildBackupSnapshot, EXPORT_TABLES, mergeRowsById };
export type { BackupRow, BackupSnapshot };

export const collectBackup = async (appVersion: string): Promise<BackupSnapshot> => {
  const [userId, preferences, reminders, localDb] = await Promise.all([
    getCurrentUserId(),
    getPreferences(),
    getReminders(),
    readLocalDb(),
  ]);

  const tables: Record<string, BackupRow[]> = {};
  await Promise.all(
    EXPORT_TABLES.map(async (table) => {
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
