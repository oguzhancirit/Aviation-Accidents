import { OrbitControls, Stars } from '@react-three/drei'
import { NoWebGL, SceneBoundary } from '../lib/SafeCanvas'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitImpl } from 'three-stdlib'
import { ACCIDENTS } from '../data/accidents'
import { latLonToVec3 } from '../lib/geo'
import { useStore } from '../store'
import Earth from './Earth'
import ViewOffset from '../lib/ViewOffset'
import Routes, { SiteMarker } from './Routes'

function FlyTo({ target, controls }: { target: THREE.Vector3 | null; controls: React.RefObject<OrbitImpl | null> }) {
  const { camera, size } = useThree()
  const flying = useRef(false)
  useEffect(() => {
    flying.current = !!target
  }, [target])
  useFrame((_, dt) => {
    if (!flying.current || !target) return
    const mobile = size.width < 760
    const dist = mobile ? 3.4 : 2.7
    // hedef noktayı biraz yukarıda ve panelin sağında tut
    const dir = target.clone().normalize()
    const cur = camera.position.clone()
    const curDir = cur.clone().normalize()
    const k = 1 - Math.exp(-dt * 2.2)
    const nd = curDir.lerp(dir, k).normalize()
    const len = THREE.MathUtils.lerp(cur.length(), dist, k)
    camera.position.copy(nd.multiplyScalar(len))
    camera.lookAt(0, 0, 0)
    controls.current?.update()
    if (curDir.angleTo(dir) < 0.002 && Math.abs(len - dist) < 0.01) flying.current = false
  })
  return null
}

export default function GlobeView({ active = true }: { active?: boolean }) {
  const { year, selectedId, setYear, select, openAccident } = useStore()
  const controls = useRef<OrbitImpl>(null)
  // özet kartı varsayılan kapalı: küre görüntüsünü kapatmasın
  const [showFacts, setShowFacts] = useState(false)
  const years = useMemo(() => [...new Set(ACCIDENTS.map((a) => a.year))].sort(), [])
  const list = ACCIDENTS.filter((a) => year === 'all' || a.year === year)
  const selected = ACCIDENTS.find((a) => a.id === selectedId) ?? null
  const target = useMemo(() => {
    if (!selected) return null
    // rota ortasına yakın bir noktaya bak (kaza yeri + kalkış noktalarının ortalaması)
    const v = latLonToVec3(selected.site.lat, selected.site.lon)
    selected.flights.forEach((f) => v.add(latLonToVec3(f.legs[0].from.lat, f.legs[0].from.lon).multiplyScalar(0.35)))
    return v.normalize()
  }, [selected])

  return (
    <div className="globe-view">
      <SceneBoundary fallback={<NoWebGL what="3D dünya küresi" />}>
      <Canvas frameloop={active ? 'always' : 'never'} camera={{ position: [0.5, 1.2, 3.2], fov: 40, near: 0.01, far: 100 }} dpr={[1, 2]} gl={{ antialias: true }}>
        <color attach="background" args={['#050914']} />
        <Stars radius={60} depth={30} count={4000} factor={2.2} saturation={0} fade speed={0.3} />
        <Suspense fallback={null}>
          <Earth />
        </Suspense>
        {ACCIDENTS.map((a) => (
          <SiteMarker key={a.id} acc={a} active={a.id === selectedId} />
        ))}
        {ACCIDENTS.map((a) => (
          <Routes key={a.id} acc={a} show={a.id === selectedId} />
        ))}
        <OrbitControls
          ref={controls}
          enablePan={false}
          minDistance={1.35}
          maxDistance={6}
          rotateSpeed={0.45}
          zoomSpeed={0.6}
          enableDamping
          autoRotate={!selected}
          autoRotateSpeed={0.35}
        />
        <FlyTo target={target} controls={controls} />
        <ViewOffset left={412} right={0} minWidth={760} />
      </Canvas>
      </SceneBoundary>

      <div className="hint-pill">sürükle: döndür · tekerlek: yakınlaştır · uçağa tıkla: kazayı incele</div>

      {selected?.keyFacts && !showFacts && (
        <button className="fact-toggle" onClick={() => setShowFacts(true)}>
          ℹ Kaza özeti
        </button>
      )}
      {selected?.keyFacts && showFacts && (
        <aside className="fact-card" key={selected.id}>
          <button className="fact-close" onClick={() => setShowFacts(false)} aria-label="Özeti kapat">
            ✕
          </button>
          <div className="fc-kicker">
            {selected.date} · {selected.place}
          </div>
          <div className="fc-title">{selected.flights.map((f) => f.number).join(' × ')}</div>
          <p className="fc-hook">{selected.hook}</p>
          <div className="fc-grid">
            {selected.keyFacts.map((k) => (
              <div key={k.big + k.label} className="fc-item">
                <b>{k.big}</b>
                <span>{k.label}</span>
              </div>
            ))}
          </div>
          {!selected.locked && (
            <button className="primary" onClick={() => openAccident(selected.id)}>
              Sahne sahne incele →
            </button>
          )}
        </aside>
      )}

      <aside className="panel globe-panel">
        <header className="brand">
          <div className="logo">✈</div>
          <div>
            <h1>CRM Kaza Arşivi</h1>
            <p>Kokpit kaynak yönetimini doğuran kazalar · resmî raporlara dayalı 3D inceleme</p>
          </div>
        </header>

        <section className="years">
          <div className="sec-title">Yıl seç</div>
          <div className="year-track">
            <button className={`year-chip ${year === 'all' ? 'on' : ''}`} onClick={() => setYear('all')}>
              Tümü
            </button>
            {years.map((y) => (
              <button key={y} className={`year-chip ${year === y ? 'on' : ''}`} onClick={() => setYear(y)}>
                {y}
              </button>
            ))}
          </div>
        </section>

        <section className="flights">
          <div className="sec-title">
            Uçuşlar <span className="muted">{list.length} kaza</span>
          </div>
          {list.map((a) => (
            <article
              key={a.id}
              className={`acc-card ${a.id === selectedId ? 'sel' : ''} ${a.locked ? 'locked' : ''}`}
              onClick={() => select(a.id)}
            >
              <div className="acc-top">
                <span className="acc-date">{a.date}</span>
                {a.locked ? <span className="badge soon">Yakında</span> : <span className="badge live">İncele</span>}
              </div>
              {a.flights.map((f) => (
                <div key={f.number} className="flight-row">
                  <span className="dot" style={{ background: f.color }} />
                  <span className="fno">{f.number}</span>
                  <span className="airline">{f.airline}</span>
                </div>
              ))}
              <div className="acc-place">
                {a.place} · <b>{a.fatalities}</b> can kaybı
              </div>
              {a.id === selectedId && (
                <div className="acc-more">
                  <p>{a.tagline}</p>
                  <div className="chips">
                    {a.crmTopics.map((t) => (
                      <span key={t} className="chip">
                        {t}
                      </span>
                    ))}
                  </div>
                  <div className="aircraft">
                    {a.flights.map((f) => (
                      <div key={f.number}>
                        {f.callsign} · {f.aircraft} · {f.registration}
                      </div>
                    ))}
                  </div>
                  {!a.locked ? (
                    <button
                      className="primary"
                      onClick={(e) => {
                        e.stopPropagation()
                        openAccident(a.id)
                      }}
                    >
                      Kaza incelemesini aç →
                    </button>
                  ) : (
                    <div className="muted small">Bu kazanın incelemesi hazırlanıyor.</div>
                  )}
                </div>
              )}
            </article>
          ))}
        </section>
      </aside>
    </div>
  )
}
