import { invalidateTables, Table } from '../../lib/query';
import { getCurrentUserId } from '../../services/authService';
import { createNutritionLog } from '../../services/nutritionService';
import { createProject, createProjectItem } from '../../services/projectService';
import { createTask } from '../../services/taskService';
import { addWater } from '../../services/waterService';
import { keyOf } from '../../utils/dates';
import { BeaconAiAction, describeAction } from './aiModels';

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
