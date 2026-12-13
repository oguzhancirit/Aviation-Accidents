import { lazy } from 'react'
import { U, united173 } from '../../data/united173'
import { fmtClock } from '../../lib/geo'
import { useStore } from '../../store'
import CockpitFrame from '../CockpitFrame'
import { FT } from '../flightPath'
import type { Label3D } from '../labels'
import { CRASH_SITE, ENG4, EXIT, HOLD, IMPACT, MAYDAY, T0, TWO, enginesRunning, u173 } from '../u173/path'
import type { Kit } from './types'

const mins = (s: number) => `${Math.floor(s / 60)} dk`

function engineText(t: number) {
  if (t >= IMPACT) return 'çarpışma'
  if (t >= MAYDAY) return 'hepsi sönüyor'
  if (t >= TWO) return '2 motor daha durdu'
  if (t >= ENG4) return 'No.4 durdu'
  return '4 çalışıyor'
}

function Hud() {
  const simT = useStore((s) => s.simT)
  const s = u173.state(simT)
  const crashed = simT >= IMPACT
  return (
    <div className="hud">
      <div>
        <span className="hl">Saat</span>
        <b>{fmtClock(simT, T0)} PST</b>
      </div>
      <div>
        <span className="hl pan">İrtifa</span>
        <b>{crashed ? '0 ft' : `${Math.round(s.altFt / 10) * 10} ft`}</b>
      </div>
      <div>
        <span className="hl">Beklemede</span>
        <b>{simT < HOLD ? '—' : mins(Math.min(simT, EXIT) - HOLD)}</b>
      </div>
      <div>
        <span className="hl">Motorlar</span>
        <b style={{ color: simT >= ENG4 ? 'var(--red)' : undefined }}>{engineText(simT)}</b>
      </div>
    </div>
  )
}

function Cockpit() {
  const cam = useStore((s) => s.cameraOverride ?? s.camera)
  const t = useStore((s) => Math.round(s.simT * 4) / 4)
  if (cam !== 'cockpit') return null
  const s = u173.state(t)
  return (
    <CockpitFrame
      data={{
        label: 'United 173 · DC-8-61',
        ias: s.kt,
        alt: s.altFt,
        pitch: s.pitch,
        roll: s.roll,
        night: true,
        annunciator: t >= ENG4 ? { text: 'ENG 4 FLAMEOUT', color: '#6a1a14' } : { text: 'R MAIN GEAR — NO GREEN', color: '#5a1d18' },
      }}
    />
  )
}

const MAP = ['map', 'profile']
const labels: Label3D[] = [
  { id: 'u-pdx', cls: 'exit-tag rwy', text: 'PDX · 28L/28R', pos: () => [0, 80, 0], cams: ['map'] },
  { id: 'u-river', cls: 'exit-tag', text: 'Columbia Nehri', pos: () => [-9000, 60, -2700], cams: ['map'] },
  { id: 'u-hold', cls: 'exit-tag twr', text: 'Bekleme · 5.000 ft', pos: () => [12000, 5000 * FT + 200, 25000], cams: MAP },
  { id: 'u-site', cls: 'exit-tag hl', text: 'Kaza yeri', pos: () => [CRASH_SITE[0], 200, CRASH_SITE[1]], cams: MAP },
  { id: 'u-hood', cls: 'exit-tag', text: 'Hood Dağı', pos: () => [82000, 3800, 22000], cams: ['map', 'chase'] },
  {
    id: 'u-ac',
    cls: 'ac-tag panam',
    text: 'United 173',
    sub: (t) => {
      const s = u173.state(t)
      return t >= IMPACT ? 'çarpışma' : `${Math.round(s.altFt)} ft · ${Math.round(s.kt)} kt`
    },
    pos: (t) => {
      const s = u173.state(t)
      return [s.x, (t >= IMPACT ? 0 : s.y) + 60, s.z]
    },
    hideCams: ['cockpit'],
  },
]

export const united173Kit: Kit = {
  story: united173,
  Scene: lazy(() => import('../u173/Scene')),
  cams: [
    { id: 'map', label: 'Genel' },
    { id: 'chase', label: 'Takip' },
    { id: 'profile', label: 'Yan profil' },
    { id: 'cockpit', label: 'Kokpit' },
    { id: 'crash', label: 'Kaza yeri' },
  ],
  labels,
  Hud,
  Cockpit,
  title: 'United Airlines 173',
  subtitle: 'Portland, Oregon · 28 Aralık 1978',
  note: 'Bekleme paterni ve rota rapordaki zaman işaretlerinden yaklaşık kurgulandı · coğrafya şematik · boya şeması temsili',
  speeds: [1, 4, 16, 60],
  slowMo: [IMPACT - 8, IMPACT + 3],
  t0: T0,
  tz: 'PST',
  tlLabels: [
    { t: 0, label: '17:05' },
    { t: HOLD, label: 'bekleme' },
    { t: U('17:50:00'), label: '"15 dk"' },
    { t: ENG4, label: 'No.4' },
    { t: IMPACT, label: '18:15', red: true },
  ],
  audio: (t, cam) => {
    const n = enginesRunning(t)
    return { thrust: t >= IMPACT ? 0 : 0.12 + 0.08 * n, near: cam === 'cockpit' || cam === 'chase', static: t > IMPACT + 1 ? 0.15 : 0.6 }
  },
  cues: [
    { t: TWO, kind: 'chime' },
    { t: IMPACT, kind: 'impact' },
  ],
}
