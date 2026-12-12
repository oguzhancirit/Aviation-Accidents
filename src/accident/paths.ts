import { T } from '../data/tenerife'

/** Sahne koordinatları (metre). Pist 12/30 x ekseni boyunca:
 *  x = 0 → eşik 12 (KB ucu, apron tarafı), x = 3400 → eşik 30 (GD ucu).
 *  Paralel taksi yolu z = -TAXI_Z (doğuya giden uçağın SOLU).
 *  Çıkışların konumları şematiktir (yaklaşık). */
export const RWY_LEN = 3400
export const RWY_W = 45
export const TAXI_Z = -180

export const EXITS = [
  { id: 'C-1', x: 300, kind: 'straight' as const },
  { id: 'C-2', x: 1000, kind: 'straight' as const },
  // C-3: pistten geriye doğru ~148° (taksi yolundaki ucu batıda)
  { id: 'C-3', x: 1560, kind: 'back' as const, tx: 1290 },
  // C-4: ileri açılı (kolay dönüş)
  { id: 'C-4', x: 2050, kind: 'fwd' as const, tx: 2230 },
]

export const IMPACT_T = T('17:06:50')
const BRAKE_RELEASE = T('17:06:12')
const KLM_LINEUP_X = 3330
const VMAX = 72 // m/s ≈ 140 kt (çarpışma anı, yaklaşık)

type K = [t: number, x: number, z: number]

const klmTaxi: K[] = [
  [0, 330, -330],
  [150, 330, -330],
  [175, 330, -250],
  [200, 300, -190],
  [222, 300, -40],
  [236, 345, 0],
  [T('17:03:43'), 2050, 0], // "just passed Charlie four"
  [T('17:04:50'), 3300, 0],
  [T('17:05:00'), 3360, -22],
  [T('17:05:08'), 3388, 0],
  [T('17:05:16'), 3365, 22],
  [T('17:05:26'), KLM_LINEUP_X, 0],
]

const panTaxi: K[] = [
  [0, 520, -350],
  [T('17:01:20'), 520, -350],
  [T('17:01:40'), 470, -260],
  [T('17:01:58'), 300, -200],
  [T('17:02:14'), 300, -40],
  [T('17:02:26'), 345, 0],
  [T('17:03:40'), 1000, 0], // C-2
  [T('17:05:28'), 1560, 0], // C-3 hizası (geçiliyor)
  [T('17:06:38'), 1925, 0],
  [T('17:06:46'), 1952, -6],
  [IMPACT_T, 1966, -14],
]

function interp(keys: K[], t: number) {
  if (t <= keys[0][0]) return { x: keys[0][1], z: keys[0][2], hx: 1, hz: 0 }
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, x0, z0] = keys[i]
    const [t1, x1, z1] = keys[i + 1]
    if (t <= t1) {
      const u = (t - t0) / (t1 - t0 || 1)
      const s = u * u * (3 - 2 * u) * 0.35 + u * 0.65 // hafif yumuşatma
      // yön: segment yönü; hareketsiz segmentte bir sonraki hareketli segmente bak
      let j = i
      let dx = x1 - x0
      let dz = z1 - z0
      while (Math.hypot(dx, dz) < 0.5 && j < keys.length - 2) {
        j++
        dx = keys[j + 1][1] - keys[j][1]
        dz = keys[j + 1][2] - keys[j][2]
      }
      return { x: x0 + (x1 - x0) * s, z: z0 + (z1 - z0) * s, hx: dx, hz: dz }
    }
  }
  const a = keys[keys.length - 2]
  const b = keys[keys.length - 1]
  return { x: b[1], z: b[2], hx: b[1] - a[1], hz: b[2] - a[2] }
}

export type AcState = {
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  roll: number
  speedKt: number
  landingLights: boolean
  fire: number
  broken: boolean
}

const yawOf = (hx: number, hz: number) => Math.atan2(-hz, hx)

