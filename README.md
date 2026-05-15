# Allergy Dish App (MVP)

Monorepo for the Hongqiao Ali Center Allergy-Friendly Dish Recognition MVP.

- apps/server: Node.js + Express + TypeScript + Prisma (SQLite)
- apps/web: React + Vite + TypeScript (skeleton)

## Prerequisites
- Node.js 20+
- npm 9+

## Quick start

1) Install deps at repo root

   npm install

2) Prepare server env

   cp apps/server/.env.example apps/server/.env

3) Generate Prisma client and run migration (create SQLite DB)

   npm run -w apps/server prisma:generate
   npm run -w apps/server prisma:migrate

4) (Optional) Seed basic reference data

   npm run -w apps/server prisma:seed

5) Start server (http://localhost:4000)

   npm run -w apps/server dev

6) Start web (http://localhost:5173)

   npm run -w apps/web dev

## Notes
- Image upload is via multipart/form-data on POST /api/dish/recognize (field: image; JSON fields: userAllergens, clientMeta)
- DeepL Free total quota is 1,000,000 characters. We track usage and apply warning (80%) and fallback (95%) thresholds.
- Caches are server-side and shared (translation_cache with LRU; restaurant_cache with soft TTL of 7 days).
# trae-dish-app
