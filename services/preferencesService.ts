import { invalidateTables } from '../lib/query';
import { getStored, setStored } from '../lib/storage';
import { defaultPreferences, Preferences, stepProteinGoal } from './preferencesModel';

export { defaultPreferences, stepProteinGoal };
export type { Preferences };

const KEY = 'lifepp_preferences';

export const getPreferences = async (): Promise<Preferences> => {
  const raw = await getStored(KEY);
  if (!raw) return defaultPreferences;
  try {
    return { ...defaultPreferences, ...JSON.parse(raw) };
  } catch {
    return defaultPreferences;
  }
};

export const savePreferences = async (preferences: Preferences): Promise<void> => {
  await setStored(KEY, JSON.stringify(preferences));
  void invalidateTables('preferences');
};
