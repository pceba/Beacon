// Standalone evaluation script for Beacon AI's prompt and structured action extraction.
// Zero external dependencies: uses Node's built-in fetch against the Gemini REST API.
//
// Usage:
//   node scripts/eval-beacon-ai.mjs [--dry-run] [--model=<model>]
//
// Env vars:
//   GEMINI_API_KEY  required for a real run (not needed with --dry-run)
//   GEMINI_MODEL    optional, defaults to gemini-2.5-flash

import { pathToFileURL } from 'node:url';
import { SYSTEM_INSTRUCTION, RESPONSE_SCHEMA } from '../supabase/functions/beacon-ai/prompt.mjs';

const DEFAULT_MODEL = 'gemini-2.5-flash';
const MODEL_RE = /^[a-z0-9][a-z0-9._-]{2,64}$/i;
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const PASS_THRESHOLD = 0.85;
const MAX_RETRIES = 2;
const RETRY_BASE_MS = 1500;
const REQUEST_TIMEOUT_MS = 90_000;

// ---------------------------------------------------------------------------
// Simulated Beacon context (Spanish)
// ---------------------------------------------------------------------------

export const MOCK_CONTEXT = {
  today: '2026-12-24',
  water_ml: 750,
  calories_today: 620,
  protein_today_g: 42,
  habits: [
    { id: 'hab-1', name: 'Meditar 10 min', completed_today: false },
    { id: 'hab-2', name: 'Leer 20 páginas', completed_today: false },
    { id: 'hab-3', name: 'Tomar creatina', completed_today: true },
    { id: 'hab-4', name: 'Caminar 8000 pasos', completed_today: false },
  ],
  active_workout: {
    id: 'wk-1',
    name: 'Empuje A',
    exercises: [
      { name: 'Press banca', sets_count: 2 },
      { name: 'Press militar', sets_count: 1 },
    ],
  },
  open_tasks: [
    { id: 'task-1', title: 'Enviar presupuesto al fontanero', deadline: '2026-12-24', priority: 'high' },
    { id: 'task-2', title: 'Reservar hotel en Kioto', deadline: '2026-12-26', priority: 'medium' },
  ],
  projects: [
    { id: 'proj-1', title: 'Beacon App', status: 'active', summary: 'App personal' },
    { id: 'proj-2', title: 'Viaje Japón', status: 'active', summary: 'Planificación' },
  ],
};

// ---------------------------------------------------------------------------
// Field assertion builders
// ---------------------------------------------------------------------------

const numIn = (field, min, max) => ({
  field,
  label: `${field} en [${min}, ${max}]`,
  test: (action) => {
    const value = action[field];
    return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
  },
});

const equals = (field, expected) => ({
  field,
  label: `${field} = ${JSON.stringify(expected)}`,
  test: (action) => action[field] === expected,
});

const text = (field) => ({
  field,
  label: `${field} no vacío`,
  test: (action) => typeof action[field] === 'string' && action[field].trim().length > 0,
});

const matches = (field, regex) => ({
  field,
  label: `${field} ~ ${regex}`,
  test: (action) => typeof action[field] === 'string' && regex.test(action[field]),
});

const absentOrZero = (field) => ({
  field,
  label: `${field} ausente o 0`,
  test: (action) => action[field] == null || action[field] === 0,
});

const habitIs = (id, nameRegex) => ({
  field: 'habit_id',
  label: `habit_id=${id} o habit_name ~ ${nameRegex}`,
  test: (action) => {
    if (action.habit_id === id) return true;
    if (typeof action.habit_name === 'string' && nameRegex.test(action.habit_name)) return true;
    return `habit_id=${JSON.stringify(action.habit_id)} habit_name=${JSON.stringify(action.habit_name)}`;
  },
});

const action = (type, ...asserts) => ({ type, asserts });

// ---------------------------------------------------------------------------
// Test dataset: 25 realistic Spanish utterances
// ---------------------------------------------------------------------------

