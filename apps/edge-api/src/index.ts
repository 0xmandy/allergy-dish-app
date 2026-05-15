export interface Env {
  OPENAI_API_KEY: string
  OPENAI_BASE_URL?: string
  OPENAI_MODEL?: string
  AMAP_REST_KEY: string
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Access-Control-Max-Age': '86400',
  }
}

function json(data: any, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(),
      ...extraHeaders,
    },
  })
}

function ok() { return json({ ok: true }) }

function toBase64(buf: ArrayBuffer): string {
  let binary = ''
  const bytes = new Uint8Array(buf)
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode.apply(null, Array.from(chunk) as unknown as number[])
  }
  // btoa expects binary string
  return btoa(binary)
}

async function handleNearby(url: URL, env: Env) {
  const key = env.AMAP_REST_KEY
  if (!key) return json({ success: false, error: 'server_missing_amap_key' }, 500)
  const lng = parseFloat(String(url.searchParams.get('lng') ?? '121.3354'))
  const lat = parseFloat(String(url.searchParams.get('lat') ?? '31.1892'))
  const radiusReq = parseInt(String(url.searchParams.get('radius') ?? '500'), 10) || 500
  const radius = Math.min(radiusReq, 3000)
  const page = Math.max(parseInt(String(url.searchParams.get('page') ?? '1'), 10) || 1, 1)

  const params = new URLSearchParams({
    key,
    location: `${lng},${lat}`,
    radius: String(radius),
    types: '050000',
    offset: '20',
    page: String(page),
    extensions: 'all',
  })
  const apiUrl = `https://restapi.amap.com/v3/place/around?${params.toString()}`
  const resp = await fetch(apiUrl)
  if (!resp.ok) return json({ success: false, error: 'amap_http_error', status: resp.status }, 502)
  const data: any = await resp.json()
  if (data.status !== '1' || !Array.isArray(data.pois)) {
    return json({ success: true, data: [], meta: { raw: data } })
  }
  const items = (data.pois as any[]).map((p) => {
    const [lngStr, latStr] = String(p.location || '').split(',')
    const plng = parseFloat(lngStr)
    const plat = parseFloat(latStr)
    return {
      id: p.id,
      name: p.name || '',
      address: p.address || '',
      lat: plat,
      lng: plng,
      hours: p.biz_ext?.open_time || p.open_time || '',
      distance: p.distance ? String(p.distance) : '',
      type: p.type || '',
      photo: p.photos?.[0]?.url || '',
      popularDishes: [],
    }
  })
  return json({ success: true, data: items, meta: { page, radius } })
}

async function handleRecognize(req: Request, env: Env) {
  const started = Date.now()
  const form = await req.formData()
  const image = form.get('image') as File | null
  if (!image) return json({ success: false, error: 'image file is required' }, 400)

  const userAllergensStr = (form.get('userAllergens') as string) || '[]'
  let userAllergenList: string[] = []
  try { const arr = JSON.parse(userAllergensStr); userAllergenList = Array.isArray(arr) ? arr : [] } catch { userAllergenList = [] }

  const ab = await image.arrayBuffer()
  const b64 = toBase64(ab)

  const apiKey = env.OPENAI_API_KEY
  if (!apiKey) return json({ success: false, error: 'server_missing_llm_key' }, 500)
  const base = env.OPENAI_BASE_URL || 'https://api.openai.com/v1'
  const model = env.OPENAI_MODEL || 'gpt-5.4'

  const system = 'You are a culinary and allergen expert. Return ONLY a JSON object with keys: isFoodOrMenu, nonFoodHint, dish, ingredients, possibleAllergens, reasoning, zhStaffCard, enStaffCard. If the image is NOT a dish or a restaurant menu, set isFoodOrMenu=false and provide a short English nonFoodHint; keep other fields empty/neutral.'
  const schemaHint = 'Format strictly as {"isFoodOrMenu":true,"nonFoodHint":"","dish":{"name_cn":"","name_en":""},"ingredients":[],"possibleAllergens":[],"reasoning":"","zhStaffCard":"","enStaffCard":""}'

  const body = {
    model,
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: `${system} ${schemaHint}` },
      {
        role: 'user',
        content: [
          { type: 'text', text: `The photo may be a Chinese dish or a restaurant menu. If it is not food/menu, set isFoodOrMenu=false and provide nonFoodHint in English. User-declared allergens: ${userAllergenList.join(', ') || 'none'}` },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${b64}` } },
        ],
      },
    ],
  }

  const aiResp = await fetch(`${base.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  if (!aiResp.ok) {
    return json({ success: false, error: 'openai_inference_failed', status: aiResp.status }, 502)
  }
  const aiJson: any = await aiResp.json()
  const content = aiJson?.choices?.[0]?.message?.content || '{}'
  let resultJson: any
  try { resultJson = JSON.parse(content) } catch { return json({ success: false, error: 'openai_invalid_json' }, 502) }

  if (resultJson?.isFoodOrMenu === false) {
    const hint = typeof resultJson?.nonFoodHint === 'string' && resultJson.nonFoodHint
      ? resultJson.nonFoodHint
      : "This photo doesn't look like a dish or a restaurant menu. Please upload a clear photo of a dish or menu."
    return json({ success: false, error: 'not_food_or_menu', message: hint }, 422)
  }

  const dish = resultJson?.dish ?? null
  const ingredients: string[] = Array.isArray(resultJson?.ingredients) ? resultJson.ingredients : []
  const possibleAllergens: string[] = Array.isArray(resultJson?.possibleAllergens) ? resultJson.possibleAllergens : []
  const zhStaffCard: string = typeof resultJson?.zhStaffCard === 'string' ? resultJson.zhStaffCard : '您好，我对某些食材过敏，请协助确认这道菜不含相关过敏原，谢谢！'
  const enStaffCard: string = typeof resultJson?.enStaffCard === 'string' ? resultJson.enStaffCard : 'Hello, I have food allergies. Could you please confirm this dish does not contain my allergens? Thank you!'

  const detectedAllergens = possibleAllergens.filter((k) => typeof k === 'string').map((k) => k.toLowerCase())
  const riskOverlap = userAllergenList.some((k) => detectedAllergens.includes(String(k).toLowerCase()))
  const isSafe = !riskOverlap
  const processingTime = Date.now() - started

  return json({
    success: true,
    data: {
      dish,
      ingredients,
      detectedAllergens,
      staffCardText: `${zhStaffCard}\n\n${enStaffCard}`,
      isSafe,
      processingTime,
      source: 'openai',
    },
  })
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { method } = req
    const url = new URL(req.url)

    if (method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders() })
    }

    if (url.pathname === '/health' && method === 'GET') return ok()

    if (url.pathname === '/api/restaurants/nearby' && method === 'GET') {
      try { return await handleNearby(url, env) } catch (e: any) { return json({ success: false, error: 'internal_error' }, 500) }
    }

    if (url.pathname === '/api/dish/recognize' && method === 'POST') {
      try { return await handleRecognize(req, env) } catch (e: any) { return json({ success: false, error: 'internal_error' }, 500) }
    }

    return json({ success: false, error: 'not_found' }, 404)
  },
}
