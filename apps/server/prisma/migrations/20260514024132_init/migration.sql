-- CreateTable
CREATE TABLE "Allergen" (
    "code" TEXT NOT NULL PRIMARY KEY,
    "name_cn" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "severity_default" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Dish" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name_cn" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "cuisine" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "DishAlias" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dishId" TEXT NOT NULL,
    "alias" TEXT NOT NULL,
    CONSTRAINT "DishAlias_dishId_fkey" FOREIGN KEY ("dishId") REFERENCES "Dish" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Ingredient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name_cn" TEXT NOT NULL,
    "name_en" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "DishIngredient" (
    "dishId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "is_allergen" BOOLEAN NOT NULL,
    "allergenCode" TEXT,

    PRIMARY KEY ("dishId", "ingredientId"),
    CONSTRAINT "DishIngredient_dishId_fkey" FOREIGN KEY ("dishId") REFERENCES "Dish" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DishIngredient_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "Ingredient" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DishIngredient_allergenCode_fkey" FOREIGN KEY ("allergenCode") REFERENCES "Allergen" ("code") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RestaurantCache" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "amap_poi_id" TEXT NOT NULL,
    "name_cn" TEXT NOT NULL,
    "name_en" TEXT,
    "address" TEXT NOT NULL,
    "lat" REAL NOT NULL,
    "lng" REAL NOT NULL,
    "business_hours" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'amap',
    "last_seen_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "RestaurantPopularDish" (
    "restaurantId" TEXT NOT NULL,
    "dishId" TEXT NOT NULL,

    PRIMARY KEY ("restaurantId", "dishId"),
    CONSTRAINT "RestaurantPopularDish_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "RestaurantCache" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RestaurantPopularDish_dishId_fkey" FOREIGN KEY ("dishId") REFERENCES "Dish" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TranslationCache" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "source_text_hash" TEXT NOT NULL,
    "source_lang" TEXT NOT NULL,
    "target_lang" TEXT NOT NULL,
    "translated_text" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "RecognitionSession" (
    "request_id" TEXT NOT NULL PRIMARY KEY,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source" TEXT NOT NULL,
    "processing_time_ms" INTEGER NOT NULL,
    "dishId" TEXT,
    "is_safe" BOOLEAN NOT NULL,
    CONSTRAINT "RecognitionSession_dishId_fkey" FOREIGN KEY ("dishId") REFERENCES "Dish" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RecognitionDetectedAllergen" (
    "requestId" TEXT NOT NULL,
    "allergenCode" TEXT NOT NULL,

    PRIMARY KEY ("requestId", "allergenCode"),
    CONSTRAINT "RecognitionDetectedAllergen_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "RecognitionSession" ("request_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RecognitionDetectedAllergen_allergenCode_fkey" FOREIGN KEY ("allergenCode") REFERENCES "Allergen" ("code") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "UsageCounter" (
    "key" TEXT NOT NULL,
    "period_type" TEXT NOT NULL,
    "value_int" INTEGER NOT NULL,

    PRIMARY KEY ("key", "period_type")
);

-- CreateIndex
CREATE UNIQUE INDEX "DishAlias_dishId_alias_key" ON "DishAlias"("dishId", "alias");

-- CreateIndex
CREATE UNIQUE INDEX "RestaurantCache_amap_poi_id_key" ON "RestaurantCache"("amap_poi_id");

-- CreateIndex
CREATE UNIQUE INDEX "TranslationCache_source_text_hash_source_lang_target_lang_key" ON "TranslationCache"("source_text_hash", "source_lang", "target_lang");
