import { lazy, Suspense, useEffect, useState } from 'react'
import { useStore } from './store'
import GlobeView from './globe/GlobeView'

const AccidentView = lazy(() => import('./accident/AccidentView'))

/** Görünümler kaldırılmaz, gizlenir: drei <Html> köklerinin söküm yarışını önler,
 *  geçişleri anında yapar. Gizli görünümün render döngüsü durur. */
export default function App() {
  const view = useStore((s) => s.view)
  const [accMounted, setAccMounted] = useState(false)
  useEffect(() => {
    if (view === 'accident') setAccMounted(true)
  }, [view])
  return (
    <>
      <div className="view" style={{ display: view === 'globe' ? 'block' : 'none' }}>
        <GlobeView active={view === 'globe'} />
      </div>
      {(accMounted || view === 'accident') && (
        <div className="view" style={{ display: view === 'accident' ? 'block' : 'none' }}>
          <Suspense fallback={<div className="loading">Sahne yükleniyor…</div>}>
            <AccidentView active={view === 'accident'} />
          </Suspense>
        </div>
      )}
    </>
  )
}