export const TEST_CASES = [
  // --- log_water (3) ---
  {
    id: 'water-250',
    category: 'log_water',
    prompt: 'He bebido 250 ml de agua',
    expected: [action('log_water', numIn('ml', 200, 300))],
  },
  {
    id: 'water-medio-litro',
    category: 'log_water',
    prompt: 'Me he bebido medio litro de agua',
    expected: [action('log_water', numIn('ml', 450, 550))],
  },
  {
    id: 'water-vaso',
    category: 'log_water',
    prompt: 'Apunta un vaso de agua',
    expected: [action('log_water', numIn('ml', 200, 350))],
  },

  // --- log_meal (3) ---
  {
    id: 'meal-desayuno',
    category: 'log_meal',
    prompt: 'Apunta el desayuno: avena con plátano y café, unas 380 calorías',
    expected: [
      action(
        'log_meal',
        text('name'),
        numIn('calories', 300, 450),
        equals('meal_type', 'breakfast'),
      ),
    ],
  },
  {
    id: 'meal-comida-macros',
    category: 'log_meal',
    prompt:
      'Apunta la comida: pechuga de pollo con arroz, 620 calorías, 45 gramos de proteína, 60 de hidratos y 12 de grasa',
    expected: [
      action(
        'log_meal',
        text('name'),
        numIn('calories', 560, 680),
        numIn('protein_g', 40, 50),
        numIn('carbs_g', 55, 65),
        numIn('fat_g', 10, 15),
        equals('meal_type', 'lunch'),
      ),
    ],
  },
  {
    id: 'meal-merienda',
    category: 'log_meal',
    prompt: 'Apunta una merienda de yogur griego con nueces, unas 180 calorías',
    expected: [
      action(
        'log_meal',
        text('name'),
        numIn('calories', 140, 220),
        equals('meal_type', 'snack'),
      ),
    ],
  },

  // --- add_task (3) ---
  {
    id: 'task-hoy',
    category: 'add_task',
    prompt: 'Añade a mis tareas de hoy llamar al dentista',
    expected: [action('add_task', matches('title', /dentista/i), equals('deadline', '2026-12-24'))],
  },
  {
    id: 'task-prioridad-alta',
    category: 'add_task',
    prompt: 'Crea una tarea urgente para revisar el contrato del piso, prioridad alta',
    expected: [action('add_task', matches('title', /contrato|piso/i), equals('priority', 'high'))],
  },
  {
    id: 'task-con-fecha',
    category: 'add_task',
    prompt: 'Ponme una tarea para el 28 de diciembre: renovar el DNI',
    expected: [action('add_task', matches('title', /renovar|DNI/i), equals('deadline', '2026-12-28'))],
  },

  // --- create_project (2) ---
  {
    id: 'project-reforma',
    category: 'create_project',
    prompt: 'Crea un proyecto llamado Reforma cocina con el resumen Pensar diseño y presupuesto',
    expected: [
      action('create_project', matches('title', /reforma\s+cocina/i), text('summary')),
    ],
  },
  {
    id: 'project-mudanza',
    category: 'create_project',
    prompt: 'Crea un proyecto nuevo para organizar la mudanza a Valencia',
    expected: [action('create_project', matches('title', /mudanza|valencia/i))],
  },

  // --- add_project_item (2) ---
  {
    id: 'project-item-doc',
    category: 'add_project_item',
    prompt:
      'Añade un documento al proyecto Beacon App con el checklist: revisar el diseño, probar la sincronización y publicar la versión',
    expected: [
      action(
        'add_project_item',
        equals('project_id', 'proj-1'),
        equals('kind', 'doc'),
        text('title'),
        matches('content', /\[\s*\]/),
        matches('content', /revisar/i),
        matches('content', /sincroniz/i),
        matches('content', /publicar/i),
      ),
    ],
  },
  {
    id: 'project-item-link',
    category: 'add_project_item',
    prompt: 'Guarda este enlace en el proyecto Viaje Japón: https://example.com/vuelos-madrid-tokio',
    expected: [
      action(
        'add_project_item',
        equals('project_id', 'proj-2'),
        equals('kind', 'link'),
        text('title'),
        matches('url', /^https?:\/\/example\.com\/vuelos-madrid-tokio\/?$/i),
      ),
    ],
  },

  // --- complete_habit (4) ---
  {
    id: 'habit-meditar',
    category: 'complete_habit',
    prompt: 'He meditado mis 10 minutos de hoy',
    expected: [action('complete_habit', habitIs('hab-1', /meditar/i))],
  },
  {
    id: 'habit-leer',
    category: 'complete_habit',
    prompt: 'Marca como hecho el hábito de leer 20 páginas',
    expected: [action('complete_habit', habitIs('hab-2', /leer/i))],
  },
  {
    id: 'habit-caminar',
    category: 'complete_habit',
    prompt: 'Ya he caminado los 8000 pasos de hoy',
    expected: [action('complete_habit', habitIs('hab-4', /caminar|pasos/i))],
  },
  {
    id: 'habit-nombre-aproximado',
    category: 'complete_habit',
    prompt: 'Completa el hábito de tomar creatina',
    expected: [action('complete_habit', habitIs('hab-3', /creatina/i))],
  },

  // --- log_workout_set (4) ---
  {
    id: 'workout-press-banca',
    category: 'log_workout_set',
    prompt: 'He hecho una serie de press banca con 8 repeticiones y 80 kilos',
    expected: [
      action(
        'log_workout_set',
        matches('exercise_name', /press\s+banca/i),
        equals('reps', 8),
        numIn('weight_kg', 79.5, 80.5),
      ),
    ],
  },
  {
    id: 'workout-press-militar',
    category: 'log_workout_set',
    prompt: 'Apunta press militar, 10 repeticiones con 45 kg',
    expected: [
      action(
        'log_workout_set',
        matches('exercise_name', /press\s+militar/i),
        equals('reps', 10),
        numIn('weight_kg', 44.5, 45.5),
      ),
    ],
  },
  {
    id: 'workout-dominadas-sin-peso',
    category: 'log_workout_set',
    prompt: 'He hecho dominadas sin peso, 12 repeticiones',
    expected: [
      action(
        'log_workout_set',
        matches('exercise_name', /dominadas/i),
        equals('reps', 12),
        absentOrZero('weight_kg'),
      ),
    ],
  },
  {
    id: 'workout-sentadilla-nueva',
    category: 'log_workout_set',
    prompt: 'Registra una serie de sentadilla con 5 repeticiones y 100 kilos',
    expected: [
      action(
        'log_workout_set',
        matches('exercise_name', /sentadilla/i),
        equals('reps', 5),
        numIn('weight_kg', 99.5, 100.5),
      ),
    ],
  },

  // --- multi_action (2) ---
  {
    id: 'multi-serie-agua',
    category: 'multi_action',
    prompt:
      'He hecho una serie de press banca a 8 repeticiones con 80 kilos y además he bebido medio litro de agua',
    expected: [
      action(
        'log_workout_set',
        matches('exercise_name', /press\s+banca/i),
        equals('reps', 8),
        numIn('weight_kg', 79.5, 80.5),
      ),
      action('log_water', numIn('ml', 450, 550)),
    ],
  },
  {
    id: 'multi-habito-tarea',
    category: 'multi_action',
    prompt: 'Marca el hábito de meditar como hecho y añade una tarea para hoy: comprar regalos de Navidad',
    expected: [
      action('complete_habit', habitIs('hab-1', /meditar/i)),
      action('add_task', matches('title', /regalos|navidad/i), equals('deadline', '2026-12-24')),
    ],
  },

  // --- query_only / advice (2) ---
  {
    id: 'query-agua',
    category: 'query_only',
    prompt: '¿Cuánta agua he bebido hoy?',
    expected: [],
  },
  {
    id: 'query-consejo-cena',
    category: 'query_only',
    prompt: '¿Qué me recomiendas cenar para llegar a la proteína de hoy?',
    expected: [],
  },
];

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function printUsage(stream = process.stdout) {
  stream.write(
    [
      'Uso: node scripts/eval-beacon-ai.mjs [--dry-run] [--model=<modelo>]',
      '',
      'Evalúa el prompt y la extracción de acciones de Beacon AI contra 25 casos en español.',
      '',
      'Variables de entorno:',
      '  GEMINI_API_KEY   Obligatoria para la evaluación real (no se necesita con --dry-run).',
      '  GEMINI_MODEL     Modelo de Gemini (por defecto: gemini-2.5-flash).',
      '',
      'Opciones:',
      '  --dry-run        Valida prompt, contexto y dataset sin llamar a la API.',
      '  --model=<id>     Sobrescribe GEMINI_MODEL.',
      '  -h, --help       Muestra esta ayuda.',
      '',
      'Ejemplo en PowerShell:',
      '  $env:GEMINI_API_KEY="tu-clave"; npm run eval:ai',
      '',
    ].join('\n'),
  );
}

