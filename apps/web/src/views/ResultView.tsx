import React, { useMemo, useState } from 'react'
import { ALLERGEN_META, type AllergenKey } from '../utils/meta'

type AnalysisData = {
  dish?: { name_cn?: string; name_en?: string } | null
  ingredients?: string[]
  detectedAllergens?: string[]
  staffCardText?: string
  isSafe?: boolean
}

export default function ResultView({ onBack, userAllergens = [] as AllergenKey[], analysis }: { onBack: () => void; userAllergens?: AllergenKey[]; analysis?: AnalysisData }) {
  const [enEditable, setEnEditable] = useState(false)
  const [enMsg, setEnMsg] = useState(() => (analysis?.staffCardText?.split('\n\n')[1] || 'Hi, could you please confirm this dish does not contain my allergens? Thank you!'))
  const userAllergenSet = useMemo(() => new Set(userAllergens.map((s) => String(s).toLowerCase())), [userAllergens])
  const cnName = analysis?.dish?.name_cn || '未识别菜名'
  const enName = analysis?.dish?.name_en || 'Dish'
  const ingr = Array.isArray(analysis?.ingredients) ? analysis!.ingredients : []
  const detected = Array.isArray(analysis?.detectedAllergens) ? analysis!.detectedAllergens.map((s) => String(s).toLowerCase()) : []
  const hasRisk = detected.some((k) => userAllergenSet.has(k))

  return (
    <div style={{ padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{cnName}</div>
          <div style={{ fontSize: 14, color: '#555', marginTop: 2 }}>{enName}</div>
        </div>
        <div style={{ background: hasRisk ? '#FCEBEB' : '#E1F5EE', color: hasRisk ? '#A32D2D' : '#085041', padding: '4px 10px', borderRadius: 12, fontSize: 12, fontWeight: 700 }}>{hasRisk ? '⚠ Alert' : '✓ Safe'}</div>
      </div>

      <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {ingr.map((name, i) => {
          const key = String(name).toLowerCase()
          const hit = detected.includes(key)
          const meta = (ALLERGEN_META as any)[key]
          const emoji = meta?.emoji || (hit ? '⚠️' : '')
          return (
            <span key={i} style={{ padding: '6px 10px', borderRadius: 999, background: hit ? '#FEE2E2' : '#F3F4F6', color: hit ? '#DC2626' : '#111', fontSize: 12 }}>
              {emoji ? emoji + ' ' : ''}{name}
            </span>
          )
        })}
      </div>

      {detected.length > 0 && (
        <div style={{ marginTop: 12, padding: 12, borderRadius: 12, background: '#FEE2E2', color: '#B91C1C' }}>
          ⚠️ Possible allergens detected: {detected.join(', ')}
        </div>
      )}

      <button onClick={() => { const el = document.getElementById('detailBox'); if (el) { const open = el.getAttribute('data-open') === '1'; el.setAttribute('data-open', open ? '0' : '1'); } }} style={{ marginTop: 12, width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #eee', background: '#FAFAFA', cursor: 'pointer' }}>
        More details · 更多信息 ▾
      </button>
      <div id="detailBox" data-open="0" style={{ maxHeight: 0, overflow: 'hidden', transition: 'max-height .35s ease' }}>
        <div style={{ marginTop: 8, padding: 12, border: '1px solid #eee', borderRadius: 10, fontSize: 13, color: '#333' }}>
          {ingr.length ? (
            <div>
              {ingr.map((n, idx) => {
                const key = String(n).toLowerCase()
                const status = detected.includes(key) ? 'Danger' : 'Safe'
                const color = detected.includes(key) ? '#A32D2D' : '#0F6E56'
                return (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #eee' }}>
                    <div>{n}</div>
                    <div style={{ color }}>{status}</div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div>No ingredient details.</div>
          )}
        </div>
      </div>

      <div style={{ marginTop: 12, padding: 14, background: '#F5F5F4', borderRadius: 12 }}>
        <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>SHOW TO STAFF · 给工作人员看</div>
        <div style={{ fontSize: 16, color: '#111', lineHeight: '24px', borderBottom: '1px solid #e5e5e5', paddingBottom: 8, marginBottom: 8 }}>
          {(analysis?.staffCardText?.split('\n\n')[0]) || '您好，我对某些食材过敏，请协助确认这道菜不含相关过敏原，谢谢！'}
        </div>
        <textarea readOnly={!enEditable} value={enMsg} onChange={(e) => setEnMsg(e.target.value)} rows={3} style={{ width: '100%', minHeight: 56, border: enEditable ? '1px solid #93B8F7' : '1px solid #e5e5e5', borderRadius: 8, padding: '10px 12px', fontSize: 13, lineHeight: 1.5, background: enEditable ? '#fff' : 'transparent' }} />
        <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
          <button onClick={() => setEnEditable((v) => !v)} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', cursor: 'pointer' }}>{enEditable ? 'Done' : 'Edit'}</button>
          <button onClick={onBack} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', cursor: 'pointer' }}>Scan another dish</button>
        </div>
        <div style={{ textAlign: 'center', fontSize: 12, color: '#666', marginTop: 8 }}>🤚 Hand your phone to staff to show the message above</div>
      </div>

      <div style={{ textAlign: 'center', fontSize: 11, color: '#999', marginTop: 12 }}>For reference only. Always confirm with staff. · 仅供参考，请务必与餐厅工作人员确认。</div>
    </div>
  )
}
