import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Seed allergens
  const allergens = [
    { code: 'peanuts', name_cn: '花生', name_en: 'Peanuts', severity_default: 'high' },
    { code: 'tree_nuts', name_cn: '树坚果', name_en: 'Tree nuts', severity_default: 'high' },
    { code: 'sesame', name_cn: '芝麻', name_en: 'Sesame', severity_default: 'high' },
    { code: 'milk', name_cn: '牛奶', name_en: 'Milk', severity_default: 'high' },
    { code: 'eggs', name_cn: '鸡蛋', name_en: 'Eggs', severity_default: 'high' },
    { code: 'fish', name_cn: '鱼', name_en: 'Fish', severity_default: 'high' },
    { code: 'shellfish', name_cn: '贝类/甲壳类', name_en: 'Shellfish', severity_default: 'high' },
    { code: 'soy', name_cn: '大豆', name_en: 'Soy', severity_default: 'medium' },
    { code: 'wheat_gluten', name_cn: '小麦/面筋', name_en: 'Wheat/Gluten', severity_default: 'medium' },
    { code: 'other', name_cn: '其他', name_en: 'Other', severity_default: 'low' },
  ];

  for (const a of allergens) {
    await prisma.allergen.upsert({
      where: { code: a.code },
      update: { name_cn: a.name_cn, name_en: a.name_en, severity_default: a.severity_default },
      create: a,
    });
  }

  // Seed a sample dish: Kung Pao Chicken
  const dishId = 'dish_kungpao';
  await prisma.dish.upsert({
    where: { id: dishId },
    update: { name_cn: '宫保鸡丁', name_en: 'Kung Pao Chicken', cuisine: 'sichuan' },
    create: { id: dishId, name_cn: '宫保鸡丁', name_en: 'Kung Pao Chicken', cuisine: 'sichuan' },
  });

  // Aliases
  const aliases = ['宫保鸡', 'Kung Pao'];
  for (const alias of aliases) {
    await prisma.dishAlias.upsert({
      where: { dishId_alias: { dishId, alias } },
      update: {},
      create: { dishId, alias },
    });
  }

  // Ingredients
  const ingChicken = await prisma.ingredient.upsert({
    where: { id: 'ing_chicken' },
    update: { name_cn: '鸡肉', name_en: 'chicken' },
    create: { id: 'ing_chicken', name_cn: '鸡肉', name_en: 'chicken' },
  });
  const ingPeanuts = await prisma.ingredient.upsert({
    where: { id: 'ing_peanuts' },
    update: { name_cn: '花生', name_en: 'peanuts' },
    create: { id: 'ing_peanuts', name_cn: '花生', name_en: 'peanuts' },
  });
  const ingChili = await prisma.ingredient.upsert({
    where: { id: 'ing_chili' },
    update: { name_cn: '辣椒', name_en: 'chili' },
    create: { id: 'ing_chili', name_cn: '辣椒', name_en: 'chili' },
  });

  // Link dish-ingredients (upsert via create catch)
  await prisma.dishIngredient.upsert({
    where: { dishId_ingredientId: { dishId, ingredientId: ingChicken.id } },
    update: { is_allergen: false, allergenCode: null },
    create: { dishId, ingredientId: ingChicken.id, is_allergen: false, allergenCode: null },
  });
  await prisma.dishIngredient.upsert({
    where: { dishId_ingredientId: { dishId, ingredientId: ingPeanuts.id } },
    update: { is_allergen: true, allergenCode: 'peanuts' },
    create: { dishId, ingredientId: ingPeanuts.id, is_allergen: true, allergenCode: 'peanuts' },
  });
  await prisma.dishIngredient.upsert({
    where: { dishId_ingredientId: { dishId, ingredientId: ingChili.id } },
    update: { is_allergen: false, allergenCode: null },
    create: { dishId, ingredientId: ingChili.id, is_allergen: false, allergenCode: null },
  });

  console.log('Seed completed.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
