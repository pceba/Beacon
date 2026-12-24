// Edge Function: beacon-ai
// Asistente Gemini integrado en Beacon usando Interactions API (v1) y los últimos modelos Gemini 4.
// Devuelve respuestas en español + acciones estructuradas que la app ejecuta en local/Supabase.

import { GoogleGenAI } from 'npm:@google/genai@^3.5.0';
import { SYSTEM_INSTRUCTION, RESPONSE_SCHEMA } from './prompt.mjs';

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
    audioBase64?: string | null;
    audioMimeType?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return json(400, { ok: false, error: 'JSON no válido' });
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.replace(/^data:[^;]+;base64,/, '') : '';
  if ((!prompt && !audioBase64) || prompt.length > 8000 || audioBase64.length > 15_000_000) {
    return json(400, { ok: false, error: 'Escribe una consulta válida.' });
  }

  const requestedModel = typeof body.model === 'string' ? body.model.trim() : '';
  const model = MODEL_RE.test(requestedModel) ? requestedModel : DEFAULT_MODEL;
  const effectivePrompt = prompt || 'Escucha el audio del usuario, transcribe brevemente lo que dice en "transcript", respóndele en "reply" y ejecuta las acciones solicitadas en "actions".';
  const contextText = body.context ? `\n\n[Contexto actual de Beacon]\n${JSON.stringify(body.context)}` : '';
  const fullText = `${effectivePrompt}${contextText}`;

  const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.replace(/^data:[^;]+;base64,/, '') : '';
  const mimeType = typeof body.mimeType === 'string' && body.mimeType.startsWith('image/') ? body.mimeType : 'image/jpeg';
  const audioMimeType = typeof body.audioMimeType === 'string' && body.audioMimeType.startsWith('audio/') ? body.audioMimeType : 'audio/mp4';

  try {
    const ai = new GoogleGenAI({ apiKey });
    const input = imageBase64 || audioBase64
      ? [
          { type: 'text' as const, text: fullText },
          ...(imageBase64 ? [{ type: 'image' as const, data: imageBase64, mime_type: mimeType }] : []),
          ...(audioBase64 ? [{ type: 'audio' as const, data: audioBase64, mime_type: audioMimeType }] : []),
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
      transcript: typeof parsed?.transcript === 'string' && parsed.transcript.trim() ? parsed.transcript.trim() : null,
      actions: Array.isArray(parsed?.actions) ? parsed.actions : [],
    });
  } catch (error) {
    return json(500, {
      ok: false,
      error: error instanceof Error ? error.message : 'No se ha podido contactar con Gemini.',
    });
  }
});