export function klmState(t: number): AcState {
  if (t < BRAKE_RELEASE) {
    const p = interp(klmTaxi, t)
    const moving = t > 150 && t < T('17:05:26')
    return {
      x: p.x,
      y: 0,
      z: p.z,
      yaw: t >= T('17:05:26') ? Math.PI : yawOf(p.hx, p.hz),
      pitch: 0,
      roll: 0,
      speedKt: moving ? 12 : 0,
      landingLights: t > T('17:05:26'),
      fire: 0,
      broken: false,
    }
  }
  const dt = Math.min(t, IMPACT_T) - BRAKE_RELEASE
  const dur = IMPACT_T - BRAKE_RELEASE
  const a = VMAX / dur
  const dist = 0.5 * a * dt * dt
  const v = a * dt
  let x = KLM_LINEUP_X - dist
  let y = 0
  let pitch = 0
  const rotStart = IMPACT_T - 4
  if (t > rotStart && t <= IMPACT_T) {
    const u = (t - rotStart) / 4
    pitch = 0.2 * Math.min(1, u * 1.6) // ≈ 11°: erken rotasyon, kuyruk sürtmesi
    y = Math.max(0, (u - 0.55) * 30)
  }
  let fire = 0
  let broken = false
  if (t > IMPACT_T) {
    // çarpışma sonrası: kısa uçuş, ~150 m ileride yere düşüş ve kayma (yaklaşık)
    const s = t - IMPACT_T
    broken = true
    const travel = Math.min(s, 6) * 60 - Math.max(0, s - 2) * Math.min(s - 2, 4) * 6
    x = KLM_LINEUP_X - 0.5 * a * dur * dur - Math.min(travel, 420)
    y = s < 2.5 ? 12 + s * 3 - s * s * 2.2 : 0
    y = Math.max(0, y)
    pitch = s < 2.5 ? 0.15 - s * 0.1 : -0.02
    fire = Math.min(1, s / 2.5)
    return { x, y, z: s < 2.5 ? s * 3 : 8, yaw: Math.PI + 0.06 * Math.min(s, 3), pitch, roll: s < 2.5 ? -0.12 * s : -0.25, speedKt: 0, landingLights: false, fire, broken }
  }
  return { x, y, z: 0, yaw: Math.PI, pitch, roll: 0, speedKt: v * 1.944, landingLights: true, fire, broken }
}

export function panamState(t: number): AcState {
  const p = interp(panTaxi, Math.min(t, IMPACT_T))
  const moving = t > T('17:01:20') && t < IMPACT_T
  let yaw = yawOf(p.hx, p.hz)
  // Son saniyeler: tam güç, sola kırış
  if (t > T('17:06:41')) yaw += Math.min(1, (Math.min(t, IMPACT_T) - T('17:06:41')) / 9) * 0.55
  const fire = t > IMPACT_T ? Math.min(1, (t - IMPACT_T) / 3) : 0
  return {
    x: p.x,
    y: 0,
    z: p.z,
    yaw,
    pitch: 0,
    roll: 0,
    speedKt: moving ? 8 : 0,
    landingLights: false,
    fire,
    broken: t > IMPACT_T,
  }
}

/** Görüş (m) – yaklaşık; raporlar hızla değişen sis ve yer yer birkaç yüz metre görüş bildirir */
export function visibility(t: number) {
  const k: [number, number][] = [
    [0, 1500],
    [180, 900],
    [330, 500],
    [420, 300],
    [T('17:05:00'), 280],
    [T('17:06:00'), 300],
    [T('17:07:30'), 250],
  ]
  for (let i = 0; i < k.length - 1; i++) {
    if (t <= k[i + 1][0]) {
      const u = (t - k[i][0]) / (k[i + 1][0] - k[i][0])
      return k[i][1] + (k[i + 1][1] - k[i][1]) * Math.max(0, u)
    }
  }
  return k[k.length - 1][1]
}
