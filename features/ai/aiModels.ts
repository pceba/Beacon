import { ProjectItemKind } from '../../types/database';

export const AI_MODEL_KEY = 'lifepp_ai_model';

export type GeminiModelOption = {
  id: string;
  label: string;
  tag: string;
  description: string;
};

export const GEMINI_MODELS: readonly GeminiModelOption[] = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    tag: 'Equilibrado',
    description: 'Rápido y preciso para acciones diarias, comidas y tareas.',
  },
  {
    id: 'gemini-4-argon',
    label: 'Gemini 4 Argon',
    tag: 'Ágil',
    description: 'Razonamiento rápido para proyectos, código e investigación.',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon',
    tag: 'Frontera',
    description: 'Alta inteligencia con buena velocidad para planificación.',
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon',
    tag: 'Máximo',
    description: 'Razonamiento profundo para estrategia y análisis complejos.',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    tag: 'Ligero',
    description: 'Ultra rápido y mínimo coste para registros simples.',
  },
] as const;

export const DEFAULT_GEMINI_MODEL = GEMINI_MODELS[0].id;

export type BeaconAiAction =
  | { type: 'log_water'; ml: number }
  | {
      type: 'log_meal';
      name: string;
      calories?: number;
      protein_g?: number;
      carbs_g?: number;
      fat_g?: number;
      meal_type?: 'breakfast' | 'lunch' | 'dinner' | 'snack';
    }
  | {
      type: 'add_task';
      title: string;
      deadline?: string | null;
      priority?: 'low' | 'medium' | 'high';
    }
  | {
      type: 'create_project';
      title: string;
      summary?: string | null;
    }
  | {
      type: 'add_project_item';
      project_id?: string | null;
      kind?: ProjectItemKind;
      title: string;
      content?: string | null;
      url?: string | null;
      tags?: string[];
    }
  | {
      type: 'complete_habit';
      habit_id?: string | null;
      habit_name: string;
      date?: string | null;
    }
  | {
      type: 'log_workout_set';
      exercise_name: string;
      reps: number;
      weight_kg?: number | null;
      workout_name?: string | null;
    };

const MODEL_RE = /^[a-z0-9][a-z0-9._-]{2,64}$/i;

export const normalizeModelId = (raw: string | null | undefined): string => {
  const trimmed = raw?.trim() ?? '';
  return MODEL_RE.test(trimmed) ? trimmed : DEFAULT_GEMINI_MODEL;
};

export const modelShortLabel = (id: string): string => {
  const known = GEMINI_MODELS.find((m) => m.id === id);
  if (known) return known.label.replace(/^Gemini\s+/i, '');
  return id;
};

export const describeAction = (action: BeaconAiAction): string => {
  switch (action.type) {
    case 'log_water':
      return `+${Math.round(action.ml)} ml de agua`;
    case 'log_meal':
      return `Comida: ${action.name}${action.calories ? ` (${Math.round(action.calories)} kcal)` : ''}`;
    case 'add_task':
      return `Tarea: ${action.title}`;
    case 'create_project':
      return `Proyecto: ${action.title}`;
    case 'add_project_item':
      return `${action.kind === 'task' ? 'Tarea' : action.kind === 'link' ? 'Enlace' : 'Doc'}: ${action.title}`;
    case 'complete_habit':
      return `Hábito completado: ${action.habit_name}`;
    case 'log_workout_set':
      return `Serie: ${action.exercise_name} (${Math.round(action.reps)} reps${action.weight_kg != null && action.weight_kg > 0 ? ` · ${action.weight_kg} kg` : ''})`;
  }
};
