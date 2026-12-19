import { HABIT_ICON_IDS } from '../constants/habits';
import { shouldShowOnboarding, STARTER_HABITS } from '../features/today/onboarding';
import { buildBackupSnapshot, EXPORT_TABLES, mergeRowsById, parseBackupSnapshot } from '../services/backupSnapshot';
import { stepProteinGoal } from '../services/preferencesModel';

describe('onboarding', () => {
  const blank = {
    onboardedFlag: null,
    displayName: '',
    habitCount: 0,
    waterMl: 0,
    sleep: 0,
    calories: 0,
    moved: false,
  };

  it('shows onboarding only for genuinely brand-new users', () => {
    expect(shouldShowOnboarding(blank)).toBe(true);
    expect(shouldShowOnboarding({ ...blank, onboardedFlag: '1' })).toBe(false);
    expect(shouldShowOnboarding({ ...blank, displayName: 'Pablo' })).toBe(false);
    expect(shouldShowOnboarding({ ...blank, habitCount: 1 })).toBe(false);
    expect(shouldShowOnboarding({ ...blank, waterMl: 250 })).toBe(false);
    expect(shouldShowOnboarding({ ...blank, moved: true })).toBe(false);
  });

  it('uses valid habit icon ids for all starter habits', () => {
    const validIds = new Set<string>(HABIT_ICON_IDS);
    STARTER_HABITS.forEach((habit) => {
      expect(validIds.has(habit.icon)).toBe(true);
    });
  });
});

describe('backupSnapshot', () => {
  it('merges remote and local rows by id without duplicates while preserving primary precedence', () => {
    const merged = mergeRowsById(
      [
        { id: '1', name: 'Remote A' },
        { id: '2', name: 'Remote B' },
      ],
      [
        { id: '2', name: 'Stale Local B' },
        { id: '3', name: 'Unsynced Local C' },
      ],
    );

    expect(merged).toEqual([
      { id: '1', name: 'Remote A' },
      { id: '2', name: 'Remote B' },
      { id: '3', name: 'Unsynced Local C' },
    ]);
  });

  it('builds a structured backup snapshot with accurate summary totals', () => {
    const snapshot = buildBackupSnapshot({
      appVersion: '1.2.0',
      exportedAt: '2026-11-26T14:00:00.000Z',
      preferences: { displayName: 'Pablo', waterMl: 2500, calories: 2200, sleepHours: 8, proteinG: 140 },
      reminders: {
        water: { enabled: true, time: '17:00' },
        habits: { enabled: false, time: '21:30' },
        tasks: { enabled: false, time: '09:00' },
        weekly: { enabled: true, time: '19:00' },
      },
      tables: {
        habits: [{ id: 'h1' }, { id: 'h2' }],
        notes: [{ id: 'n1' }],
        tasks: [],
      },
    });

    expect(snapshot.app).toBe('beacon');
    expect(snapshot.schemaVersion).toBe(1);
    expect(snapshot.summary).toEqual({
      totalRecords: 3,
      tables: { habits: 2, notes: 1, tasks: 0 },
    });
  });

  it('includes workout child tables in parent-before-child restore order', () => {
    const idx = (name: string) => EXPORT_TABLES.indexOf(name as (typeof EXPORT_TABLES)[number]);
    expect(idx('workouts')).toBeGreaterThanOrEqual(0);
    expect(idx('workout_exercises')).toBeGreaterThan(idx('workouts'));
    expect(idx('workout_sets')).toBeGreaterThan(idx('workout_exercises'));
    expect(idx('workout_templates')).toBeGreaterThanOrEqual(0);
    expect(idx('workout_template_exercises')).toBeGreaterThan(idx('workout_templates'));
  });

  it('validates and parses backup JSON snapshots cleanly', () => {
    const valid = JSON.stringify({
      app: 'beacon',
      schemaVersion: 1,
      appVersion: '1.2.0',
      exportedAt: '2026-12-19T10:00:00.000Z',
      preferences: { displayName: 'Pablo', waterMl: 2500, calories: 2200, sleepHours: 8, proteinG: 140 },
      reminders: {
        water: { enabled: true, time: '17:00' },
        habits: { enabled: false, time: '21:30' },
        tasks: { enabled: false, time: '09:00' },
        weekly: { enabled: true, time: '19:00' },
      },
      tables: {
        workouts: [{ id: 'w1', name: 'Empuje A' }],
        workout_exercises: [{ id: 'e1', workout_id: 'w1', exercise_name: 'Press banca' }],
        workout_sets: [{ id: 's1', exercise_id: 'e1', set_number: 1, reps: 8, weight_kg: 80 }],
        unknown_table: [{ id: 'x' }],
      },
    });

    const parsed = parseBackupSnapshot(valid);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.tableCount).toBe(3);
      expect(parsed.snapshot.summary.totalRecords).toBe(3);
      expect(parsed.snapshot.tables.unknown_table).toBeUndefined();
    }

    expect(parseBackupSnapshot('').ok).toBe(false);
    expect(parseBackupSnapshot('{broken').ok).toBe(false);
    expect(parseBackupSnapshot(JSON.stringify({ app: 'other', schemaVersion: 1, tables: {} })).ok).toBe(false);
    expect(parseBackupSnapshot(JSON.stringify({ app: 'beacon', schemaVersion: 2, tables: {} })).ok).toBe(false);
    expect(parseBackupSnapshot(JSON.stringify({ app: 'beacon', schemaVersion: 1, tables: {} })).ok).toBe(false);
  });

  it('steps optional protein goal cleanly between off (0) and 60–350 g', () => {
    expect(stepProteinGoal(0, 1)).toBe(100);
    expect(stepProteinGoal(100, 1)).toBe(110);
    expect(stepProteinGoal(350, 1)).toBe(350);
    expect(stepProteinGoal(70, -1)).toBe(60);
    expect(stepProteinGoal(60, -1)).toBe(0);
    expect(stepProteinGoal(0, -1)).toBe(0);
  });
});
