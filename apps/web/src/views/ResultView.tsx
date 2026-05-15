import React, { useMemo, useState } from 'react'
import { ALLERGEN_META, type AllergenKey } from '../utils/meta'

export default function ResultView({ onBack, userAllergens = [] as AllergenKey[] }: { onBack: () => void; userAllergens?: AllergenKey[] }) {
  const [enMsg, setEnMsg] = useState('Hi, does Mapo Tofu (麻婆豆腐) contain soy? I have a soy allergy. Could you please confirm? Thank you!')
  const [showMore, setShowMore] = useState(false)
  const userAllergenSet = useMemo(() => new Set(userAllergens), [userAllergens])
  const ingredients = [
    { en: 'Tofu', zh: '豆腐', keys: ['soy'] as AllergenKey[] },
    { en: 'Pork', zh: '猪肉', keys: [] as AllergenKey[] },
    { en: 'Chili', zh: '辣椒', keys: [] as AllergenKey[] },
    { en: 'Sichuan pepper', zh: '花椒', keys: [] as AllergenKey[] },
    { en: 'Soy sauce', zh: '酱油', keys: ['soy'] as AllergenKey[] },
    { en: 'Doubanjiang', zh: '豆瓣酱', keys: ['soy'] as AllergenKey[] },
  ]
  return (
    <div style={{ padding: 16 }}>
      <div>
        <div style={{ fontSize: 20, fontWeight: 800 }}>麻婆豆腐</div>
        <div style={{ fontSize: 14, color: '#555', marginTop: 2 }}>Mapo Tofu</div>
      </div>
      <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {ingredients.map((it) => {
          const isRisk = it.keys.some((k) => userAllergenSet.has(k))
          const emoji = it.keys.length ? (ALLERGEN_META as any)[it.keys[0]]?.emoji || '' : ''
          return (
            <span key={it.en} style={{ padding: '6px 10px', borderRadius: 999, background: isRisk ? '#FEE2E2' : '#F3F4F6', color: isRisk ? '#DC2626' : '#111', fontSize: 12 }}>
              {emoji ? emoji + ' ' : ''}{it.en} {it.zh}
            </span>
          )
        })}
      </div>
      <div style={{ marginTop: 12, padding: 12, borderRadius: 12, background: '#FEE2E2', color: '#B91C1C' }}>
        ⚠️ Allergen: soy detected · 豆瓣酱和酱油均含大豆
      </div>
      <div style={{ marginTop: 8, padding: 12, borderRadius: 12, background: '#FEF3C7', color: '#B45309' }}>
        ℹ️ Contains meat · 这道菜含有猪肉末
      </div>

      <button onClick={() => setShowMore(!showMore)} style={{ marginTop: 12, width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #eee', background: '#FAFAFA', cursor: 'pointer' }}>
        More details · 更多信息 {showMore ? '▴' : '▾'}
      </button>
      {showMore && (
        <div style={{ marginTop: 8, padding: 12, border: '1px solid #eee', borderRadius: 10, fontSize: 13, color: '#333' }}>
          - Doubanjiang (chili bean paste): Soy allergen · 含大豆
          <br />- Soy sauce: Soy allergen · 含大豆
          <br />- Minced pork: Meat · 含肉类
          <br />- Sichuan pepper, chili, garlic, ginger: Safe · 安全
        </div>
      )}

      <div style={{ marginTop: 12, padding: 14, background: '#F5F5F4', borderRadius: 12 }}>
        <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>SHOW TO STAFF · 给工作人员看</div>
        <div style={{ fontSize: 16, color: '#111', lineHeight: '24px' }}>你好，请问麻婆豆腐里面是否含有大豆成分？我对大豆过敏，麻烦帮我确认，谢谢！</div>
        <div style={{ marginTop: 8, fontSize: 13, color: '#444' }}>{enMsg}</div>
        <div style={{ marginTop: 8 }}>
          <button onClick={() => { const v = prompt('Edit English message', enMsg); if (v !== null) setEnMsg(v) }} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', cursor: 'pointer' }}>Edit</button>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <button onClick={onBack} style={{ width: '100%', padding: '12px 14px', borderRadius: 12, border: '1px solid #eee', background: '#fff', cursor: 'pointer' }}>Scan another dish</button>
        <div style={{ textAlign: 'center', fontSize: 12, color: '#666', marginTop: 8 }}>Hand your phone to staff to show the message above</div>
      </div>

      <div style={{ textAlign: 'center', fontSize: 11, color: '#999', marginTop: 12 }}>For reference only. Always confirm with staff. · 仅供参考，请务必与餐厅工作人员确认。</div>
    </div>
  )
}
