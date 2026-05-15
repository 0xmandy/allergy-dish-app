export type AllergenKey = 'shellfish' | 'soy' | 'nuts' | 'dairy' | 'gluten' | 'peanuts' | 'eggs' | 'seafood'

export const ALLERGEN_META: Record<AllergenKey, { en: string; zh: string; emoji: string }> = {
  nuts: { en: 'Nuts', zh: '坚果', emoji: '🥜' },
  seafood: { en: 'Seafood', zh: '海鲜', emoji: '🐟' },
  dairy: { en: 'Dairy', zh: '乳制品', emoji: '🥛' },
  gluten: { en: 'Gluten', zh: '麸质', emoji: '🌾' },
  eggs: { en: 'Eggs', zh: '鸡蛋', emoji: '🥚' },
  soy: { en: 'Soy', zh: '大豆', emoji: '🫘' },
  shellfish: { en: 'Shellfish', zh: '贝类', emoji: '🦐' },
  peanuts: { en: 'Peanuts', zh: '花生', emoji: '🥜' },
}

export type DietKey = 'vegetarian' | 'vegan' | 'halal' | 'hindu'

export const DIET_META: Record<DietKey, { en: string; zh: string; emoji?: string }> = {
  vegetarian: { en: 'Vegetarian', zh: '素食', emoji: '🌱' },
  vegan: { en: 'Vegan', zh: '纯素', emoji: '🌿' },
  halal: { en: 'Halal', zh: '清真' },
  hindu: { en: 'Hindu', zh: '印度教' },
}

export function formatAllergenLabel(key: AllergenKey) {
  const m = ALLERGEN_META[key]
  return m ? `${m.emoji} ${m.en} · ${m.zh}` : key
}
