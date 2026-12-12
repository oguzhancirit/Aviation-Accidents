import { lazy, Suspense } from 'react'
import { useStore } from './store'
import GlobeView from './globe/GlobeView'

const AccidentView = lazy(() => import('./accident/AccidentView'))

export default function App() {
  const view = useStore((s) => s.view)
  return view === 'globe' ? (
    <GlobeView />
  ) : (
    <Suspense fallback={<div className="loading">Sahne yükleniyor…</div>}>
      <AccidentView />
    </Suspense>
  )
}
