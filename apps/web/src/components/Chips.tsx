import React from 'react'
import { ALLERGEN_META, DIET_META } from '../utils/meta'

export function Chips({ title, items, selected, onToggle }: { title: string; items: Array<{ key: string; en: string; zh: string }>; selected: string[]; onToggle: (k: string) => void }) {
  return (
    <div>
      <div style={{ fontSize: 12, color: '#666', marginTop: 10 }}>{title}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        {items.map((a) => {
          const meta = (ALLERGEN_META as any)[a.key] || (DIET_META as any)[a.key]
          const label = meta ? `${meta.emoji ? meta.emoji + ' ' : ''}${meta.en} · ${meta.zh}` : `${a.en} · ${a.zh}`
          return (
            <button key={a.key} onClick={() => onToggle(a.key)} style={{ padding: '6px 10px', borderRadius: 999, border: '1px solid #e5e7eb', background: selected.includes(a.key) ? '#e6f4ff' : '#fff', color: selected.includes(a.key) ? '#1677ff' : '#111', cursor: 'pointer', fontSize: 12 }}>
              {label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
