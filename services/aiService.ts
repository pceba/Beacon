import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../constants/supabase';
import { AI_MODEL_KEY, BeaconAiAction, normalizeModelId } from '../features/ai/aiModels';
import { getStored, setStored } from '../lib/storage';
import { keyOf } from '../utils/dates';
import { getCurrentUserId } from './authService';
import { getHabitLogs, getHabits } from './habitService';
import { getNutritionLogs } from './nutritionService';
import { getProjectById, getProjectItems, getProjects } from './projectService';
import { getOpenTasks } from './taskService';
import { getWaterLog } from './waterService';
import { getActiveWorkout, getWorkoutSession } from './workoutService';

export const getSelectedAiModel = async (): Promise<string> => normalizeModelId(await getStored(AI_MODEL_KEY));

export const setSelectedAiModel = async (modelId: string): Promise<string> => {
  const clean = normalizeModelId(modelId);
  await setStored(AI_MODEL_KEY, clean);
  return clean;
};

export type AiTurnResult = {
  reply: string;
  transcript: string | null;
  actions: BeaconAiAction[];
  interactionId: string | null;
  model: string;
};

export const collectBeaconContext = async (activeProjectId?: string | null): Promise<Record<string, unknown>> => {
  const userId = await getCurrentUserId();
  const now = new Date();
  const today = keyOf(now);
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);

  const [water, meals, tasks, projects, habits, habitLogs, activeWorkout] = await Promise.all([
    getWaterLog(userId, now).catch(() => null),
    getNutritionLogs(userId, { from: startOfDay.toISOString(), to: endOfDay.toISOString() }).catch(() => []),
    getOpenTasks(userId).catch(() => []),
    getProjects(userId).catch(() => []),
    getHabits(userId).catch(() => []),
    getHabitLogs(userId, { from: today, to: today }).catch(() => []),
    getActiveWorkout(userId).catch(() => null),
  ]);

  const completedHabitIds = new Set(habitLogs.filter((log) => log.completed).map((log) => log.habit_id));
  const activeSession = activeWorkout
    ? await getWorkoutSession(userId, activeWorkout.id).catch(() => null)
    : null;

  const context: Record<string, unknown> = {
    today,
    water_ml: water?.amount_ml ?? 0,
    calories_today: meals.reduce((sum, m) => sum + (m.calories ?? 0), 0),
    protein_today_g: meals.reduce((sum, m) => sum + (m.protein_g ?? 0), 0),
    open_tasks: tasks.slice(0, 12).map((t) => ({ id: t.id, title: t.title, deadline: t.deadline, priority: t.priority })),
    projects: projects.slice(0, 10).map((p) => ({ id: p.id, title: p.title, status: p.status, summary: p.summary })),
    habits: habits.slice(0, 20).map((h) => ({ id: h.id, name: h.name, completed_today: completedHabitIds.has(h.id) })),
    active_workout: activeWorkout
      ? {
          id: activeWorkout.id,
          name: activeWorkout.name,
          exercises: (activeSession?.exercises ?? []).map((e) => ({ name: e.exercise_name, sets_count: e.sets.length })),
        }
      : null,
  };

  if (activeProjectId) {
    const [project, items] = await Promise.all([
      getProjectById(userId, activeProjectId).catch(() => null),
      getProjectItems(userId, activeProjectId).catch(() => []),
    ]);
    if (project) {
      context.active_project = {
        id: project.id,
        title: project.title,
        summary: project.summary,
        status: project.status,
        items: items.slice(0, 20).map((i) => ({
          id: i.id,
          kind: i.kind,
          title: i.title,
          status: i.status,
          tags: i.tags,
          content: i.content?.slice(0, 400) ?? null,
        })),
      };
    }
  }

  return context;
};

export const askBeaconAi = async (input: {
  prompt?: string;
  model: string;
  previousInteractionId?: string | null;
  activeProjectId?: string | null;
  imageBase64?: string | null;
  mimeType?: string | null;
  audioBase64?: string | null;
  audioMimeType?: string | null;
}): Promise<AiTurnResult> => {
  const context = await collectBeaconContext(input.activeProjectId);
  const response = await fetch(`${SUPABASE_URL}/functions/v1/beacon-ai`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify({
      prompt: input.prompt ?? '',
      model: normalizeModelId(input.model),
      previousInteractionId: input.previousInteractionId ?? null,
      context,
      imageBase64: input.imageBase64 ?? null,
      mimeType: input.mimeType ?? null,
      audioBase64: input.audioBase64 ?? null,
      audioMimeType: input.audioMimeType ?? null,
    }),
  });

  const body = (await response.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
    reply?: string;
    transcript?: string;
    actions?: BeaconAiAction[];
    interactionId?: string | null;
    model?: string;
  } | null;

  if (!response.ok || !body?.ok) {
    throw new Error(body?.error || 'No se ha podido conectar con Gemini. Comprueba el despliegue de beacon-ai.');
  }

  return {
    reply: body.reply ?? '',
    transcript: typeof body.transcript === 'string' && body.transcript.trim() ? body.transcript.trim() : null,
    actions: Array.isArray(body.actions) ? body.actions : [],
    interactionId: body.interactionId ?? null,
    model: body.model ?? input.model,
  };
};
