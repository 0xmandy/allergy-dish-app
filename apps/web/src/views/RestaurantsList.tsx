import React, { useEffect, useState } from 'react'
import { ALLERGEN_META } from '../utils/meta'

export type RestaurantItem = {
  id: string
  name: string
  name_en?: string
  name_zh?: string
  address: string
  lat: number
  lng: number
  hours?: string
  distance?: string
  type?: string
  photo?: string
  popularDishes?: Array<{ id: string; name_cn: string; name_en: string }>
}

export default function RestaurantsList({ selectedAllergens, onSelect }: { selectedAllergens: string[]; onSelect: (r: RestaurantItem) => void }) {
  const API_BASE = (import.meta as any).env?.VITE_API_BASE || 'http://localhost:4000'
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [list, setList] = useState<RestaurantItem[]>([])
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({ lat: 31.1892, lng: 121.3354 })
  const [radiusLabel, setRadiusLabel] = useState<string>('Within 500m')

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords
          if (isFinite(latitude) && isFinite(longitude)) {
            setCoords({ lat: latitude, lng: longitude })
          }
        },
        () => {},
        { enableHighAccuracy: true, timeout: 3000, maximumAge: 60000 }
      )
    }
  }, [])

  useEffect(() => {
    const ctrl = new AbortController()
    setLoading(true)
    fetch(`${API_BASE}/api/restaurants/nearby?lng=${coords.lng}&lat=${coords.lat}&radius=500`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then(async (json) => {
        if (!json?.success) {
          setLoading(false)
          setError('未能获取周边餐厅信息')
          return
        }
        const arr = Array.isArray(json.data) ? (json.data as RestaurantItem[]) : []
        if (arr.length === 0) {
          try {
            const r2 = await fetch(`${API_BASE}/api/restaurants/nearby?lng=${coords.lng}&lat=${coords.lat}&radius=1000`, { signal: ctrl.signal })
            const j2 = await r2.json()
            setLoading(false)
            if (j2?.success && Array.isArray(j2.data) && j2.data.length > 0) {
              setList(j2.data as RestaurantItem[])
              setRadiusLabel('Within 1km')
            } else {
              setList([])
              setRadiusLabel('Within 500m')
            }
          } catch (e) {
            setLoading(false)
            setList([])
            setRadiusLabel('Within 500m')
          }
        } else {
          setLoading(false)
          setList(arr)
          setRadiusLabel('Within 500m')
        }
      })
      .catch((e) => {
        if ((e as any)?.name === 'AbortError') return
        setLoading(false)
        setError('未能获取周边餐厅信息')
      })
    return () => ctrl.abort()
  }, [coords.lat, coords.lng])

  const statusTag = (allergens: string[]): { type: 'safe' | 'warning'; en: string; zh: string; emoji?: string } => {
    if (!allergens.length) return { type: 'safe', en: 'Allergen-aware', zh: '过敏友好' }
    const first = allergens[0]
    const meta = (ALLERGEN_META as any)[first]
    const en = meta ? `May contain ${meta.en}` : `May contain ${first}`
    const zh = meta ? `可能含有 ${meta.zh}` : `可能含有 ${first}`
    return { type: 'warning', en, zh, emoji: meta?.emoji }
  }

  const tagStyle = (type: 'safe' | 'warning') =>
    type === 'safe' ? { color: '#16A34A', background: '#DCFCE7' } : { color: '#D97706', background: '#FEF3C7' }

  return (
    <div style={{ padding: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '8px 0 12px' }}>
        <div style={{ fontWeight: 700 }}>Nearby restaurants</div>
        <div style={{ fontSize: 12, color: '#555' }}>{radiusLabel}</div>
      </div>
      {loading && <div style={{ padding: 12 }}>正在加载周边餐厅…</div>}
      {error && <div style={{ padding: 12, color: '#d4380d' }}>{error}</div>}
      <div>
        {list.map((item) => {
          const tag = statusTag(selectedAllergens)
          const distance = item.distance ? `${item.distance}m` : ''
          const namePrimary = item.name_en || item.name
          const nameSecondary = item.name_zh || item.name
          const hoursLabel = item.hours ? `Open ${String(item.hours).replace('-', '–')}` : 'Unspecified'
          return (
            <button key={item.id} onClick={() => onSelect(item)} style={{ width: '100%', textAlign: 'left', background: '#fff', border: '1px solid #f0f0f0', borderRadius: 14, padding: 12, display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 10, cursor: 'pointer' }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: '#EEF2FF', color: '#4F46E5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🍽️</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 700, color: '#111', fontSize: 15, lineHeight: '18px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{namePrimary || 'Unknown'}</div>
                    <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>{nameSecondary}</div>
                  </div>
                  <div style={{ color: '#bbb' }}>{'>'}</div>
                </div>
                <div style={{ fontSize: 12, color: '#666', marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.address}</div>
                <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>{distance}{distance && ' · '}{hoursLabel}</div>
                <div style={{ marginTop: 8 }}>
                  <span style={{ fontSize: 12, padding: '2px 8px', borderRadius: 999, ...tagStyle(tag.type) }}>{tag.emoji ? `${tag.emoji} ` : ''}{tag.en} · {tag.zh}</span>
                </div>
              </div>
            </button>
          )
        })}
      </div>
      <div style={{ fontSize: 11, color: '#999', marginTop: 8 }}>For reference only. Always confirm with staff. · 仅供参考，请务必与餐厅工作人员确认。</div>
    </div>
  )
}
