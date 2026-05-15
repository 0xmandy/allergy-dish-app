import React from 'react'

export function Segmented({ active, onChange }: { active: 'restaurants' | 'scan'; onChange: (k: 'restaurants' | 'scan') => void }) {
  return (
    <div style={{ display: 'flex', border: '1px solid #eee', borderRadius: 12, overflow: 'hidden', marginTop: 8 }}>
      {[
        { key: 'restaurants', label: 'Find restaurants', icon: '📍' },
        { key: 'scan', label: 'At a restaurant', icon: '📷' },
      ].map((t) => (
        <button
          key={t.key}
          onClick={() => onChange(t.key as 'restaurants' | 'scan')}
          style={{
            flex: 1,
            padding: '10px 0',
            border: 'none',
            background: active === (t.key as any) ? '#eef6ff' : '#fff',
            color: active === (t.key as any) ? '#1677ff' : '#333',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <span style={{ marginRight: 6 }}>{t.icon}</span>
          {t.label}
        </button>
      ))}
    </div>
  )
}
