import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../constants/supabase';
import { ScannedNutrition } from '../features/nutrition/nutritionScan';

export const scanNutritionLabel = async (imageBase64: string, mimeType = 'image/jpeg'): Promise<ScannedNutrition> => {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/nutrition-scan`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify({ imageBase64, mimeType }),
  });

  const body = (await response.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
    data?: {
      name?: string;
      serving_g?: number;
      per_100g?: { calories?: number; protein_g?: number; carbs_g?: number; fat_g?: number };
    };
  } | null;

  if (!response.ok || !body?.ok || !body.data?.per_100g) {
    throw new Error(body?.error || 'No se ha podido leer la etiqueta. Revisa la conexión o pega el texto.');
  }

  return {
    name: body.data.name || 'Producto escaneado',
    servingG: body.data.serving_g || 100,
    per100g: {
      calories: Number(body.data.per_100g.calories) || 0,
      protein_g: Number(body.data.per_100g.protein_g) || 0,
      carbs_g: Number(body.data.per_100g.carbs_g) || 0,
      fat_g: Number(body.data.per_100g.fat_g) || 0,
    },
  };
};