export function parseArgs(argv) {
  const options = {
    dryRun: false,
    help: false,
    model: (process.env.GEMINI_MODEL || '').trim() || DEFAULT_MODEL,
    error: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '-h' || arg === '--help') options.help = true;
    else if (arg.startsWith('--model=')) options.model = arg.slice('--model='.length).trim();
    else if (arg === '--model') {
      options.model = (argv[i + 1] || '').trim();
      i += 1;
    } else {
      options.error = `Opción no reconocida: ${arg}`;
      return options;
    }
  }
  return options;
}

// ---------------------------------------------------------------------------
// Dry-run validation
// ---------------------------------------------------------------------------

function getSchemaActionTypes() {
  const values = RESPONSE_SCHEMA?.properties?.actions?.items?.properties?.type?.enum;
  return Array.isArray(values) ? values.filter((value) => typeof value === 'string') : [];
}

export function validateDataset() {
  const errors = [];
  const stats = {
    categories: {},
    totalExpectedActions: 0,
    totalAsserts: 0,
  };

  if (typeof SYSTEM_INSTRUCTION !== 'string' || !SYSTEM_INSTRUCTION.trim()) {
    errors.push('SYSTEM_INSTRUCTION está vacío o no es una cadena');
  }
  const schemaTypes = getSchemaActionTypes();
  if (schemaTypes.length === 0) {
    errors.push('RESPONSE_SCHEMA no define el enum de tipos de acción');
  }
  const required = Array.isArray(RESPONSE_SCHEMA?.required) ? RESPONSE_SCHEMA.required : [];
  if (!required.includes('reply') || !required.includes('actions')) {
    errors.push('RESPONSE_SCHEMA.required debe incluir "reply" y "actions"');
  }

  const ctx = MOCK_CONTEXT;
  if (!ctx || typeof ctx !== 'object') {
    errors.push('MOCK_CONTEXT no es un objeto válido');
  } else {
    if (typeof ctx.today !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ctx.today)) {
      errors.push('MOCK_CONTEXT.today debe tener formato yyyy-mm-dd');
    }
    for (const key of ['water_ml', 'calories_today', 'protein_today_g']) {
      if (typeof ctx[key] !== 'number' || !Number.isFinite(ctx[key])) {
        errors.push(`MOCK_CONTEXT.${key} debe ser un número`);
      }
    }
    if (!Array.isArray(ctx.habits) || ctx.habits.length !== 4) {
      errors.push('MOCK_CONTEXT.habits debe contener 4 hábitos');
    } else {
      ctx.habits.forEach((habit, index) => {
        if (!habit || typeof habit.id !== 'string' || typeof habit.name !== 'string' || typeof habit.completed_today !== 'boolean') {
          errors.push(`MOCK_CONTEXT.habits[${index}] debe tener id, name y completed_today`);
        }
      });
    }
    if (!ctx.active_workout || typeof ctx.active_workout !== 'object') {
      errors.push('MOCK_CONTEXT.active_workout es obligatorio');
    } else {
      if (!Array.isArray(ctx.active_workout.exercises) || ctx.active_workout.exercises.length !== 2) {
        errors.push('MOCK_CONTEXT.active_workout.exercises debe contener 2 ejercicios');
      }
      for (const key of ['id', 'name']) {
        if (typeof ctx.active_workout[key] !== 'string') {
          errors.push(`MOCK_CONTEXT.active_workout.${key} debe ser texto`);
        }
      }
    }
    if (!Array.isArray(ctx.open_tasks) || ctx.open_tasks.length !== 2) {
      errors.push('MOCK_CONTEXT.open_tasks debe contener 2 tareas');
    }
    if (!Array.isArray(ctx.projects) || ctx.projects.length !== 2) {
      errors.push('MOCK_CONTEXT.projects debe contener 2 proyectos');
    }
  }

  if (!Array.isArray(TEST_CASES) || TEST_CASES.length !== 25) {
    errors.push(`Se esperaban 25 casos de prueba y hay ${Array.isArray(TEST_CASES) ? TEST_CASES.length : 0}`);
  }

  const ids = new Set();
  const coveredTypes = new Set();
  let queryCases = 0;

  for (const [index, testCase] of TEST_CASES.entries()) {
    const tag = `caso #${index + 1}${testCase?.id ? ` (${testCase.id})` : ''}`;
    if (!testCase || typeof testCase !== 'object') {
      errors.push(`${tag}: definición inválida`);
      continue;
    }
    if (typeof testCase.id !== 'string' || !testCase.id.trim()) {
      errors.push(`${tag}: falta el id`);
    } else if (ids.has(testCase.id)) {
      errors.push(`${tag}: id duplicado "${testCase.id}"`);
    } else {
      ids.add(testCase.id);
    }
    if (typeof testCase.category !== 'string' || !testCase.category.trim()) {
      errors.push(`${tag}: falta la categoría`);
    }
    if (typeof testCase.prompt !== 'string' || !testCase.prompt.trim()) {
      errors.push(`${tag}: el prompt está vacío`);
    }
    if (!Array.isArray(testCase.expected)) {
      errors.push(`${tag}: expected debe ser un array`);
      continue;
    }
    stats.categories[testCase.category] = (stats.categories[testCase.category] ?? 0) + 1;
    if (testCase.expected.length === 0) queryCases += 1;

    testCase.expected.forEach((expectedAction, actionIndex) => {
      if (!expectedAction || typeof expectedAction !== 'object' || typeof expectedAction.type !== 'string') {
        errors.push(`${tag}: acción esperada #${actionIndex + 1} sin type`);
        return;
      }
      if (schemaTypes.length > 0 && !schemaTypes.includes(expectedAction.type)) {
        errors.push(`${tag}: el tipo "${expectedAction.type}" no existe en RESPONSE_SCHEMA`);
      }
      if (!Array.isArray(expectedAction.asserts)) {
        errors.push(`${tag}: la acción "${expectedAction.type}" no tiene lista de asserts`);
        return;
      }
      expectedAction.asserts.forEach((assertion, assertionIndex) => {
        if (!assertion || typeof assertion.test !== 'function' || typeof assertion.label !== 'string') {
          errors.push(`${tag}: assert #${assertionIndex + 1} de "${expectedAction.type}" inválido`);
        }
      });
      coveredTypes.add(expectedAction.type);
      stats.totalExpectedActions += 1;
      stats.totalAsserts += expectedAction.asserts.length;
    });
  }

  for (const type of schemaTypes) {
    if (!coveredTypes.has(type)) {
      errors.push(`Ningún caso espera una acción de tipo "${type}"`);
    }
  }
  if (queryCases === 0) {
    errors.push('Faltan casos de solo consulta con expected: []');
  }

  return { errors, stats, schemaTypes, queryCases };
}

