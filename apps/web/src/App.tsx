import React, { useEffect, useState } from 'react'
import RestaurantsList, { type RestaurantItem } from './views/RestaurantsList'
import ScanView from './views/ScanView'
import ResultView from './views/ResultView'
import { Chips } from './components/Chips'
import { Segmented } from './components/Segmented'
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom'
import { type AllergenKey, type DietKey } from './utils/meta'

// Removed unused CENTER constant as map was deprecated in PRD v1

export default function App() {
  const [active, setActive] = useState<'restaurants' | 'scan'>('restaurants')
  const [selectedAllergens, setSelectedAllergens] = useState<AllergenKey[]>([])
  const [selectedDiets, setSelectedDiets] = useState<DietKey[]>([])
  const [selectedRestaurant, setSelectedRestaurant] = useState<RestaurantItem | null>(null)
  const navigate = useNavigate()

  const toggleAllergen = (key: AllergenKey) => {
    setSelectedAllergens((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]))
  }
  const toggleDiet = (key: DietKey) => {
    setSelectedDiets((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]))
  }

  // Persist selections to localStorage
  useEffect(() => {
    try {
      const a = localStorage.getItem('selectedAllergens')
      const d = localStorage.getItem('selectedDiets')
      if (a) setSelectedAllergens(JSON.parse(a))
      if (d) setSelectedDiets(JSON.parse(d))
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    try { localStorage.setItem('selectedAllergens', JSON.stringify(selectedAllergens)) } catch {}
  }, [selectedAllergens])
  useEffect(() => {
    try { localStorage.setItem('selectedDiets', JSON.stringify(selectedDiets)) } catch {}
  }, [selectedDiets])

  return (
    <div style={{ maxWidth: 520, margin: '0 auto', minHeight: '100vh' }}>
      <Routes>
        <Route
          path="/"
          element={
            <div style={{ background: 'radial-gradient(ellipse at 50% 0%, #e6f4ff 0%, #fafbfc 50%)' }}>
              <div style={{ padding: 12 }}>
                <div style={{ textAlign: 'center', marginTop: 8, marginBottom: 6 }}>
                  <div style={{ fontSize: 18, fontWeight: 800 }}>Eat safe in China</div>
                  <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>Tap your allergens and diet, then scan or browse</div>
                </div>
                <Chips
                  title="ALLERGENS · 过敏原"
                  items={[
                    { key: 'shellfish', en: 'Shellfish', zh: '贝类' },
                    { key: 'soy', en: 'Soy', zh: '大豆' },
                    { key: 'nuts', en: 'Nuts', zh: '坚果' },
                    { key: 'dairy', en: 'Dairy', zh: '乳制品' },
                    { key: 'gluten', en: 'Gluten', zh: '麸质' },
                    { key: 'peanuts', en: 'Peanuts', zh: '花生' },
                    { key: 'eggs', en: 'Eggs', zh: '鸡蛋' },
                    { key: 'seafood', en: 'Seafood', zh: '海鲜' },
                  ]}
                  selected={selectedAllergens}
                  onToggle={(k) => toggleAllergen(k as AllergenKey)}
                />
                <Chips
                  title="DIET · 饮食偏好"
                  items={[
                    { key: 'vegetarian', en: 'Vegetarian', zh: '素食' },
                    { key: 'vegan', en: 'Vegan', zh: '纯素' },
                    { key: 'halal', en: 'Halal', zh: '清真' },
                    { key: 'hindu', en: 'Hindu', zh: '印度教' },
                  ]}
                  selected={selectedDiets}
                  onToggle={(k) => toggleDiet(k as DietKey)}
                />
                <Segmented active={active} onChange={(k) => setActive(k)} />
              </div>

              {active === 'restaurants' ? (
                <RestaurantsList
                  selectedAllergens={selectedAllergens}
                  onSelect={(r) => {
                    setSelectedRestaurant(r)
                    setActive('scan')
                  }}
                />
              ) : (
                <ScanView userAllergens={selectedAllergens} />
              )}
            </div>
          }
        />
        <Route path="/result" element={<ResultWrapper /> } />
      </Routes>
    </div>
  )
}

function ResultWrapper() {
  const navigate = useNavigate()
  const location = useLocation() as any
  const state = (location && location.state) || {}
  return (
    <div style={{ background: '#FAFBFC', maxWidth: 520, margin: '0 auto', minHeight: '100vh' }}>
      <ResultView userAllergens={state?.userAllergens || []} analysis={state?.analysis} onBack={() => navigate('/')} />
    </div>
  )
}
