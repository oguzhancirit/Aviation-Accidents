import { lazy } from 'react'
import { T, tenerife } from '../../data/tenerife'
import { fmtClock } from '../../lib/geo'
import { useStore } from '../../store'
import CockpitFrame from '../CockpitFrame'
import type { Label3D } from '../labels'
import { EXITS, IMPACT_T, RWY_LEN, TAXI_Z, klmState, panamState, visibility } from '../paths'
import { hms, type Kit } from './types'

const T0 = hms(16, 56)
const BRAKE = T('17:06:12')

function Hud() {
  const simT = useStore((s) => s.simT)
  const k = klmState(simT)
  const p = panamState(simT)
  const gap = Math.max(0, Math.round(Math.hypot(k.x - p.x, k.z - p.z)))
  return (
    <div className="hud">
      <div>
        <span className="hl">Saat</span>
        <b>{fmtClock(simT, T0)}Z</b>
      </div>
      <div>
        <span className="hl">Görüş</span>
        <b>≈ {Math.round(visibility(simT) / 10) * 10} m</b>
      </div>
      <div>
        <span className="hl klm">KLM</span>
        <b>{k.speedKt > 1 ? `${Math.round(k.speedKt)} kt` : '—'}</b>
      </div>
      <div>
        <span className="hl">Mesafe</span>
        <b>{simT > 690 - 40 && k.broken ? '—' : `${gap} m`}</b>
      </div>
    </div>
  )
}

/** 747 ön cam çerçevesi (kaptan koltuğundan) */
function Cockpit() {
  const cam = useStore((s) => s.cameraOverride ?? s.camera)
  const t = useStore((s) => Math.round(s.simT * 4) / 4)
  if (cam !== 'klmCockpit' && cam !== 'panamCockpit') return null
  const s = cam === 'klmCockpit' ? klmState(t) : panamState(t)
  return (
    <CockpitFrame
      data={{ label: cam === 'klmCockpit' ? 'KLM 4805 · B747-206B' : 'Pan Am 1736 · B747-121', ias: s.speedKt, alt: 2073, pitch: s.pitch, roll: s.roll }}
    />
  )
}

const MAP_CAMS = ['top', 'overview', 'c3']
const spd = (s: { speedKt: number; broken?: boolean }) => (s.speedKt > 1 ? `${Math.round(s.speedKt)} kt` : s.broken ? 'çarpışma' : 'duruyor')

const labels: Label3D[] = [
  ...EXITS.map((e) => ({
    id: `tf-${e.id}`,
    cls: `exit-tag ${e.id === 'C-3' ? 'hl' : ''}`,
    text: e.id,
    pos: () => [(e.x + ('tx' in e && e.tx ? e.tx : e.x)) / 2, 18, TAXI_Z / 2] as [number, number, number],
    cams: MAP_CAMS,
  })),
  { id: 'tf-r12', cls: 'exit-tag rwy', text: 'RWY 12', pos: () => [60, 20, 45], cams: MAP_CAMS },
  { id: 'tf-r30', cls: 'exit-tag rwy', text: 'RWY 30', pos: () => [RWY_LEN - 60, 20, 45], cams: MAP_CAMS },
  { id: 'tf-twr', cls: 'exit-tag twr', text: 'Kule', pos: () => [700, 42, -530], cams: MAP_CAMS },
  {
    id: 'tf-klm',
    cls: 'ac-tag klm',
    text: 'KLM 4805',
    sub: (t) => spd(klmState(t)),
    pos: (t) => {
      const s = klmState(t)
      return [s.x, s.y + 28, s.z]
    },
    hideCams: ['klmCockpit', 'panamCockpit', 'tower'],
  },
  {
    id: 'tf-pan',
    cls: 'ac-tag panam',
    text: 'Pan Am 1736',
    sub: (t) => spd(panamState(t)),
    pos: (t) => {
      const s = panamState(t)
      return [s.x, s.y + 28, s.z]
    },
    hideCams: ['klmCockpit', 'panamCockpit', 'tower'],
  },
]

const overlap = tenerife.transcript.find((l) => l.overlap)?.t ?? 0

export const tenerifeKit: Kit = {
  story: tenerife,
  Scene: lazy(() => import('../Scene3D')),
  cams: [
    { id: 'top', label: 'Kuşbakışı' },
    { id: 'overview', label: 'Genel' },
    { id: 'tower', label: 'Kule' },
    { id: 'apron', label: 'Apron' },
    { id: 'klmFollow', label: 'KLM takip' },
    { id: 'panamFollow', label: 'Pan Am takip' },
    { id: 'klmCockpit', label: 'KLM kokpit' },
    { id: 'panamCockpit', label: 'Pan Am kokpit' },
    { id: 'c3', label: 'C-3 çıkışı' },
  ],
  labels,
  Hud,
  Cockpit,
  title: 'KLM 4805 · Pan Am 1736',
  subtitle: 'Tenerife Los Rodeos · 27 Mart 1977',
  note: 'Havalimanı yerleşimi şematiktir · çıkış aralıkları yaklaşık',
  speeds: [1, 4, 16],
  slowMo: [IMPACT_T - 7, IMPACT_T + 3],
  t0: T0,
  tz: 'Z',
  tlLabels: [
    { t: 0, label: '16:56' },
    { t: T('17:00:00'), label: '17:00' },
    { t: T('17:04:00'), label: '17:04' },
    { t: IMPACT_T, label: '17:06:50', red: true },
  ],
  audio: (t, cam) => {
    let thrust = 0
    if (t >= BRAKE && t < IMPACT_T) thrust = 0.45 + 0.55 * Math.min(1, (t - BRAKE) / 8)
    else if (t > 150 && t < BRAKE) thrust = 0.12
    return { thrust, near: cam === 'klmCockpit' || cam === 'klmFollow', static: t > IMPACT_T + 1 ? 0.2 : 1 }
  },
  cues: [
    { t: overlap, kind: 'heterodyne', dur: 3.6 },
    { t: IMPACT_T, kind: 'impact' },
  ],
  // otomatik kamera: her an, o sırada olayın geçtiği yer
  shots: [
    [0, 'tower'], // sis kuleden: pist kayboluyor
    [150, 'klmFollow'], // KLM piste giriyor, backtrack
    [320, 'panamFollow'], // Pan Am yola çıkıyor
    [376, 'panamCockpit'], // "Third, he said" / "I think he said first"
    [388, 'klmFollow'], // KLM sisin içinde pistin sonuna ilerliyor
    [455, 'tower'], // kule KLM'nin yerini soruyor
    [476, 'panamFollow'], // Pan Am "üçüncü" çıkışı teyit ediyor
    [488, 'klmFollow'], // KLM pistin sonunda 180° dönüyor
    [558, 'c3'], // Pan Am C-3'ü geçiyor
    [578, 'klmCockpit'], // "Wait a minute…", müsaade, frenler bırakılıyor
    [614, 'klmFollow'], // KLM kalkış koşusunda
    [619, 'tower'], // iki yayın üst üste: ıslık
    [625, 'panamFollow'], // Pan Am hâlâ pistte
    [631, 'klmCockpit'], // "Is he not clear?"
    [638, 'panamCockpit'], // sisin içinden iniş farları
    [646, 'impact'],
    [656, 'overview'],
  ],
}
