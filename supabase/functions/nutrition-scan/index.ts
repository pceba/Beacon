// Edge Function: nutrition-scan
// Analiza una foto de etiqueta nutricional usando Gemini 4 Hydrogen (Interactions API v1).
// Clave solo en servidor (`supabase secrets set GEMINI_API_KEY=...`).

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

const PROMPT = [
  'Lee esta etiqueta nutricional (habitualmente en español o inglés).',
  'Usa siempre los valores por 100 g (o 100 ml). Si solo aparecen por ración, conviértelos a por 100 g.',
  'Las calorías deben estar en kcal (no kJ). Si algún campo no es legible, pon 0.',
].join(' ');

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string', description: 'Nombre corto del producto o Producto escaneado' },
    serving_g: { type: 'number', description: 'Tamaño de ración habitual en gramos (por defecto 100)' },
    per_100g: {
      type: 'object',
      properties: {
        calories: { type: 'number' },
        protein_g: { type: 'number' },
        carbs_g: { type: 'number' },
        fat_g: { type: 'number' },
      },
      required: ['calories', 'protein_g', 'carbs_g', 'fat_g'],
    },
  },
  required: ['name', 'serving_g', 'per_100g'],
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== 'POST') return json(405, { ok: false, error: 'Method not allowed' });

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    return json(503, { ok: false, error: 'Falta configurar GEMINI_API_KEY en los secretos de Supabase.' });
  }

  let body: { imageBase64?: string; mimeType?: string };
  try {
    body = await request.json();
  } catch {
    return json(400, { ok: false, error: 'JSON no válido' });
  }

  const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.replace(/^data:[^;]+;base64,/, '') : '';
  const mimeType = typeof body.mimeType === 'string' && body.mimeType.startsWith('image/') ? body.mimeType : 'image/jpeg';
  if (!imageBase64 || imageBase64.length > 8_000_000) {
    return json(400, { ok: false, error: 'Imagen vacía o demasiado grande' });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      store: false,
      input: [
        { type: 'text', text: PROMPT },
        { type: 'image', data: imageBase64, mime_type: mimeType },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: RESPONSE_SCHEMA,
      },
    });

    const rawText = String(interaction.output_text ?? '');
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    const p100 = parsed?.per_100g ?? {};
    return json(200, {
      ok: true,
      data: {
        name: typeof parsed?.name === 'string' && parsed.name.trim() ? parsed.name.trim().slice(0, 60) : 'Producto escaneado',
        serving_g: Number.isFinite(Number(parsed?.serving_g)) && Number(parsed?.serving_g) > 0 ? Number(parsed?.serving_g) : 100,
        per_100g: {
          calories: Math.max(0, Number(p100.calories) || 0),
          protein_g: Math.max(0, Number(p100.protein_g) || 0),
          carbs_g: Math.max(0, Number(p100.carbs_g) || 0),
          fat_g: Math.max(0, Number(p100.fat_g) || 0),
        },
      },
    });
  } catch (error) {
    return json(500, { ok: false, error: error instanceof Error ? error.message : 'No se pudo leer la etiqueta' });
  }
});
