import { DEFAULT_GEMINI_MODEL, describeAction, GEMINI_MODELS, modelShortLabel, normalizeModelId } from '../features/ai/aiModels';

describe('aiModels', () => {
  it('exposes current Gemini 4 models and validates custom IDs safely', () => {
    expect(GEMINI_MODELS.some((m) => m.id === 'gemini-4-hydrogen')).toBe(true);
    expect(GEMINI_MODELS.some((m) => m.id === 'gemini-4-carbon')).toBe(true);
    expect(normalizeModelId('gemini-4-neon')).toBe('gemini-4-neon');
    expect(normalizeModelId('  gemini-4-argon  ')).toBe('gemini-4-argon');
    expect(normalizeModelId('')).toBe(DEFAULT_GEMINI_MODEL);
    expect(normalizeModelId('bad model with spaces!')).toBe(DEFAULT_GEMINI_MODEL);
    expect(modelShortLabel('gemini-4-hydrogen')).toBe('4 Hydrogen');
    expect(modelShortLabel('gemini-custom-preview')).toBe('gemini-custom-preview');
  });

  it('formats executed actions in clear Spanish', () => {
    expect(describeAction({ type: 'log_water', ml: 500 })).toBe('+500 ml de agua');
    expect(describeAction({ type: 'log_meal', name: 'Avena', calories: 380 })).toBe('Comida: Avena (380 kcal)');
    expect(describeAction({ type: 'add_task', title: 'Llamar fisio' })).toBe('Tarea: Llamar fisio');
    expect(describeAction({ type: 'create_project', title: 'Beacon v2' })).toBe('Proyecto: Beacon v2');
    expect(describeAction({ type: 'add_project_item', kind: 'doc', title: 'Spec' })).toBe('Doc: Spec');
    expect(describeAction({ type: 'complete_habit', habit_name: 'Meditar 10 min' })).toBe('Hábito completado: Meditar 10 min');
    expect(describeAction({ type: 'log_workout_set', exercise_name: 'Press banca', reps: 8, weight_kg: 80 })).toBe(
      'Serie: Press banca (8 reps · 80 kg)',
    );
    expect(describeAction({ type: 'log_workout_set', exercise_name: 'Dominadas', reps: 12 })).toBe('Serie: Dominadas (12 reps)');
  });
});
