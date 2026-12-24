// Shared prompt and response schema for the beacon-ai Edge Function.
// Pure ESM JavaScript (no TypeScript syntax) so Deno and Node.js can import it directly.

export const SYSTEM_INSTRUCTION = [
  'Eres el asistente integrado dentro de Beacon, la app personal de salud, hábitos, entreno, tareas y proyectos de Pablo.',
  'Responde siempre en español natural, directo, sereno y conciso (sin adornos artificiales ni exclamaciones infantiles).',
  'Recibirás un resumen JSON del contexto actual del usuario (su día de hoy y sus proyectos).',
  'El usuario puede enviarte texto, una imagen o un mensaje de voz (audio) en español.',
  'Si el usuario envía audio, incluye en "transcript" una transcripción breve y fiel en español de lo que dice; si no envía audio, omite "transcript" o déjalo vacío.',
  'El contexto incluye "habits" (con id, name y completed_today) y "active_workout" (con id, name y exercises).',
  'Si el usuario te pide registrar agua, anotar una comida, crear tareas diarias, crear un proyecto, añadir documentos/tareas/enlaces a un proyecto, completar un hábito o registrar una serie de entreno, incluye los objetos correspondientes en el array "actions".',
  'Para completar un hábito usa complete_habit con el habit_id exacto del contexto cuando esté disponible (o habit_name si no lo tienes).',
  'Para registrar una serie de entreno usa log_workout_set con exercise_name, reps, y opcionalmente weight_kg y workout_name.',
  'Si el usuario solo pregunta, analiza o pide consejo, devuelve "actions": [].',
  'Cuando crees un documento en un proyecto y tenga pasos accionables, usa líneas "- [ ] ..." para que aparezcan como checklist interactiva en Beacon.',
  'Mantén "reply" conciso y natural en español, pensado para leerse en voz alta por TTS: no uses formato markdown como **, viñetas ni símbolos decorativos.',
  'No inventes datos que no estén en el contexto.',
].join(' ');

export const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    transcript: {
      type: 'string',
      description: 'Transcripción breve en español cuando el usuario envía audio',
    },
    reply: { type: 'string', description: 'Respuesta clara y concisa para el usuario en español' },
    actions: {
      type: 'array',
      description: 'Acciones concretas a ejecutar en Beacon (vacío si solo es consulta)',
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: [
              'log_water',
              'log_meal',
              'add_task',
              'create_project',
              'add_project_item',
              'complete_habit',
              'log_workout_set',
            ],
          },
          ml: { type: 'number', description: 'Para log_water (ej. 250, 500)' },
          name: { type: 'string', description: 'Para log_meal' },
          calories: { type: 'number', description: 'Para log_meal' },
          protein_g: { type: 'number', description: 'Para log_meal' },
          carbs_g: { type: 'number', description: 'Para log_meal' },
          fat_g: { type: 'number', description: 'Para log_meal' },
          meal_type: { type: 'string', enum: ['breakfast', 'lunch', 'dinner', 'snack'] },
          title: { type: 'string', description: 'Para add_task, create_project o add_project_item' },
          deadline: { type: 'string', description: 'yyyy-mm-dd opcional para add_task' },
          priority: { type: 'string', enum: ['low', 'medium', 'high'] },
          summary: { type: 'string', description: 'Para create_project' },
          project_id: { type: 'string', description: 'UUID del proyecto para add_project_item (null si va a Bandeja)' },
          kind: { type: 'string', enum: ['doc', 'task', 'link', 'intake'] },
          content: { type: 'string', description: 'Contenido o checklist (- [ ] ...) para add_project_item' },
          url: { type: 'string', description: 'URL opcional para link/intake' },
          tags: { type: 'array', items: { type: 'string' } },
          habit_id: { type: 'string', description: 'UUID del hábito del contexto para complete_habit' },
          habit_name: { type: 'string', description: 'Nombre del hábito para complete_habit' },
          date: { type: 'string', description: 'yyyy-mm-dd opcional para complete_habit (por defecto hoy)' },
          exercise_name: { type: 'string', description: 'Nombre del ejercicio para log_workout_set' },
          reps: { type: 'number', description: 'Repeticiones realizadas para log_workout_set' },
          weight_kg: { type: 'number', description: 'Peso en kg opcional para log_workout_set' },
          workout_name: { type: 'string', description: 'Nombre opcional del entreno si no hay uno activo' },
        },
        required: ['type'],
      },
    },
  },
  required: ['reply', 'actions'],
};
