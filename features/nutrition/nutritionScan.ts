// Lógica pura para escalar porciones y leer texto de etiquetas nutricionales en español/inglés.

export type NutritionPer100g = {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
};

export type ScannedNutrition = {
  name: string;
  servingG: number;
  per100g: NutritionPer100g;
};

const clampNum = (value: number, max = 10000) => {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(max, value);
};

export const scaleNutrition = (per100g: NutritionPer100g, grams: number): NutritionPer100g => {
  const factor = Math.max(0, grams) / 100;
  return {
    calories: Math.round(clampNum(per100g.calories) * factor),
    protein_g: Math.round(clampNum(per100g.protein_g, 1000) * factor * 10) / 10,
    carbs_g: Math.round(clampNum(per100g.carbs_g, 1000) * factor * 10) / 10,
    fat_g: Math.round(clampNum(per100g.fat_g, 1000) * factor * 10) / 10,
  };
};

const toNum = (raw: string | undefined): number | null => {
  if (!raw) return null;
  const parsed = Number(raw.replace(',', '.'));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};

export const extractBase64FromAsset = (asset: { base64?: string | null; uri?: string | null }): string | null => {
  if (asset.base64 && asset.base64.trim().length > 0) return asset.base64.trim();
  if (asset.uri && asset.uri.startsWith('data:')) {
    const comma = asset.uri.indexOf(',');
    if (comma > 0) return asset.uri.slice(comma + 1).trim();
  }
  return null;
};

// Extrae macros de texto pegado desde etiqueta nutricional (español o inglés, por 100 g).
export const parseNutritionText = (raw: string): ScannedNutrition | null => {
  const clean = raw.replace(/\r/g, '\n').trim();
  if (!clean) return null;

  const kcalMatch =
    clean.match(/(\d+(?:[.,]\d+)?)\s*kcal/i) ??
    clean.match(/(?:calor[ií]as|valor energ[eé]tico|energ[ií]a)[^\d\n]{0,24}(\d+(?:[.,]\d+)?)(?![\d.,]|\s*kj)/i);
  const kjMatch = !kcalMatch ? clean.match(/(\d+(?:[.,]\d+)?)\s*kj/i) : null;
  const proteinMatch = clean.match(/(?:prote[ií]nas?|protein)[^\d\n]{0,20}(\d+(?:[.,]\d+)?)\s*g?/i);
  const carbsMatch = clean.match(/(?:hidratos(?:\s+de\s+carbono)?|carbohidratos?|carbs?|carbohydrate)[^\d\n]{0,20}(\d+(?:[.,]\d+)?)\s*g?/i);
  const fatMatch = clean.match(/(?:grasas?(?:\s+totales)?|l[ií]pidos|fat)[^\d\n]{0,20}(\d+(?:[.,]\d+)?)\s*g?/i);

  const kjVal = toNum(kjMatch?.[1]);
  const calories = toNum(kcalMatch?.[1]) ?? (kjVal != null ? Math.round(kjVal / 4.184) : 0);
  const protein_g = toNum(proteinMatch?.[1]) ?? 0;
  const carbs_g = toNum(carbsMatch?.[1]) ?? 0;
  const fat_g = toNum(fatMatch?.[1]) ?? 0;

  if (calories === 0 && protein_g === 0 && carbs_g === 0 && fat_g === 0) return null;

  const firstLine = clean
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length >= 2 && !/^(informaci[oó]n|valores|por 100|energ[ií]a|grasas|hidratos|prote[ií]nas)/i.test(line));

  return {
    name: firstLine && firstLine.length <= 48 ? firstLine : 'Producto escaneado',
    servingG: 100,
    per100g: { calories, protein_g, carbs_g, fat_g },
  };
};
