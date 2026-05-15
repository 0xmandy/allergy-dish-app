import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import multer from 'multer';
import sharp from 'sharp';
import { randomUUID, createHash } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';

const app = express();
const prisma = new PrismaClient();
const port = process.env.PORT ? Number(process.env.PORT) : 4000;

app.use(cors());
app.use(helmet());
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

// Multer for multipart/form-data (accept up to 8MB images, memory storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }, // 8MB
  fileFilter: (_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    if (!file.mimetype || !file.mimetype.startsWith('image/')) {
      return cb(new Error('unsupported_mime'))
    }
    cb(null, true)
  },
});

app.get('/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// POST /api/dish/recognize
app.post('/api/dish/recognize', upload.single('image'), async (req: Request, res: Response) => {
  const started = Date.now();
  try {
    const fileAny = (req as any).file as any as { buffer: Buffer } | undefined;
    if (!fileAny) {
      return res.status(400).json({ success: false, error: 'image file is required' });
    }
    // Normalize image: strip metadata, ensure jpeg, resize if necessary
    const processed = await sharp(fileAny.buffer)
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 75, mozjpeg: true })
      .toBuffer();

    // Parse optional fields
    const userAllergens = req.body.userAllergens ? JSON.parse(req.body.userAllergens) : [];
    const clientMeta = req.body.clientMeta ? JSON.parse(req.body.clientMeta) : {};

    const openaiKey = process.env.OPENAI_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;
    const userAllergenList: string[] = Array.isArray(userAllergens) ? userAllergens : [];
    const base64 = processed.toString('base64');

    let resultJson: any = null;
    let source = '';

    if (openaiKey) {
      const baseURL = process.env.OPENAI_BASE_URL;
      const client = new OpenAI({ apiKey: openaiKey, baseURL: baseURL || undefined });
      const model = process.env.OPENAI_MODEL || 'gpt-4o';
      const system = 'You are a culinary and allergen expert. Return ONLY a JSON object with keys: isFoodOrMenu, nonFoodHint, dish, ingredients, possibleAllergens, reasoning, zhStaffCard, enStaffCard. If the image is NOT a dish or a restaurant menu, set isFoodOrMenu=false and provide a short English nonFoodHint; keep other fields empty/neutral.';
      const schemaHint = 'Format strictly as {"isFoodOrMenu":true,"nonFoodHint":"","dish":{"name_cn":"","name_en":""},"ingredients":[],"possibleAllergens":[],"reasoning":"","zhStaffCard":"","enStaffCard":""}';
      try {
        const completion = await client.chat.completions.create({
          model,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: `${system} ${schemaHint}` },
            {
              role: 'user',
              content: [
                { type: 'text', text: `The photo may be a Chinese dish or a restaurant menu. If it is not food/menu, set isFoodOrMenu=false and provide nonFoodHint in English. User-declared allergens: ${userAllergenList.join(', ') || 'none'}` },
                { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64}` } as any },
              ] as any,
            },
          ],
        });
        const txt = completion.choices[0]?.message?.content || '{}';
        resultJson = JSON.parse(txt);
        source = 'openai';
      } catch (e) {
        console.error('OpenAI call failed or invalid JSON', e);
        if (!geminiKey) {
          return res.status(502).json({ success: false, error: 'openai_inference_failed' });
        }
      }
    }

    if (!resultJson && geminiKey) {
      const genAI = new GoogleGenerativeAI(geminiKey);
      const modelName = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
      const model = genAI.getGenerativeModel({ model: modelName });
      const imagePart = { inlineData: { data: base64, mimeType: 'image/jpeg' } } as const;
      const generationConfig = { temperature: 0.2, maxOutputTokens: 2048, responseMimeType: 'application/json' } as const;
      const instruction = `You are a culinary and allergen expert. Extract structured facts from a Chinese menu or dish photo. Return STRICT JSON with keys: isFoodOrMenu, nonFoodHint, dish, ingredients, possibleAllergens, reasoning, zhStaffCard, enStaffCard. If the image is NOT a dish or a restaurant menu, set isFoodOrMenu=false and provide a short English nonFoodHint; keep other fields empty/neutral.`;
      const prompt = [ { text: `${instruction}\nUser-declared allergens: ${userAllergenList.join(', ') || 'none'}` }, imagePart ];
      try {
        const resp = await model.generateContent({ contents: [{ role: 'user', parts: prompt as any }], generationConfig });
        const txt = resp.response.text();
        resultJson = JSON.parse(txt);
        source = 'gemini';
      } catch (e) {
        console.error('Gemini call failed or invalid JSON', e);
        return res.status(502).json({ success: false, error: 'gemini_inference_failed' });
      }
    }

    if (!resultJson) {
      return res.status(500).json({ success: false, error: 'server_missing_llm_key' });
    }

    // Reject non-food/menu images with a clear message
    if (resultJson?.isFoodOrMenu === false) {
      const hint = typeof resultJson?.nonFoodHint === 'string' && resultJson.nonFoodHint
        ? resultJson.nonFoodHint
        : 'This photo does not appear to be a dish or a restaurant menu. Please upload a clear photo of a dish or a menu.';
      return res.status(422).json({ success: false, error: 'not_food_or_menu', message: hint });
    }

    const dish = resultJson?.dish ?? null;
    const ingredients: string[] = Array.isArray(resultJson?.ingredients) ? resultJson.ingredients : [];
    const possibleAllergens: string[] = Array.isArray(resultJson?.possibleAllergens) ? resultJson.possibleAllergens : [];
    const zhStaffCard: string = typeof resultJson?.zhStaffCard === 'string' ? resultJson.zhStaffCard : '您好，我对某些食材过敏，请协助确认这道菜不含相关过敏原，谢谢！';
    const enStaffCard: string = typeof resultJson?.enStaffCard === 'string' ? resultJson.enStaffCard : 'Hello, I have food allergies. Could you please confirm this dish does not contain my allergens? Thank you!';

    const detectedAllergens = possibleAllergens.filter((k) => typeof k === 'string').map((k) => k.toLowerCase());
    const riskOverlap = userAllergenList.some((k) => detectedAllergens.includes(String(k).toLowerCase()));
    const isSafe = !riskOverlap;
    const dishId = null as string | null;

    const requestId = randomUUID();
    const processingTimeMs = Date.now() - started;

    // Write minimal recognition session (anonymous)
    await prisma.recognitionSession.create({
      data: {
        request_id: requestId,
        source,
        processing_time_ms: processingTimeMs,
        is_safe: isSafe,
        dishId: dishId ?? undefined,
      },
    });

    return res.json({
      success: true,
      data: {
        dish,
        ingredients,
        detectedAllergens,
        staffCardText: `${zhStaffCard}\n\n${enStaffCard}`,
        isSafe,
        processingTime: processingTimeMs,
        source,
      },
      meta: { requestId, clientMeta },
    });
  } catch (err: any) {
    console.error(err);
    return res.status(500).json({ success: false, error: 'internal_error' });
  }
});

// POST /api/translate
app.post('/api/translate', async (req: Request, res: Response) => {
  try {
    const { text, sourceLang = 'en', targetLang = 'zh' } = req.body ?? {};
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ success: false, error: 'text is required' });
    }
    const normalized = text.trim().replace(/\s+/g, ' ');
    const hash = createHash('sha256').update(`${sourceLang}|${targetLang}|${normalized}`).digest('hex');

    // Try cache first
    const cached = await prisma.translationCache.findUnique({
      where: { source_text_hash_source_lang_target_lang: { source_text_hash: hash, source_lang: sourceLang, target_lang: targetLang } },
    });
    if (cached) {
      await prisma.translationCache.update({
        where: { id: cached.id },
        data: { last_used_at: new Date() },
      });
      return res.json({ success: true, data: { translatedText: cached.translated_text, provider: cached.provider, cache: true } });
    }

    // TODO: call DeepL; for now, echo text to unblock wiring
    const translatedText = normalized; // placeholder
    const provider = 'local';

    await prisma.translationCache.create({
      data: {
        source_text_hash: hash,
        source_lang: sourceLang,
        target_lang: targetLang,
        translated_text: translatedText,
        provider,
      },
    });

    // TODO: increment usageCounters for DeepL when real call is used

    return res.json({ success: true, data: { translatedText, provider, cache: false } });
  } catch (err: any) {
    console.error(err);
    return res.status(500).json({ success: false, error: 'internal_error' });
  }
});

// GET /api/restaurants/nearby?lng=121.3354&lat=31.1892&radius=500&page=1
app.get('/api/restaurants/nearby', async (req: Request, res: Response) => {
  try {
    const key = process.env.AMAP_REST_KEY;
    if (!key) {
      return res.status(500).json({ success: false, error: 'server_missing_amap_key' });
    }
    const lng = parseFloat(String(req.query.lng ?? '121.3354'));
    const lat = parseFloat(String(req.query.lat ?? '31.1892'));
    const radius = Math.min(parseInt(String(req.query.radius ?? '500'), 10) || 500, 3000);
    const page = Math.max(parseInt(String(req.query.page ?? '1'), 10) || 1, 1);

    // AMap place around (v3), types=050000 means food & beverage
    const params = new URLSearchParams({
      key,
      location: `${lng},${lat}`,
      radius: String(radius),
      types: '050000',
      offset: '20',
      page: String(page),
      extensions: 'all',
    });
    const url = `https://restapi.amap.com/v3/place/around?${params.toString()}`;
    const resp = await fetch(url);
    if (!resp.ok) {
      return res.status(502).json({ success: false, error: 'amap_http_error', status: resp.status });
    }
    const data: any = await resp.json();
    if (data.status !== '1' || !Array.isArray(data.pois)) {
      return res.status(200).json({ success: true, data: [], meta: { raw: data } });
    }

    const now = new Date();
    // Preload a couple of sample dishes for heuristic popular list
    const sampleDishes = await prisma.dish.findMany({ take: 2, orderBy: { name_cn: 'asc' } });

    const items = await Promise.all(
      data.pois.map(async (p: any) => {
        const name = p.name as string;
        const address = (p.address as string) || '';
        const [lngStr, latStr] = String(p.location || '').split(',');
        const plng = parseFloat(lngStr);
        const plat = parseFloat(latStr);
        const hours = p.biz_ext?.open_time || p.open_time || '';
        const distance = p.distance ? String(p.distance) : '';
        const type = (p.type as string) || '';
        const photo = p.photos?.[0]?.url || '';

        // Cache upsert
        try {
          await prisma.restaurantCache.upsert({
            where: { amap_poi_id: p.id },
            create: {
              amap_poi_id: p.id,
              name_cn: name,
              name_en: null,
              address,
              lat: isFinite(plat) ? plat : 0,
              lng: isFinite(plng) ? plng : 0,
              business_hours: hours || '',
              source: 'amap',
              last_seen_at: now,
            },
            update: {
              name_cn: name,
              address,
              lat: isFinite(plat) ? plat : 0,
              lng: isFinite(plng) ? plng : 0,
              business_hours: hours || '',
              last_seen_at: now,
            },
          });
        } catch (e) {
          // non-fatal
          console.warn('restaurantCache upsert failed', e);
        }

        const showPopular = typeof type === 'string' && (type.includes('中餐') || type.includes('快餐') || type.includes('小吃'));
        const popular = showPopular ? sampleDishes.map(d => ({ id: d.id, name_cn: d.name_cn, name_en: d.name_en })) : [];

        return {
          id: p.id,
          name,
          address,
          lat: plat,
          lng: plng,
          hours,
          distance,
          type,
          photo,
          popularDishes: popular,
        };
      })
    );

    return res.json({ success: true, data: items, meta: { page, radius } });
  } catch (err: any) {
    console.error(err);
    return res.status(500).json({ success: false, error: 'internal_error' });
  }
});

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});

// Global error handler (catch Multer limits and unsupported mime)
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err && typeof err === 'object' && err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ success: false, error: 'file_too_large', message: 'Image exceeds 8MB limit' });
    }
    return res.status(400).json({ success: false, error: 'upload_error', message: err.message || 'Upload failed' });
  }
  if (err && err.message === 'unsupported_mime') {
    return res.status(415).json({ success: false, error: 'unsupported_mime', message: 'Only image files are accepted' });
  }
  return res.status(500).json({ success: false, error: 'internal_error' });
});
