import { lazy } from 'react'
import { airflorida90 } from '../../data/airflorida90'
import { fmtClock } from '../../lib/geo'
import { useStore } from '../../store'
import CockpitFrame from '../CockpitFrame'
import { BRIDGE, CLEARED, CLOSE_UP, EPR_ACT, EPR_IND, IMPACT, LIFTOFF, ROLL, T0, WRECK, dc9State, palmState } from '../af90/path'
import type { Label3D } from '../labels'
import type { Kit } from './types'

/** buzdan arındırmanın bitişi ≈ 15:10 (rapordaki ≈ 49 dk beklemeden geriye) */
const DEICED = -30 * 60

function Hud() {
  const simT = useStore((s) => s.simT)
  const s = palmState(simT)
  const crashed = simT >= IMPACT
  const rolling = simT >= ROLL && !crashed
  return (
    <div className="hud">
      <div>
        <span className="hl">Saat</span>
        <b>{fmtClock(simT, T0)} EST</b>
      </div>
      <div>
        <span className="hl">Anti-ice</span>
        <b style={{ color: 'var(--red)' }}>KAPALI</b>
      </div>
      <div>
        <span className="hl klm">EPR göst. / gerçek</span>
        <b style={{ color: rolling ? 'var(--red)' : undefined }}>
          {rolling ? `${EPR_IND.toFixed(2)} / ≈ ${EPR_ACT.toFixed(2)}` : '—'}
        </b>
      </div>
      <div>
        <span className="hl">Hız / irtifa</span>
        <b>{crashed ? 'çarpışma' : `${Math.round(s.kt)} kt · ${Math.round(s.altFt / 10) * 10} ft`}</b>
      </div>
      <div>
        <span className="hl">Arındırmadan beri</span>
        <b>≈ {Math.floor((Math.min(simT, ROLL) - DEICED) / 60)} dk</b>
      </div>
    </div>
  )
}

function Cockpit() {
  const cam = useStore((s) => s.cameraOverride ?? s.camera)
  const t = useStore((s) => Math.round(s.simT * 4) / 4)
  if (cam !== 'cockpit') return null
  const s = palmState(t)
  return (
    <CockpitFrame
      data={{
        label: 'Air Florida 90 · B737-222',
        ias: s.kt,
        alt: s.altFt,
        pitch: s.pitch,
        roll: s.roll,
        precip: 'snow',
        annunciator:
          t >= LIFTOFF && t < IMPACT
            ? { text: 'STICK SHAKER', color: '#6a1a14' }
            : t >= ROLL && t < IMPACT
              ? { text: `EPR ${EPR_IND.toFixed(2)} · N1 DÜŞÜK`, color: '#5a3d14' }
              : null,
      }}
    />
  )
}

const [[bx0, bz0], [bx1, bz1]] = BRIDGE
const labels: Label3D[] = [
  { id: 'f-rwy', cls: 'exit-tag rwy', text: 'DCA · RWY 36', pos: () => [40, 18, 0], cams: ['tower', 'queue'] },
  { id: 'f-river', cls: 'exit-tag', text: 'Potomac Nehri (buzlu)', pos: () => [1500, 20, 1200], cams: ['tower', 'chase', 'river'] },
  {
    id: 'f-bridge',
    cls: 'exit-tag hl',
    text: '14th Street köprüsü',
    pos: () => [bx0 + (bx1 - bx0) * 0.45, 40, bz0 + (bz1 - bz0) * 0.45],
    cams: ['tower', 'chase', 'bridge', 'river'],
  },
  { id: 'f-wreck', cls: 'exit-tag hl', text: 'Enkaz', pos: (t) => [WRECK[0], t >= IMPACT ? 22 : -999, WRECK[1]], cams: ['river', 'bridge'] },
  {
    id: 'f-dc9',
    cls: 'ac-tag',
    text: 'New York Air DC-9',
    pos: (t) => {
      const s = dc9State(t)
      return [s.x, s.gone ? -999 : s.y + 16, s.z]
    },
    cams: ['tower', 'queue'],
  },
  {
    id: 'f-ac',
    cls: 'ac-tag klm',
    text: 'Palm 90',
    sub: (t) => {
      const s = palmState(t)
      if (t >= IMPACT) return 'çarpışma'
      if (t < ROLL) return 'kuyrukta'
      return `${Math.round(s.kt)} kt · ${Math.round(s.altFt)} ft`
    },
    pos: (t) => {
      const s = palmState(t)
      return [s.x, s.y + 18, s.z]
    },
    hideCams: ['cockpit'],
  },
]

export const airFlorida90Kit: Kit = {
  story: airflorida90,
  Scene: lazy(() => import('../af90/Scene')),
  cams: [
    { id: 'tower', label: 'Kule' },
    { id: 'queue', label: 'Kuyruk' },
    { id: 'chase', label: 'Takip' },
    { id: 'cockpit', label: 'Kokpit' },
    { id: 'bridge', label: 'Köprü' },
    { id: 'river', label: 'Nehir' },
  ],
  labels,
  Hud,
  Cockpit,
  title: 'Air Florida 90',
  subtitle: 'Washington National · 13 Ocak 1982',
  note: 'Kuyruk ve kalkış yolu rapordaki zaman işaretlerinden yaklaşık kurgulandı · havalimanı, nehir ve köprü şematik · boya şeması temsili',
  speeds: [1, 4, 16, 60],
  slowMo: [IMPACT - 6, IMPACT + 3],
  t0: T0,
  tz: 'EST',
  tlLabels: [
    { t: 0, label: '15:40' },
    { t: CLOSE_UP, label: 'DC-9 egzozu' },
    { t: CLEARED, label: 'izin' },
    { t: IMPACT, label: '16:01:01', red: true },
  ],
  audio: (t, cam) => ({
    thrust: t >= IMPACT ? 0 : t >= ROLL ? 0.5 : 0.16,
    near: cam === 'cockpit' || cam === 'chase' || cam === 'queue',
    static: t > IMPACT + 1 ? 0.15 : 0.55,
  }),
  cues: [
    { t: LIFTOFF + 1, kind: 'shaker', dur: IMPACT - LIFTOFF - 1 },
    { t: IMPACT, kind: 'impact' },
  ],
}