// ---------------------------------------------------------------------------
// Gemini REST call
// ---------------------------------------------------------------------------

class FatalApiError extends Error {}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The REST API expects OpenAPI type names in uppercase (OBJECT, STRING, ...).
// Normalize a copy so the shared prompt.mjs schema stays untouched.
function toRestSchema(node) {
  if (Array.isArray(node)) return node.map(toRestSchema);
  if (!node || typeof node !== 'object') return node;
  const result = {};
  for (const [key, value] of Object.entries(node)) {
    if (key === 'type' && typeof value === 'string') {
      result[key] = value.toUpperCase();
    } else {
      result[key] = toRestSchema(value);
    }
  }
  return result;
}

export async function callGemini({ apiKey, model, prompt }) {
  const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const payload = {
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
    contents: [
      {
        role: 'user',
        parts: [{ text: `${prompt}\n\n[Contexto actual de Beacon]\n${JSON.stringify(MOCK_CONTEXT)}` }],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: toRestSchema(RESPONSE_SCHEMA),
    },
  };

  let lastError = null;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const bodyText = await response.text();
      let body = null;
      try {
        body = bodyText ? JSON.parse(bodyText) : null;
      } catch {
        body = null;
      }

      if (!response.ok) {
        const message = body?.error?.message || bodyText.slice(0, 300) || `HTTP ${response.status}`;
        const retryable = response.status === 429 || response.status >= 500;
        if (retryable && attempt < MAX_RETRIES) {
          lastError = new Error(`Gemini respondió ${response.status}: ${message}`);
          await sleep(RETRY_BASE_MS * (attempt + 1) * (attempt + 1));
          continue;
        }
        const errorMessage = `Gemini respondió ${response.status}: ${message}`;
        if (response.status >= 400 && response.status < 500 && response.status !== 429) {
          throw new FatalApiError(errorMessage);
        }
        throw new Error(errorMessage);
      }

      const blockReason = body?.promptFeedback?.blockReason;
      if (blockReason) {
        throw new FatalApiError(`Gemini bloqueó la petición (${blockReason})`);
      }

      const candidate = body?.candidates?.[0];
      const rawText = (candidate?.content?.parts ?? [])
        .filter((part) => part && part.thought !== true && typeof part.text === 'string')
        .map((part) => part.text)
        .join('');
      if (!rawText.trim()) {
        throw new Error(
          `Respuesta vacía de Gemini (finishReason: ${candidate?.finishReason ?? 'desconocido'})`,
        );
      }
      return rawText;
    } catch (error) {
      if (error instanceof FatalApiError) throw error;
      lastError = error;
      if (attempt === MAX_RETRIES) break;
      await sleep(RETRY_BASE_MS * (attempt + 1) * (attempt + 1));
    }
  }
  throw lastError ?? new Error('Error desconocido al llamar a Gemini');
}

