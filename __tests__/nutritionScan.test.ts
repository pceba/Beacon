import { extractBase64FromAsset, parseNutritionText, scaleNutrition } from '../features/nutrition/nutritionScan';

describe('nutritionScan', () => {
  it('scales per-100g macros cleanly for any portion in grams', () => {
    const per100g = { calories: 380, protein_g: 12.5, carbs_g: 62, fat_g: 7.4 };
    expect(scaleNutrition(per100g, 50)).toEqual({
      calories: 190,
      protein_g: 6.3,
      carbs_g: 31,
      fat_g: 3.7,
    });
    expect(scaleNutrition(per100g, 150)).toEqual({
      calories: 570,
      protein_g: 18.8,
      carbs_g: 93,
      fat_g: 11.1,
    });
  });

  it('parses Spanish nutrition label text into per-100g values', () => {
    const raw = `
      Copos de Avena Integral
      Información nutricional por 100 g
      Valor energético: 1560 kJ / 372 kcal
      Grasas: 7,1 g
      Hidratos de carbono: 59,5 g
      Proteínas: 13,5 g
    `;
    const parsed = parseNutritionText(raw);
    expect(parsed).toEqual({
      name: 'Copos de Avena Integral',
      servingG: 100,
      per100g: {
        calories: 372,
        protein_g: 13.5,
        carbs_g: 59.5,
        fat_g: 7.1,
      },
    });
  });

  it('returns null when no nutritional figures are present', () => {
    expect(parseNutritionText('Solo texto sin números')).toBeNull();
  });

  it('converts kJ to kcal when only kJ is present and extracts base64 from data URIs', () => {
    const parsed = parseNutritionText('Bebida vegetal\nEnergía: 418 kJ\nProteínas: 3 g');
    expect(parsed?.per100g.calories).toBe(100);
    expect(parsed?.per100g.protein_g).toBe(3);

    expect(extractBase64FromAsset({ base64: 'abc123' })).toBe('abc123');
    expect(extractBase64FromAsset({ uri: 'data:image/jpeg;base64,xyz789' })).toBe('xyz789');
    expect(extractBase64FromAsset({ uri: 'file:///tmp/photo.jpg' })).toBeNull();
  });
});
