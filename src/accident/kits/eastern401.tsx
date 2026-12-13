import { lazy } from 'react'
import { E, eastern401 } from '../../data/eastern401'
import { fmtClock } from '../../lib/geo'
import { useStore } from '../../store'
import CockpitFrame from '../CockpitFrame'
import { ATC_CALL, CHIME, CRASH_SITE, FT, IMPACT, T0, e401State } from '../e401/path'
import type { Label3D } from '../labels'
import type { Kit } from './types'

function Hud() {
  const simT = useStore((s) => s.simT)
  const s = e401State(simT)
  const alt = Math.max(0, Math.round(s.altFt / 10) * 10)
  const dev = alt - 2000
  const crashed = simT >= IMPACT
  return (
    <div className="hud">
      <div>
        <span className="hl">Saat</span>
        <b>{fmtClock(simT, T0)} EST</b>
      </div>
      <div>
        <span className="hl klm">İrtifa</span>
        <b style={{ color: crashed || (simT > E('23:35:09') && dev < -240) ? 'var(--red)' : undefined }}>{crashed ? '0 ft' : `${alt} ft`}</b>
      </div>
      <div>
        <span className="hl">Seçili</span>
        <b>{simT > E('23:34:05') ? '2000 ft' : '—'}</b>
      </div>
      <div>
        <span className="hl">Hız</span>
        <b>{crashed ? '—' : `${Math.round(s.kt)} kt`}</b>
      </div>
      <div>
        <span className="hl">Burun takımı</span>
        <b style={{ color: 'var(--red)' }}>ışık yok</b>
      </div>
    </div>
  )
}

function Cockpit() {
  const cam = useStore((s) => s.cameraOverride ?? s.camera)
  const t = useStore((s) => Math.round(s.simT * 4) / 4)
  if (cam !== 'cockpit') return null
  const s = e401State(t)
  return (
    <CockpitFrame
      data={{
        label: 'Eastern 401 · L-1011-1',
        ias: s.kt,
        alt: s.altFt,
        pitch: s.pitch,
        roll: s.roll,
        night: true,
        annunciator: { text: 'NOSE GEAR — NO GREEN', color: '#5a1d18' },
      }}
    />
  )
}

const MAP = ['map', 'profile']
const labels: Label3D[] = [
  { id: 'e4-mia', cls: 'exit-tag rwy', text: 'MIA · 9L', pos: () => [-1600, 60, 0], cams: ['map'] },
  { id: 'e4-eg', cls: 'exit-tag', text: 'Everglades — ışıksız bataklık', pos: () => [-18000, 80, -14000], cams: ['map'] },
  { id: 'e4-site', cls: 'exit-tag hl', text: 'Kaza yeri', pos: () => [CRASH_SITE[0], 120, CRASH_SITE[1]], cams: MAP },
  { id: 'e4-2000', cls: 'exit-tag twr', text: 'Seçili irtifa 2.000 ft', pos: (t) => {
    const s = e401State(Math.min(t, IMPACT))
    return t > E('23:38:00') ? [s.x, 2000 * FT + 40, s.z] : null
  }, cams: MAP },
  {
    id: 'e4-ac',
    cls: 'ac-tag klm',
    text: 'Eastern 401',
    sub: (t) => {
      const s = e401State(t)
      return t >= IMPACT ? 'çarpışma' : `${Math.round(s.altFt)} ft · ${Math.round(s.kt)} kt`
    },
    pos: (t) => {
      const s = e401State(t)
      return [s.x, (t >= IMPACT ? 0 : s.y) + 40, s.z]
    },
    hideCams: ['cockpit'],
  },
]

export const eastern401Kit: Kit = {
  story: eastern401,
  Scene: lazy(() => import('../e401/Scene')),
  cams: [
    { id: 'map', label: 'Rota' },
    { id: 'chase', label: 'Takip' },
    { id: 'profile', label: 'Yan profil' },
    { id: 'cockpit', label: 'Kokpit' },
    { id: 'crash', label: 'Kaza yeri' },
  ],
  labels,
  Hud,
  Cockpit,
  title: 'Eastern Air Lines 401',
  subtitle: 'Miami · Everglades · 29 Aralık 1972',
  note: 'Uçuş yolu ve irtifa profili rapordaki zaman işaretlerinden yaklaşık kurgulandı · boya şeması temsili',
  speeds: [1, 4, 16],
  slowMo: [IMPACT - 8, IMPACT + 3],
  t0: T0,
  tz: 'EST',
  tlLabels: [
    { t: 0, label: '23:32' },
    { t: E('23:34:05'), label: 'pas geç' },
    { t: E('23:38:20'), label: 'ALT HOLD ✕' },
    { t: CHIME, label: 'C-akor' },
    { t: ATC_CALL, label: 'ATC' },
    { t: IMPACT, label: '23:42:12', red: true },
  ],
  audio: (t, cam) => {
    const thrust = t >= IMPACT ? 0 : t > E('23:34:05') && t < E('23:35:09') ? 0.7 : 0.32
    return { thrust, near: cam === 'cockpit' || cam === 'chase', static: t > IMPACT + 1 ? 0.15 : 0.7 }
  },
  cues: [
    { t: CHIME, kind: 'chime' },
    { t: IMPACT, kind: 'impact' },
  ],
}
