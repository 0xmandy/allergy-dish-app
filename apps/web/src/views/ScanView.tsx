import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'

// Simple client-side image compression to reduce size and speed up upload/LLM
async function compressImage(file: File, maxSide = 1024, quality = 0.75, maxBytes = 700 * 1024): Promise<Blob> {
  // Fallback: if not an image, return original
  if (!file.type.startsWith('image/')) return file
  const dataUrl: string = await new Promise((resolve, reject) => {
    const fr = new FileReader()
    fr.onload = () => resolve(fr.result as string)
    fr.onerror = reject
    fr.readAsDataURL(file)
  })
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.onload = () => resolve(el)
    el.onerror = reject
    el.src = dataUrl
  })
  const ratio = Math.min(1, maxSide / Math.max(img.width, img.height))
  const w = Math.max(1, Math.round(img.width * ratio))
  const h = Math.max(1, Math.round(img.height * ratio))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, w, h)
  let q = quality
  let out: Blob | null = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', q))
  for (let i = 0; i < 2 && out && out.size > maxBytes; i++) {
    q = Math.max(0.5, q - 0.15)
    out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', q))
  }
  return out || file
}

export default function ScanView({ userAllergens }: { userAllergens: string[] }) {
  const API_BASE = (import.meta as any).env?.VITE_API_BASE || 'http://localhost:4000'
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [uploadBlob, setUploadBlob] = useState<Blob | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null
    setFile(f)
    setError(null)
    if (f) {
      // Optimistically show original preview, then replace with compressed preview
      setPreview(URL.createObjectURL(f))
      compressImage(f, 1024, 0.75).then((b) => {
        setUploadBlob(b)
        try { setPreview(URL.createObjectURL(b)) } catch {}
      }).catch(() => {
        setUploadBlob(f)
      })
    } else {
      setPreview(null)
      setUploadBlob(null)
    }
  }

  const onAnalyze = async () => {
    if (!file) {
      document.getElementById('filepick')?.click()
      return
    }
    try {
      setLoading(true)
      setError(null)
      const fd = new FormData()
      // Prefer compressed blob if available
      const toSend: Blob = uploadBlob || file
      const nameBase = file.name ? file.name.replace(/\.[^.]+$/, '') : 'photo'
      const uploadFile = toSend instanceof File && toSend.type.startsWith('image/')
        ? toSend
        : new File([toSend], `${nameBase}.jpg`, { type: 'image/jpeg' })
      fd.append('image', uploadFile)
      fd.append('userAllergens', JSON.stringify(userAllergens))
      fd.append('clientMeta', JSON.stringify({ ua: navigator.userAgent }))
      const attempt = async (): Promise<Response> => {
        const ctrl = new AbortController()
        const timer = setTimeout(() => ctrl.abort(), 15000)
        try {
          return await fetch(`${API_BASE}/api/dish/recognize`, { method: 'POST', body: fd, signal: ctrl.signal })
        } finally {
          clearTimeout(timer)
        }
      }
      let resp = await attempt()
      if (!resp.ok && (resp.status === 429 || resp.status >= 500)) {
        await new Promise((r) => setTimeout(r, 500))
        resp = await attempt()
      }
      if (!resp.ok) {
        let serverMsg = ''
        try {
          const errJson = await resp.json()
          serverMsg = errJson?.message || errJson?.error || ''
        } catch {}
        if (resp.status === 413) throw new Error(serverMsg || 'Image too large. Please choose a photo under 8MB or take a clearer, smaller image.')
        if (resp.status === 415) throw new Error(serverMsg || 'Only image files are accepted. Please choose a valid photo.')
        if (resp.status === 422) throw new Error(serverMsg || "This photo doesn't look like a dish or a restaurant menu. Please upload a clear photo of a dish or menu.")
        throw new Error(serverMsg || 'Analyze failed. Please try again.')
      }
      const json = await resp.json()
      if (!json?.success) throw new Error(json?.error || 'analyze_failed')
      navigate('/result', { state: { analysis: json.data, userAllergens } })
    } catch (e: any) {
      setError(e?.message || String(e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ padding: 16 }}>
      {!preview && (
        <div onClick={() => document.getElementById('filepick')?.click()} style={{ marginTop: 16, border: '1px dashed #d9d9d9', background: '#F7F7F8', borderRadius: 16, height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666', flexDirection: 'column', cursor: 'pointer' }}>
          <div style={{ fontSize: 28, marginBottom: 8 }}>📷</div>
          <div style={{ fontWeight: 600 }}>Tap to choose or take a photo</div>
          <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>Point at the Chinese name or photo · 指向中文菜名或菜品照片</div>
        </div>
      )}
      <input id="filepick" type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={onPick} />
      {preview && (
        <div style={{ marginTop: 12 }}>
          <img src={preview} style={{ width: '100%', maxHeight: 320, objectFit: 'cover', borderRadius: 12, border: '1px solid #eee' }} />
          <div style={{ marginTop: 8 }}>
            <button onClick={() => document.getElementById('filepick')?.click()} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', cursor: 'pointer' }}>Change photo</button>
          </div>
        </div>
      )}
      {error && (
        <div style={{ color: '#B91C1C', marginTop: 8 }}>
          {error}
          <div style={{ marginTop: 8 }}>
            <button onClick={async () => {
              try {
                const resp = await fetch(`${API_BASE}/api/dish/recognize?mock=1`)
                const json = await resp.json()
                if (json?.success) {
                  navigate('/result', { state: { analysis: json.data, userAllergens } })
                }
              } catch {}
            }} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', cursor: 'pointer' }}>Use demo result</button>
          </div>
        </div>
      )}
      <div style={{ position: 'sticky', bottom: 12, marginTop: 16 }}>
        <button onClick={onAnalyze} disabled={loading} style={{ width: '100%', padding: '14px 16px', borderRadius: 14, border: 'none', background: '#111', color: '#fff', fontWeight: 700, cursor: 'pointer', opacity: loading ? 0.7 : 1 }}>
          {loading ? 'Analyzing…' : 'Analyze · 分析菜品'}
        </button>
      </div>
    </div>
  )
}
