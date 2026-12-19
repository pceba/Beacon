import { suggestProgression } from '../features/training/progressionEngine';
import { LoggedSet } from '../utils/exerciseProgress';

const set = (weightKg: number | null, reps: number | null, completed = true): LoggedSet => ({
  order: 1,
  weightKg,
  reps,
  completed,
});

describe('progressionEngine', () => {
  it('returns null when there is no valid previous session', () => {
    expect(suggestProgression(null)).toBeNull();
    expect(suggestProgression([])).toBeNull();
    expect(suggestProgression([set(80, 0)])).toBeNull();
  });

  it('suggests +1 rep when reps are not yet consolidated across sets', () => {
    const target = suggestProgression([set(80, 8), set(80, 7), set(80, 6)]);
    expect(target?.mode).toBe('reps');
    expect(target?.weightKg).toBe(80);
    expect(target?.reps).toBe(9);
    expect(target?.label).toBe('Objetivo: 80 kg × 9');
  });

  it('suggests increasing weight with smart increments once sets are consolidated', () => {
    const heavy = suggestProgression([set(80, 8), set(80, 8), set(80, 8)]);
    expect(heavy?.mode).toBe('weight');
    expect(heavy?.weightKg).toBe(82.5);
    expect(heavy?.reps).toBe(6);

    const mid = suggestProgression([set(30, 10), set(30, 10)]);
    expect(mid?.mode).toBe('weight');
    expect(mid?.weightKg).toBe(32);
    expect(mid?.reps).toBe(8);

    const light = suggestProgression([set(12, 12)]);
    expect(light?.mode).toBe('weight');
    expect(light?.weightKg).toBe(13);
    expect(light?.reps).toBe(10);
  });

  it('suggests +1 rep for bodyweight exercises', () => {
    const bw = suggestProgression([set(null, 10), set(null, 9)]);
    expect(bw?.mode).toBe('reps');
    expect(bw?.weightKg).toBeNull();
    expect(bw?.reps).toBe(11);
    expect(bw?.label).toBe('Objetivo: × 11 reps');
  });
});
