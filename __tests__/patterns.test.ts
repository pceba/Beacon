import { buildPatterns, PatternsInput } from '../features/insights/buildPatterns';
import { Day } from '../features/insights/insightsMath';

const makeDays = (count: number): Day[] =>
  Array.from({ length: count }, (_, index) => {
    const day = String(index + 1).padStart(2, '0');
    return { date: new Date(2026, 4, index + 1), key: `2026-05-${day}` };
  });

const emptyInput = (count = 7): PatternsInput => ({
  days: makeDays(count),
  sleepMap: new Map(),
  sleepGoalHours: 7.5,
  waterMap: new Map(),
  waterGoalMl: 2000,
  moodMap: new Map(),
  workoutDays: new Set(),
  habitRows: [],
});

describe('buildPatterns', () => {
  it('returns no patterns when data is empty or sparse', () => {
    expect(buildPatterns(emptyInput())).toEqual([]);
  });

  it('detects sleep-habits correlation when good nights lift habit completion by at least 10%', () => {
    const input = emptyInput(6);
    input.days.forEach((day, index) => {
      input.sleepMap.set(day.key, index < 3 ? 8 : 6);
    });
    input.habitRows = [
      {
        name: 'Leer',
        rate: 50,
        cells: [
          { on: true },
          { on: true },
          { on: true },
          { on: false },
          { on: false },
          { on: false },
        ],
      },
      {
        name: 'Caminar',
        rate: 67,
        cells: [
          { on: true },
          { on: true },
          { on: true },
          { on: true },
          { on: false },
          { on: false },
        ],
      },
    ];

    const patterns = buildPatterns(input);
    const sleepPattern = patterns.find((p) => p.kind === 'sleepHabits');
    expect(sleepPattern).toBeDefined();
    expect(sleepPattern?.badge).toBe('+83 %');
  });

  it('does not report sleep-habits when sample size or difference is too small', () => {
    const input = emptyInput(4);
    input.days.forEach((day, index) => {
      input.sleepMap.set(day.key, index < 3 ? 8 : 6); // only 1 short night
    });
    input.habitRows = [
      { name: 'Leer', rate: 75, cells: [{ on: true }, { on: true }, { on: true }, { on: false }] },
    ];
    expect(buildPatterns(input).find((p) => p.kind === 'sleepHabits')).toBeUndefined();
  });

  it('detects workout-mood correlation when training days raise mood by at least 0.3', () => {
    const input = emptyInput(6);
    input.workoutDays = new Set([input.days[0].key, input.days[2].key, input.days[4].key]);
    input.moodMap.set(input.days[0].key, 5);
    input.moodMap.set(input.days[2].key, 4);
    input.moodMap.set(input.days[4].key, 5);
    input.moodMap.set(input.days[1].key, 3);
    input.moodMap.set(input.days[3].key, 3);
    input.moodMap.set(input.days[5].key, 3);

    const patterns = buildPatterns(input);
    const workoutPattern = patterns.find((p) => p.kind === 'workoutMood');
    expect(workoutPattern).toBeDefined();
    expect(workoutPattern?.title).toBe('Entrenar mejora tu ánimo');
  });

  it('detects hydration consistency when at least 4 days logged and 60% meet goal', () => {
    const input = emptyInput(7);
    input.waterMap.set(input.days[0].key, 2200);
    input.waterMap.set(input.days[1].key, 2000);
    input.waterMap.set(input.days[2].key, 2500);
    input.waterMap.set(input.days[3].key, 1500);
    input.waterMap.set(input.days[4].key, 2100);

    const patterns = buildPatterns(input);
    const waterPattern = patterns.find((p) => p.kind === 'water');
    expect(waterPattern).toBeDefined();
    expect(waterPattern?.badge).toBe('4/5');
  });

  it('detects topHabit when at least 2 habits exist and caps total output at 3 patterns', () => {
    const base = emptyInput(6);
    base.habitRows = [
      { name: 'Meditar', rate: 86, cells: Array.from({ length: 6 }, () => ({ on: true })) },
      { name: 'Estirar', rate: 50, cells: Array.from({ length: 6 }, () => ({ on: false })) },
    ];

    const onlyTop = buildPatterns(base);
    expect(onlyTop.map((p) => p.kind)).toEqual(['topHabit']);
    expect(onlyTop[0].badge).toBe('86 %');

    // Now trigger all 3 higher-priority patterns as well; result should cap at 3
    base.days.forEach((day, index) => {
      base.sleepMap.set(day.key, index < 3 ? 8 : 5.5);
      base.waterMap.set(day.key, 2200);
      base.moodMap.set(day.key, index < 3 ? 5 : 3);
    });
    base.workoutDays = new Set([base.days[0].key, base.days[1].key, base.days[2].key]);
    base.habitRows[0].cells = [
      { on: true },
      { on: true },
      { on: true },
      { on: false },
      { on: false },
      { on: false },
    ];
    base.habitRows[1].cells = [
      { on: true },
      { on: true },
      { on: true },
      { on: false },
      { on: false },
      { on: false },
    ];

    const all = buildPatterns(base);
    expect(all).toHaveLength(3);
    expect(all.map((p) => p.kind)).toEqual(['sleepHabits', 'workoutMood', 'water']);
  });
});
