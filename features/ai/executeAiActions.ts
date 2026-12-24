import { invalidateTables, Table } from '../../lib/query';
import { getCurrentUserId } from '../../services/authService';
import { getHabits, setHabitCompleted } from '../../services/habitService';
import { createNutritionLog } from '../../services/nutritionService';
import { createProject, createProjectItem } from '../../services/projectService';
import { createTask } from '../../services/taskService';
import { addWater } from '../../services/waterService';
import { createWorkout, getActiveWorkout, getWorkoutSession } from '../../services/workoutService';
import { insertExercises, insertSets } from '../../services/workoutSessionService';
import { fromKey, keyOf } from '../../utils/dates';
import { uuid } from '../../utils/uuid';
import { BeaconAiAction, describeAction } from './aiModels';

const normalizeText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export const executeAiActions = async (
  actions: BeaconAiAction[],
  fallbackProjectId?: string | null,
): Promise<string[]> => {
  if (actions.length === 0) return [];
  const userId = await getCurrentUserId();
  const touched = new Set<Table>();
  const executed: string[] = [];

  for (const action of actions) {
    try {
      if (action.type === 'log_water' && action.ml > 0) {
        await addWater(userId, new Date(), Math.min(5000, Math.round(action.ml)));
        touched.add('water_logs');
        executed.push(describeAction(action));
      } else if (action.type === 'log_meal' && action.name?.trim()) {
        await createNutritionLog(userId, {
          name: action.name.trim(),
          calories: Math.max(0, Math.round(action.calories ?? 0)),
          protein_g: Math.max(0, Math.round(action.protein_g ?? 0)),
          carbs_g: Math.max(0, Math.round(action.carbs_g ?? 0)),
          fat_g: Math.max(0, Math.round(action.fat_g ?? 0)),
          meal_type: action.meal_type ?? 'lunch',
          notes: 'Registrado con Gemini',
          logged_at: new Date().toISOString(),
        });
        touched.add('nutrition_logs');
        executed.push(describeAction(action));
      } else if (action.type === 'add_task' && action.title?.trim()) {
        await createTask(userId, {
          title: action.title.trim(),
          description: null,
          deadline: action.deadline ?? keyOf(new Date()),
          completed: false,
          priority: action.priority ?? 'medium',
        });
        touched.add('tasks');
        executed.push(describeAction(action));
      } else if (action.type === 'create_project' && action.title?.trim()) {
        await createProject(userId, {
          title: action.title.trim(),
          summary: action.summary ?? null,
        });
        touched.add('projects');
        executed.push(describeAction(action));
      } else if (action.type === 'add_project_item' && action.title?.trim()) {
        await createProjectItem(userId, {
          project_id: action.project_id !== undefined ? action.project_id : (fallbackProjectId ?? null),
          kind: action.kind ?? 'doc',
          title: action.title.trim(),
          content: action.content ?? null,
          url: action.url ?? null,
          source: 'claude',
          tags: Array.isArray(action.tags) ? action.tags.slice(0, 8) : [],
        });
        touched.add('project_items');
        touched.add('projects');
        executed.push(describeAction(action));
      } else if (action.type === 'complete_habit') {
        const habits = await getHabits(userId);
        const wantedName = normalizeText(action.habit_name ?? '');
        let matched = action.habit_id ? habits.find((habit) => habit.id === action.habit_id) : undefined;
        if (!matched && wantedName) {
          matched =
            habits.find((habit) => normalizeText(habit.name) === wantedName) ??
            habits.find((habit) => normalizeText(habit.name).includes(wantedName));
        }
        if (matched) {
          const targetDate = action.date && /^\d{4}-\d{2}-\d{2}$/.test(action.date) ? fromKey(action.date) : new Date();
          await setHabitCompleted(userId, matched.id, targetDate, true);
          touched.add('habit_logs');
          executed.push(describeAction({ ...action, habit_name: matched.name }));
        }
      } else if (action.type === 'log_workout_set' && action.exercise_name?.trim() && action.reps > 0) {
        let active = await getActiveWorkout(userId);
        if (!active) {
          active = await createWorkout(userId, {
            name: action.workout_name?.trim() || 'Entreno rápido',
            notes: null,
            duration_minutes: null,
            completed: false,
          });
        }
        const { exercises } = await getWorkoutSession(userId, active.id);
        const wantedExercise = normalizeText(action.exercise_name);
        const exercise = exercises.find((item) => normalizeText(item.exercise_name) === wantedExercise);
        const reps = Math.round(action.reps);
        const weightKg = action.weight_kg != null && action.weight_kg >= 0 ? Number(action.weight_kg) : null;

        if (exercise) {
          const nextSetNumber = exercise.sets.reduce((max, set) => Math.max(max, set.set_number), 0) + 1;
          await insertSets([
            {
              id: uuid(),
              exercise_id: exercise.id,
              set_number: nextSetNumber,
              reps,
              weight_kg: weightKg,
              duration_seconds: null,
              completed: true,
            },
          ]);
        } else {
          const exerciseId = uuid();
          await insertExercises(userId, active.id, [
            {
              id: exerciseId,
              workout_id: active.id,
              exercise_name: action.exercise_name.trim(),
              order_index: exercises.length,
              notes: null,
              sets: [
                {
                  id: uuid(),
                  exercise_id: exerciseId,
                  set_number: 1,
                  reps,
                  weight_kg: weightKg,
                  duration_seconds: null,
                  completed: true,
                },
              ],
            },
          ]);
        }

        touched.add('workouts');
        touched.add('workout_exercises');
        touched.add('workout_sets');
        executed.push(describeAction(action));
      }
    } catch (error) {
      console.error('Error ejecutando acción de Gemini:', action, error);
    }
  }

  if (touched.size > 0) {
    void invalidateTables(...touched);
  }
  return executed;
};
