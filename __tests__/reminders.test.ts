import { parseReminderTime, planReminderSlot, SKIP_WINDOW_DAYS } from '../services/reminderPlanner';

describe('reminderPlanner', () => {
  it('parses valid HH:mm times and rejects invalid ones', () => {
    expect(parseReminderTime('9:05')).toEqual({ hour: 9, minute: 5, label: '09:05' });
    expect(parseReminderTime('21:30')).toEqual({ hour: 21, minute: 30, label: '21:30' });
    expect(parseReminderTime('24:00')).toBeNull();
    expect(parseReminderTime('12:60')).toBeNull();
    expect(parseReminderTime('noon')).toBeNull();
  });

  it('cancels base and skip-window ids and schedules nothing when disabled', () => {
    const plan = planReminderSlot({
      key: 'water',
      baseId: 'lifepp-water',
      enabled: false,
      time: '17:00',
      progress: { waterDone: false, habitsDone: false, tasksDone: false },
    });

    expect(plan.schedule).toEqual([]);
    expect(plan.skippedToday).toBe(false);
    expect(plan.cancelIds).toHaveLength(1 + SKIP_WINDOW_DAYS);
    expect(plan.cancelIds[0]).toBe('lifepp-water');
  });

  it('suppresses today and schedules the next 7 days when goal is already met before fire time', () => {
    const now = new Date(2026, 10, 26, 14, 0, 0, 0); // 14:00
    const plan = planReminderSlot({
      key: 'water',
      baseId: 'lifepp-water',
      enabled: true,
      time: '17:00',
      progress: { waterDone: true, habitsDone: false, tasksDone: false },
      now,
    });

    expect(plan.skippedToday).toBe(true);
    expect(plan.schedule).toHaveLength(SKIP_WINDOW_DAYS);
    expect(plan.schedule[0]).toEqual({
      kind: 'date',
      id: 'lifepp-water-d1',
      date: new Date(2026, 10, 27, 17, 0, 0, 0),
    });
    expect(plan.schedule[SKIP_WINDOW_DAYS - 1]).toEqual({
      kind: 'date',
      id: `lifepp-water-d${SKIP_WINDOW_DAYS}`,
      date: new Date(2026, 11, 3, 17, 0, 0, 0),
    });
  });

  it('keeps repeating DAILY trigger when goal is not yet met or fire time already passed', () => {
    const beforeFire = new Date(2026, 10, 26, 14, 0, 0, 0);
    const pending = planReminderSlot({
      key: 'habits',
      baseId: 'lifepp-habits',
      enabled: true,
      time: '21:30',
      progress: { waterDone: true, habitsDone: false, tasksDone: true },
      now: beforeFire,
    });
    expect(pending.skippedToday).toBe(false);
    expect(pending.schedule).toEqual([{ kind: 'daily', id: 'lifepp-habits', hour: 21, minute: 30 }]);

    const afterFire = new Date(2026, 10, 26, 22, 0, 0, 0);
    const doneLate = planReminderSlot({
      key: 'habits',
      baseId: 'lifepp-habits',
      enabled: true,
      time: '21:30',
      progress: { waterDone: true, habitsDone: true, tasksDone: true },
      now: afterFire,
    });
    expect(doneLate.skippedToday).toBe(false);
    expect(doneLate.schedule).toEqual([{ kind: 'daily', id: 'lifepp-habits', hour: 21, minute: 30 }]);
  });

  it('always schedules weekly Sunday summary with WEEKLY trigger', () => {
    const plan = planReminderSlot({
      key: 'weekly',
      baseId: 'lifepp-weekly',
      enabled: true,
      time: '19:00',
      progress: { waterDone: true, habitsDone: true, tasksDone: true },
    });

    expect(plan.skippedToday).toBe(false);
    expect(plan.cancelIds).toEqual(['lifepp-weekly']);
    expect(plan.schedule).toEqual([{ kind: 'weekly', id: 'lifepp-weekly', weekday: 1, hour: 19, minute: 0 }]);
  });
});
