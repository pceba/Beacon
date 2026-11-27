import { BriefInput, dayBrief } from '../utils/dayBrief';

const base = (patch: Partial<BriefInput> = {}): BriefInput => ({
  todayKey: '2026-10-21',
  waterMl: 2000,
  waterGoalMl: 2000,
  sleepHours: 7.5,
  sleepGoalHours: 7,
  moved: true,
  calories: 1850,
  pendingHabits: [],
  habitsTotal: 2,
  tasks: [],
  ...patch,
});

describe('dayBrief', () => {
  it('invita a empezar cuando no hay nada registrado ni tareas', () => {
    expect(
      dayBrief(
        base({
          waterMl: 0,
          sleepHours: 0,
          moved: false,
          calories: 0,
          habitsTotal: 0,
          pendingHabits: [],
          tasks: [],
        }),
      ),
    ).toBe('Empieza el día: apunta agua, sueño o una comida.');
  });

  it('nombra el único hábito pendiente entre comillas angulares', () => {
    expect(dayBrief(base({ waterMl: 1500, pendingHabits: ['Leer'] }))).toBe(
      'Te faltan 500 ml de agua y queda «Leer».',
    );
  });

  it('no dice que hoy está cubierto si falta sueño, movimiento o comida', () => {
    expect(dayBrief(base({ sleepHours: 0, moved: false, calories: 0 }))).toBe(
      'Falta apuntar el sueño y aún no te has movido.',
    );
    expect(dayBrief(base({ calories: 0 }))).toBe('Sin comidas apuntadas.');
  });

  it('dice «Hoy está cubierto.» cuando todos los pilares, hábitos y tareas están hechos', () => {
    expect(dayBrief(base())).toBe('Hoy está cubierto.');
  });

  it('añade la primera tarea para hoy o vencida', () => {
    expect(
      dayBrief(
        base({
          tasks: [{ title: 'Llamar al dentista', deadline: '2026-10-21', completed: false }],
        }),
      ),
    ).toBe('«Llamar al dentista» es para hoy.');
  });
});
