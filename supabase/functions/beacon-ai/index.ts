// Edge Function: beacon-ai
// Asistente Gemini integrado en Beacon usando Interactions API (v1) y los últimos modelos Gemini 4.
// Devuelve respuestas en español + acciones estructuradas que la app ejecuta en local/Supabase.

import { GoogleGenAI } from 'npm:@google/genai@^3.5.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const DEFAULT_MODEL = 'gemini-4-hydrogen';
const MODEL_RE = /^[a-z0-9][a-z0-9._-]{2,64}$/i;

const SYSTEM_INSTRUCTION = [
  'Eres el asistente integrado dentro de Beacon, la app personal de salud, hábitos, entreno, tareas y proyectos de Pablo.',
  'Responde siempre en español natural, directo, sereno y conciso (sin adornos artificiales ni exclamaciones infantiles).',
  'Recibirás un resumen JSON del contexto actual del usuario (su día de hoy y sus proyectos).',
  'Si el usuario te pide registrar agua, anotar una comida, crear tareas diarias, crear un proyecto o añadir documentos/tareas/enlaces a un proyecto, incluye los objetos correspondientes en el array "actions".',
  'Si el usuario solo pregunta, analiza o pide consejo, devuelve "actions": [].',
  'Cuando crees un documento en un proyecto y tenga pasos accionables, usa líneas "- [ ] ..." para que aparezcan como checklist interactiva en Beacon.',
  'No inventes datos que no estén en el contexto.',
].join(' ');

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string', description: 'Respuesta clara y concisa para el usuario en español' },
    actions: {
      type: 'array',
      description: 'Acciones concretas a ejecutar en Beacon (vacío si solo es consulta)',
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: ['log_water', 'log_meal', 'add_task', 'create_project', 'add_project_item'],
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
        },
        required: ['type'],
      },
    },
  },
  required: ['reply', 'actions'],
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== 'POST') return json(405, { ok: false, error: 'Method not allowed' });

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    return json(503, { ok: false, error: 'Falta configurar GEMINI_API_KEY en los secretos de Supabase.' });
  }

  let body: {
    prompt?: string;
    model?: string;
    previousInteractionId?: string | null;
    context?: Record<string, unknown>;
    imageBase64?: string | null;
    mimeType?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return json(400, { ok: false, error: 'JSON no válido' });
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt || prompt.length > 8000) {
    return json(400, { ok: false, error: 'Escribe una consulta válida.' });
  }

  const requestedModel = typeof body.model === 'string' ? body.model.trim() : '';
  const model = MODEL_RE.test(requestedModel) ? requestedModel : DEFAULT_MODEL;
  const contextText = body.context ? `\n\n[Contexto actual de Beacon]\n${JSON.stringify(body.context)}` : '';
  const fullText = `${prompt}${contextText}`;

  const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.replace(/^data:[^;]+;base64,/, '') : '';
  const mimeType = typeof body.mimeType === 'string' && body.mimeType.startsWith('image/') ? body.mimeType : 'image/jpeg';

  try {
    const ai = new GoogleGenAI({ apiKey });
    const input = imageBase64
      ? [
          { type: 'text' as const, text: fullText },
          { type: 'image' as const, data: imageBase64, mime_type: mimeType },
        ]
      : fullText;

    const interaction = await ai.interactions.create({
      model,
      system_instruction: SYSTEM_INSTRUCTION,
      input,
      ...(body.previousInteractionId ? { previous_interaction_id: body.previousInteractionId } : {}),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: RESPONSE_SCHEMA,
      },
    });

    const rawText = String(interaction.output_text ?? '');
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    return json(200, {
      ok: true,
      interactionId: interaction.id ?? null,
      model,
      reply: typeof parsed?.reply === 'string' ? parsed.reply : rawText,
      actions: Array.isArray(parsed?.actions) ? parsed.actions : [],
    });
  } catch (error) {
    return json(500, {
      ok: false,
      error: error instanceof Error ? error.message : 'No se ha podido contactar con Gemini.',
    });
  }
});