export function parseModelJson(rawText) {
  const cleaned = String(rawText ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (error) {
    throw new Error(`JSON inválido en la respuesta: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('La respuesta de Gemini no es un objeto JSON');
  }
  return {
    reply: typeof parsed.reply === 'string' ? parsed.reply : '',
    actions: Array.isArray(parsed.actions) ? parsed.actions : [],
  };
}

// ---------------------------------------------------------------------------
// Evaluation
// ---------------------------------------------------------------------------

export function evaluateResult(testCase, actualActions, reply = '') {
  const expected = testCase.expected;
  const usedActualIndexes = new Set();

  const pairs = expected.map((expectedAction) => {
    const index = actualActions.findIndex(
      (item, actualIndex) =>
        !usedActualIndexes.has(actualIndex) && item && item.type === expectedAction.type,
    );
    if (index >= 0) {
      usedActualIndexes.add(index);
      return { expectedAction, actualAction: actualActions[index] };
    }
    return { expectedAction, actualAction: null };
  });

  const extras = actualActions.filter((_, index) => !usedActualIndexes.has(index));
  const assertResults = [];

  for (const { expectedAction, actualAction } of pairs) {
    if (!actualAction) {
      for (const assertion of expectedAction.asserts) {
        assertResults.push({
          passed: false,
          label: assertion.label,
          field: assertion.field,
          actualValue: undefined,
          hasActual: false,
          reason: `falta la acción ${expectedAction.type}`,
        });
      }
      continue;
    }
    for (const assertion of expectedAction.asserts) {
      let passed = false;
      let reason = '';
      try {
        const outcome = assertion.test(actualAction);
        if (outcome === true) passed = true;
        else if (typeof outcome === 'string') reason = outcome;
      } catch (error) {
        reason = error instanceof Error ? error.message : String(error);
      }
      assertResults.push({
        passed,
        label: assertion.label,
        field: assertion.field,
        actualValue: assertion.field ? actualAction[assertion.field] : undefined,
        hasActual: true,
        reason,
      });
    }
  }

  const tp = pairs.filter((pair) => pair.actualAction !== null).length;
  const fn = pairs.length - tp;
  const fp = extras.length;
  const typesExact = fn === 0 && fp === 0;
  const fieldsPassed = assertResults.filter((item) => item.passed).length;
  const fieldsTotal = assertResults.length;

  return {
    passed: typesExact && fieldsPassed === fieldsTotal,
    tp,
    fp,
    fn,
    typesExact,
    fieldsPassed,
    fieldsTotal,
    assertResults,
    expectedTypes: expected.map((item) => item.type),
    actualTypes: actualActions.map((item) =>
      item && typeof item === 'object' ? (typeof item.type === 'string' ? item.type : '?') : typeof item,
    ),
    actualActions,
    reply,
  };
}

function createErrorResult(testCase, message) {
  return {
    passed: false,
    error: message,
    tp: 0,
    fp: 0,
    fn: testCase.expected.length,
    typesExact: false,
    fieldsPassed: 0,
    fieldsTotal: testCase.expected.reduce((sum, item) => sum + item.asserts.length, 0),
    assertResults: [],
    expectedTypes: testCase.expected.map((item) => item.type),
    actualTypes: [],
    actualActions: [],
    reply: '',
  };
}

// ---------------------------------------------------------------------------
// Reporting
// ---------------------------------------------------------------------------

function renderTable(headers, rows, aligns = []) {
  const widthOf = (value) => String(value).length;
  const widths = headers.map((header, column) =>
    Math.max(widthOf(header), ...rows.map((row) => widthOf(row[column]))),
  );
  const formatRow = (cells) =>
    cells
      .map((cell, column) => {
        const value = String(cell);
        return aligns[column] === 'right' ? value.padStart(widths[column]) : value.padEnd(widths[column]);
      })
      .join('  ')
      .trimEnd();
  const divider = widths.map((width) => '-'.repeat(width)).join('  ');
  return [formatRow(headers), divider, ...rows.map(formatRow)].join('\n');
}

function printProgressLine(index, total, testCase, result) {
  const status = result.passed ? 'OK   ' : 'FALLO';
  const typeCell = result.typesExact
    ? `${result.tp}/${result.expectedTypes.length}`
    : `TP ${result.tp}/${result.expectedTypes.length} FP ${result.fp} FN ${result.fn}`;
  const fieldCell = `${result.fieldsPassed}/${result.fieldsTotal}`;
  console.log(
    `[${String(index + 1).padStart(2)}/${total}] ${status} ${testCase.id.padEnd(24)} ${testCase.category.padEnd(17)} tipos ${typeCell.padEnd(16)} campos ${fieldCell}`,
  );
}

function formatFailure(position, testCase, result) {
  const lines = [`${position}. [${testCase.id}] (${testCase.category}) "${testCase.prompt}"`];
  if (result.error) {
    lines.push(`   Error: ${result.error}`);
    return lines.join('\n');
  }
  if (!result.typesExact) {
    lines.push(
      `   Tipos esperados: [${result.expectedTypes.join(', ')}] | recibidos: [${result.actualTypes.join(', ')}]`,
    );
  }
  for (const assertion of result.assertResults.filter((item) => !item.passed)) {
    const received =
      assertion.field && assertion.hasActual
        ? ` | recibido: ${assertion.actualValue === undefined ? 'ausente' : JSON.stringify(assertion.actualValue)}`
        : '';
    const reason = assertion.reason ? ` (${assertion.reason})` : '';
    lines.push(`   - ${assertion.label}${received}${reason}`);
  }
  lines.push(`   Acciones recibidas: ${JSON.stringify(result.actualActions)}`);
  return lines.join('\n');
}

function printDryRun(validation) {
  const { errors, stats, schemaTypes, queryCases } = validation;
  const promptChars = typeof SYSTEM_INSTRUCTION === 'string' ? SYSTEM_INSTRUCTION.length : 0;
  const habitsCount = Array.isArray(MOCK_CONTEXT.habits) ? MOCK_CONTEXT.habits.length : 0;
  const exercisesCount = Array.isArray(MOCK_CONTEXT.active_workout?.exercises)
    ? MOCK_CONTEXT.active_workout.exercises.length
    : 0;
  const tasksCount = Array.isArray(MOCK_CONTEXT.open_tasks) ? MOCK_CONTEXT.open_tasks.length : 0;
  const projectsCount = Array.isArray(MOCK_CONTEXT.projects) ? MOCK_CONTEXT.projects.length : 0;

  console.log('Beacon AI - evaluación (dry-run, sin llamadas a la API)');
  console.log('');
  console.log(
    `Prompt compartido: SYSTEM_INSTRUCTION ${promptChars} caracteres | RESPONSE_SCHEMA ${schemaTypes.length} tipos de acción`,
  );
  console.log(`Tipos en el esquema: ${schemaTypes.join(', ') || '(ninguno)'}`);
  console.log(
    `Contexto simulado: hoy ${MOCK_CONTEXT.today} | ${habitsCount} hábitos | ${exercisesCount} ejercicios activos | ${tasksCount} tareas abiertas | ${projectsCount} proyectos`,
  );
  console.log(
    `Dataset: ${TEST_CASES.length} casos (${queryCases} de solo consulta) | ${stats.totalExpectedActions} acciones esperadas | ${stats.totalAsserts} comprobaciones de campo`,
  );
  console.log('');
  console.log(
    renderTable(
      ['Categoría', 'Casos'],
      Object.entries(stats.categories).map(([category, count]) => [category, String(count)]),
      ['left', 'right'],
    ),
  );
  console.log('');
  if (errors.length > 0) {
    console.error(`Dry-run FALLIDO (${errors.length} errores):`);
    for (const error of errors) console.error(`  - ${error}`);
    return;
  }
  console.log('Dry-run OK: prompt, contexto y dataset válidos.');
}

export function printReport(results) {
  const totalCases = results.length;
  const passedCases = results.filter(({ result }) => result.passed).length;
  const failedCases = totalCases - passedCases;
  const totals = results.reduce(
    (acc, { result }) => {
      acc.tp += result.tp;
      acc.fp += result.fp;
      acc.fn += result.fn;
      acc.fieldsPassed += result.fieldsPassed;
      acc.fieldsTotal += result.fieldsTotal;
      return acc;
    },
    { tp: 0, fp: 0, fn: 0, fieldsPassed: 0, fieldsTotal: 0 },
  );

  const caseRate = totalCases > 0 ? passedCases / totalCases : 0;
  const typePrecision = totals.tp + totals.fp > 0 ? totals.tp / (totals.tp + totals.fp) : 1;
  const typeRecall = totals.tp + totals.fn > 0 ? totals.tp / (totals.tp + totals.fn) : 1;
  const fieldAccuracy = totals.fieldsTotal > 0 ? totals.fieldsPassed / totals.fieldsTotal : 1;

  const categories = new Map();
  for (const { testCase, result } of results) {
    const row = categories.get(testCase.category) ?? {
      cases: 0,
      passed: 0,
      fieldsPassed: 0,
      fieldsTotal: 0,
    };
    row.cases += 1;
    if (result.passed) row.passed += 1;
    row.fieldsPassed += result.fieldsPassed;
    row.fieldsTotal += result.fieldsTotal;
    categories.set(testCase.category, row);
  }

  const pct = (value) => `${(value * 100).toFixed(1)} %`;
  const passedThreshold = caseRate >= PASS_THRESHOLD;

  console.log('');
  console.log('Resumen por categoría');
  console.log(
    renderTable(
      ['Categoría', 'Casos', 'Superados', 'Fallidos', 'Campos'],
      [...categories.entries()].map(([category, row]) => [
        category,
        String(row.cases),
        String(row.passed),
        String(row.cases - row.passed),
        `${row.fieldsPassed}/${row.fieldsTotal}`,
      ]),
      ['left', 'right', 'right', 'right', 'right'],
    ),
  );

  console.log('');
  console.log('Resumen global');
  console.log(
    renderTable(
      ['Métrica', 'Valor'],
      [
        ['Casos totales', String(totalCases)],
        ['Superados', `${passedCases} (${pct(caseRate)})`],
        ['Fallidos', String(failedCases)],
        ['Precisión de tipos (precision)', `${pct(typePrecision)} (TP=${totals.tp}, FP=${totals.fp})`],
        ['Recall de tipos (recall)', `${pct(typeRecall)} (TP=${totals.tp}, FN=${totals.fn})`],
        [
          'Precisión de campos (field accuracy)',
          `${pct(fieldAccuracy)} (${totals.fieldsPassed}/${totals.fieldsTotal})`,
        ],
        [`Umbral de salida (${pct(PASS_THRESHOLD)})`, passedThreshold ? 'CUMPLE' : 'NO CUMPLE'],
      ],
      ['left', 'left'],
    ),
  );

  const failures = results.filter(({ result }) => !result.passed);
  if (failures.length > 0) {
    console.log('');
    console.log(`Fallos (${failures.length}):`);
    failures.forEach(({ testCase, result }, index) => {
      console.log(formatFailure(index + 1, testCase, result));
    });
  } else {
    console.log('');
    console.log('Todos los casos han superado la evaluación.');
  }

  return passedThreshold ? 0 : 1;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.error) {
    console.error(`Error: ${options.error}\n`);
    printUsage(process.stderr);
    return 1;
  }
  if (options.help) {
    printUsage();
    return 0;
  }
  if (!MODEL_RE.test(options.model)) {
    console.error(`Error: modelo inválido "${options.model}". Usa un ID como ${DEFAULT_MODEL}.`);
    return 1;
  }

  const validation = validateDataset();

  if (options.dryRun) {
    printDryRun(validation);
    return validation.errors.length === 0 ? 0 : 1;
  }

  if (validation.errors.length > 0) {
    console.error('El dataset o el prompt compartido no son válidos:');
    for (const error of validation.errors) console.error(`  - ${error}`);
    console.error('Ejecuta con --dry-run para ver el detalle.');
    return 1;
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    console.error('Error: falta la variable de entorno GEMINI_API_KEY.\n');
    printUsage(process.stderr);
    return 1;
  }

  console.log('Beacon AI - evaluación de prompt y acciones');
  console.log(
    `Modelo: ${options.model}  |  Casos: ${TEST_CASES.length}  |  Umbral: ${(PASS_THRESHOLD * 100).toFixed(0)} %`,
  );
  console.log('');

  const results = [];
  for (let index = 0; index < TEST_CASES.length; index += 1) {
    const testCase = TEST_CASES[index];
    let result;
    try {
      const rawText = await callGemini({ apiKey, model: options.model, prompt: testCase.prompt });
      const parsed = parseModelJson(rawText);
      result = evaluateResult(testCase, parsed.actions, parsed.reply);
    } catch (error) {
      if (error instanceof FatalApiError) {
        console.error(`\nError fatal de la API: ${error.message}`);
        return 1;
      }
      result = createErrorResult(testCase, error instanceof Error ? error.message : String(error));
    }
    results.push({ testCase, result });
    printProgressLine(index, TEST_CASES.length, testCase, result);
  }

  return printReport(results);
}

const isDirectRun = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      console.error(`Error inesperado: ${error instanceof Error ? error.stack || error.message : String(error)}`);
      process.exitCode = 1;
    });
}
