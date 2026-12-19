import { invalidateAll } from '../lib/query';
import { addDays, keyOf } from '../utils/dates';
import { getCurrentUserId } from './authService';
import { createBodyMetric } from './bodyMetricsService';
import { createEvent } from './eventService';
import { createHabit, toggleHabit } from './habitService';
import { upsertMoodLog } from './moodService';
import { createNutritionLog } from './nutritionService';
import { createProject, createProjectItem } from './projectService';
import { createSleepLog } from './sleepService';
import { createTask } from './taskService';
import { upsertWaterLog } from './waterService';
import { saveRoutine } from './routineService';
import { createWorkout } from './workoutService';
import { insertExercises } from './workoutSessionService';
import { buildLinkedTaskDescription, taskUrlOf } from '../features/projects/projectTaskBridge';
import { uuid } from '../utils/uuid';

// Inserta un conjunto realista de datos de prueba para el usuario actual (online u offline).
export const seedDemoData = async (): Promise<void> => {
  const userId = await getCurrentUserId();
  const today = new Date();
  const todayKey = keyOf(today);

  // 1. Agua, sueño, ánimo y peso de los últimos 10 días (para Hoy y Datos)
  const sleepHoursList = [7.5, 6.5, 8.0, 7.2, 6.8, 8.2, 7.8, 7.0, 7.6, 7.5];
  const waterList = [2250, 2000, 2500, 1750, 2250, 2500, 2000, 2250, 2500, 1750];
  const moodList = [4, 3, 5, 4, 3, 5, 4, 4, 5, 4];
  const weightList = [76.4, 76.2, 76.1, 75.9, 75.8, 75.6];

  for (let i = 0; i < 10; i += 1) {
    const day = addDays(today, -i);
    const dKey = keyOf(day);
    await upsertWaterLog(userId, dKey, waterList[i] ?? 2000);
    await upsertMoodLog(userId, { log_date: dKey, mood_score: moodList[i] ?? 4, energy_score: 4, notes: null });

    const wake = new Date(day);
    wake.setHours(7, 30, 0, 0);
    const bed = new Date(wake.getTime() - (sleepHoursList[i] ?? 7.5) * 3_600_000);
    await createSleepLog(userId, {
      bed_time: bed.toISOString(),
      wake_time: wake.toISOString(),
      quality_rating: i % 3 === 0 ? 5 : 4,
      notes: null,
    });
  }

  for (let i = 0; i < weightList.length; i += 1) {
    const day = addDays(today, -i * 2);
    await createBodyMetric(userId, {
      date: keyOf(day),
      weight_kg: weightList[i],
      body_fat_pct: 14.8 - i * 0.1,
      notes: null,
    });
  }

  // 2. Comidas de hoy
  const breakfastAt = new Date(today);
  breakfastAt.setHours(8, 30, 0, 0);
  await createNutritionLog(userId, {
    name: 'Avena con proteína y arándanos',
    calories: 520,
    protein_g: 38,
    carbs_g: 64,
    fat_g: 11,
    meal_type: 'breakfast',
    notes: null,
    logged_at: breakfastAt.toISOString(),
  });
  const lunchAt = new Date(today);
  lunchAt.setHours(14, 15, 0, 0);
  await createNutritionLog(userId, {
    name: 'Pollo a la plancha con arroz y aguacate',
    calories: 740,
    protein_g: 56,
    carbs_g: 72,
    fat_g: 22,
    meal_type: 'lunch',
    notes: null,
    logged_at: lunchAt.toISOString(),
  });

  // 3. Hábitos con rachas reales
  const h1 = await createHabit(userId, { name: 'Leer 20 minutos', icon: 'book', color: '#0E121A', frequency: 'daily' });
  const h2 = await createHabit(userId, { name: 'Entrenar o caminar 8k', icon: 'dumbbell', color: '#136D42', frequency: 'daily' });
  const h3 = await createHabit(userId, { name: 'Sin pantallas antes de dormir', icon: 'moon', color: '#334155', frequency: 'daily' });
  for (let i = 0; i < 6; i += 1) {
    const d = addDays(today, -i);
    await toggleHabit(userId, h1.id, d);
    if (i !== 2) await toggleHabit(userId, h2.id, d);
    if (i > 0 && i < 5) await toggleHabit(userId, h3.id, d);
  }

  // 4. Rutina + Entreno previo completado (para ver Sobrecarga Progresiva en acción)
  await saveRoutine(userId, {
    id: null,
    name: 'Empuje A (Pecho y Hombro)',
    exercises: [
      { id: uuid(), name: 'Press banca', sets: 3, reps: 8, weightKg: 80 },
      { id: uuid(), name: 'Press militar', sets: 3, reps: 10, weightKg: 45 },
      { id: uuid(), name: 'Fondos en paralelas', sets: 3, reps: 10, weightKg: null },
    ],
  });

  const prevWorkout = await createWorkout(userId, {
    name: 'Empuje A (Pecho y Hombro)',
    notes: 'Buenas sensaciones',
    duration_minutes: 52,
    completed: true,
    started_at: addDays(today, -3).toISOString(),
  });
  const ex1Id = uuid();
  const ex2Id = uuid();
  await insertExercises(userId, prevWorkout.id, [
    {
      id: ex1Id,
      workout_id: prevWorkout.id,
      exercise_name: 'Press banca',
      order_index: 0,
      notes: null,
      sets: [
        { id: uuid(), exercise_id: ex1Id, set_number: 1, reps: 8, weight_kg: 80, duration_seconds: null, completed: true },
        { id: uuid(), exercise_id: ex1Id, set_number: 2, reps: 8, weight_kg: 80, duration_seconds: null, completed: true },
        { id: uuid(), exercise_id: ex1Id, set_number: 3, reps: 8, weight_kg: 80, duration_seconds: null, completed: true },
      ],
    },
    {
      id: ex2Id,
      workout_id: prevWorkout.id,
      exercise_name: 'Press militar',
      order_index: 1,
      notes: null,
      sets: [
        { id: uuid(), exercise_id: ex2Id, set_number: 1, reps: 9, weight_kg: 45, duration_seconds: null, completed: true },
        { id: uuid(), exercise_id: ex2Id, set_number: 2, reps: 8, weight_kg: 45, duration_seconds: null, completed: true },
      ],
    },
  ]);

  // 5. Eventos en Plan
  await createEvent(userId, {
    title: 'Sesión de foco profundo',
    description: 'Bloque sin notificaciones',
    event_date: todayKey,
    event_time: '10:00',
    end_time: '12:00',
    location: 'Escritorio',
  });
  await createEvent(userId, {
    title: 'Entreno Empuje A',
    description: null,
    event_date: todayKey,
    event_time: '18:30',
    end_time: '19:30',
    location: 'Gimnasio',
  });
  await createEvent(userId, {
    title: 'Revisión semanal',
    description: 'Repasar proyectos y objetivos',
    event_date: keyOf(addDays(today, 2)),
    event_time: '11:00',
    end_time: '11:45',
    location: null,
  });

  // 6. Proyectos estilo Notion + Puente bidireccional con Hoy + Bandeja
  const pBeacon = await createProject(userId, {
    title: 'Beacon App',
    summary: 'Sistema personal de salud, entreno y proyectos con Gemini 4.',
    status: 'active',
    accent: '#0E121A',
  });
  await createProjectItem(userId, {
    project_id: pBeacon.id,
    kind: 'doc',
    title: 'Roadmap v1.3',
    content: '## Próximos hitos\n- [x] Rediseño Piedra marfil + Inter\n- [x] Integrar Gemini 4\n- [ ] Probar escáner de etiquetas en Xiaomi\n- [ ] Configurar Webhook con n8n',
    source: 'claude',
    tags: ['roadmap', 'producto'],
    pinned: true,
  });
  await createProjectItem(userId, {
    project_id: pBeacon.id,
    kind: 'link',
    title: 'Panel de Supabase',
    url: 'https://supabase.com/dashboard',
    source: 'web',
    tags: ['backend'],
  });
  const linkedProjTask = await createProjectItem(userId, {
    project_id: pBeacon.id,
    kind: 'task',
    title: 'Compilar APK preview para Xiaomi',
    status: 'doing',
    tags: ['release'],
  });
  const dailyLinked = await createTask(userId, {
    title: linkedProjTask.title,
    description: buildLinkedTaskDescription(pBeacon.title, linkedProjTask.id),
    deadline: todayKey,
    completed: false,
    priority: 'high',
  });
  // Vincula la tarea del proyecto con la tarea diaria recién creada
  const { updateProjectItem } = await import('./projectService');
  await updateProjectItem(userId, linkedProjTask.id, { url: taskUrlOf(dailyLinked.id) });

  await createProjectItem(userId, {
    project_id: pBeacon.id,
    kind: 'task',
    title: 'Revisar métricas de sueño en Datos',
    status: 'todo',
  });

  const pInv = await createProject(userId, {
    title: 'Inversiones 2026',
    summary: 'Seguimiento de cartera indexada y liquidez.',
    status: 'active',
    accent: '#136D42',
  });
  await createProjectItem(userId, {
    project_id: pInv.id,
    kind: 'doc',
    title: 'Rebalanceo trimestral',
    content: '- [ ] Revisar aportación mensual\n- [ ] Comprobar fondo de emergencia',
    source: 'manual',
    tags: ['finanzas'],
  });

  // Entrada en Bandeja (sin proyecto)
  await createProjectItem(userId, {
    project_id: null,
    kind: 'intake',
    title: 'Idea de automatización Telegram → Beacon',
    content: 'Reenviar enlaces importantes desde Telegram al Webhook lifepp-mcp?webhook=1 para clasificarlos luego.',
    source: 'webhook',
    tags: ['auto'],
  });

  // Tarea diaria normal
  await createTask(userId, {
    title: 'Comprar avena, pollo y fruta',
    description: null,
    deadline: todayKey,
    completed: false,
    priority: 'medium',
  });

  await invalidateAll();
};
