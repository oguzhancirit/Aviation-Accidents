/** Sahne çerçevesi: metre; x kuzey (pist 36 yönü), z doğu; x=0 pist 36 eşiği. Sim 0 = 15:40:00 EST */
export const T0 = 15 * 3600 + 40 * 60
export const at = (hms: string) => {
  const [h, m, s] = hms.split(':').map(Number)
  return h * 3600 + m * 60 + (s || 0) - T0
}
export const CLOSE_UP = at('15:51:00') // kaptan DC-9'un egzozuna yaklaşır (yaklaşık)
export const DC9_GO = at('15:57:30')
export const CLEARED = at('15:59:24')
export const ROLL = at('15:59:46')
export const LIFTOFF = at('16:00:33')
export const SHAKER = at('16:00:39') // NTSB: V2 çağrısından ≈ 2 s sonra
export const IMPACT = at('16:01:01')
export const END = IMPACT + 60

export const RWY_LEN = 2094
export const TAXI_Z = -180
/** 14th Street köprüsü (şematik): Virginia kıyısı → DC kıyısı */
export const BRIDGE: [[number, number], [number, number]] = [
  [3300, -420],
  [4300, 1500],
]
export const IMPACT_X = 3520
export const WRECK: [number, number] = [3640, -60]

const smooth = (f: number) => f * f * (3 - 2 * f)
const clamp01 = (f: number) => Math.min(1, Math.max(0, f))

/** yer hareketi için çoklu nokta yolu (t, x, z) */
function along(pts: [number, number, number][], t: number) {
  if (t <= pts[0][0]) return { x: pts[0][1], z: pts[0][2], i: 0 }
  for (let i = 0; i < pts.length - 1; i++) {
    const [t0, x0, z0] = pts[i]
    const [t1, x1, z1] = pts[i + 1]
    if (t <= t1) {
      const f = smooth((t - t0) / (t1 - t0))
      return { x: x0 + (x1 - x0) * f, z: z0 + (z1 - z0) * f, i }
    }
  }
  const l = pts[pts.length - 1]
  return { x: l[1], z: l[2], i: pts.length - 2 }
}

export type AcState = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; kt: number; altFt: number; crashed: boolean; onGround: boolean }

const heading = (fn: (t: number) => { x: number; z: number }, t: number, fallback: number) => {
  const a = fn(t - 0.6)
  const b = fn(t + 0.6)
  const dx = b.x - a.x
  const dz = b.z - a.z
  // x kuzey, z doğu; ekranda uçak +x'e bakar → yaw = atan2(-dz, dx)
  return Math.hypot(dx, dz) < 0.05 ? fallback : Math.atan2(-dz, dx)
}

/* ---------------- Palm 90 (Air Florida 737) ---------------- */
const TAXI: [number, number, number][] = [
  [0, 175, TAXI_Z],
  [CLOSE_UP - 40, 175, TAXI_Z],
  [CLOSE_UP, 104, TAXI_Z],
  [DC9_GO + 20, 104, TAXI_Z],
  [DC9_GO + 70, 40, TAXI_Z],
  [CLEARED, 40, TAXI_Z],
  [CLEARED + 18, -45, TAXI_Z],
  [CLEARED + 30, -70, -110],
  [CLEARED + 40, -40, -25],
  [ROLL - 4, 20, 0],
]

const A = 1.62 // m/s² — kalkış koşusu ortalama ivmesi (az itki + kanattaki kar; yaklaşık)
const xRoll = (t: number) => 20 + 0.5 * A * Math.max(0, t - ROLL) ** 2
const vRoll = (t: number) => A * Math.max(0, t - ROLL)
const X_LO = xRoll(LIFTOFF)
const V_LO = vRoll(LIFTOFF)

/** havada: x hız ≈ sabit-azalan; irtifa 352 ft tepe, köprü güvertesi yüksekliğinde çarpma */
const AIR = IMPACT - LIFTOFF
const vAir = (t: number) => V_LO - (t - LIFTOFF) * 0.28
const xAir = (t: number) => {
  const s = t - LIFTOFF
  return X_LO + V_LO * s - 0.14 * s * s
}
const X_END = xAir(IMPACT)
const xScale = (IMPACT_X - X_LO) / (X_END - X_LO)
const altM = (t: number) => {
  const f = clamp01((t - LIFTOFF) / AIR)
  // 0 → 107 m (352 ft) @ f≈0.55 → 13 m (köprü) @ 1
  if (f < 0.55) return 107 * Math.sin((f / 0.55) * Math.PI * 0.5)
  const g = (f - 0.55) / 0.45
  return 107 - (107 - 13) * g * g
}

export function palmState(t: number): AcState {
  if (t >= IMPACT) {
    const k = clamp01((t - IMPACT) / 2.2)
    return {
      x: IMPACT_X + (WRECK[0] - IMPACT_X) * k,
      y: 13 * (1 - k) - 2.2 * k,
      z: WRECK[1] * k,
      yaw: 0.25 * k,
      pitch: 0.22 * (1 - k) - 0.08 * k,
      roll: 0.15 * k,
      kt: 0,
      altFt: 0,
      crashed: true,
      onGround: false,
    }
  }
  if (t < ROLL - 4) {
    const fn = (tt: number) => along(TAXI, tt)
    const p = fn(t)
    return { x: p.x, y: 0, z: p.z, yaw: heading(fn, t, Math.PI), pitch: 0, roll: 0, kt: 0, altFt: 0, crashed: false, onGround: true }
  }
  if (t < LIFTOFF) {
    const f = clamp01((t - (ROLL - 4)) / 4)
    const x = t < ROLL ? 20 : xRoll(t)
    const rot = clamp01((t - (LIFTOFF - 4)) / 4)
    return { x, y: 0, z: 0, yaw: (1 - f) * heading((tt) => along(TAXI, tt), ROLL - 4.5, 0), pitch: rot * 0.17, roll: 0, kt: vRoll(t) / 0.5144, altFt: 0, crashed: false, onGround: true }
  }
  const s = t - LIFTOFF
  const x = X_LO + (xAir(t) - X_LO) * xScale
  const y = altM(t)
  // yüksek burun-yukarı tutum (stick shaker): ≈ 14–18°
  const pitch = 0.17 + 0.12 * clamp01(s / 8) - 0.04 * clamp01((s - 20) / 8)
  const roll = 0.06 * Math.sin(s * 0.9) * clamp01(s / 6)
  return { x, y, z: -6 * clamp01(s / AIR), yaw: 0.004 * s, pitch, roll, kt: vAir(t) * xScale / 0.5144, altFt: y / 0.3048, crashed: false, onGround: false }
}

/** çarpışma sonrası: burun ve orta gövde suya gömülür, kuyruk bölümü yüzeyde kalır */
export function palmParts(t: number) {
  if (t < IMPACT) return null
  const k = clamp01((t - IMPACT) / 3)
  const sink = clamp01((t - IMPACT - 3) / 25)
  type P = [number, number, number, number, number, number]
  return {
    nose: [6 * k, -3 * k - 5 * sink, -3 * k, 0.1 * k, 0.3 * k, -0.35 * k] as P,
    mid: [2 * k, -1.5 * k - 4 * sink, -1 * k, 0.05 * k, 0.1 * k, -0.15 * k] as P,
    aft: [-4 * k, -0.6 * k - 0.6 * sink, 1.5 * k, -0.08 * k, -0.25 * k, 0.12 * k] as P,
    wingL: [-1 * k, -1.2 * k - 3 * sink, -3 * k, 0.4 * k, 0.2 * k, 0] as P,
    wingR: [3 * k, -2 * k - 3 * sink, 4 * k, -0.6 * k, -0.3 * k, 0.1 * k] as P,
  }
}

/* ---------------- New York Air DC-9 (öndeki uçak) ---------------- */
const DC9_TAXI: [number, number, number][] = [
  [0, 70, TAXI_Z],
  [DC9_GO, 70, TAXI_Z],
  [DC9_GO + 18, -45, TAXI_Z],
  [DC9_GO + 30, -70, -110],
  [DC9_GO + 40, -40, -25],
  [DC9_GO + 52, 20, 0],
]
const DC9_ROLL = DC9_GO + 56

export function dc9State(t: number): AcState & { gone: boolean } {
  if (t < DC9_ROLL) {
    const fn = (tt: number) => along(DC9_TAXI, tt)
    const p = fn(t)
    return { x: p.x, y: 0, z: p.z, yaw: t > DC9_GO + 50 ? 0 : heading(fn, t, Math.PI), pitch: 0, roll: 0, kt: 0, altFt: 0, crashed: false, onGround: true, gone: false }
  }
  const s = t - DC9_ROLL
  const a = 2.1
  const xLo = 20 + 0.5 * a * 32 * 32
  const x = s < 32 ? 20 + 0.5 * a * s * s : xLo + 72 * (s - 32)
  const y = s < 32 ? 0 : Math.min(900, (s - 32) * 9)
  return { x, y, z: 0, yaw: 0, pitch: s < 28 ? 0 : 0.16, roll: 0, kt: 0, altFt: y / 0.3048, crashed: false, onGround: s < 32, gone: s > 90 }
}

export const EPR_IND = 2.04
export const EPR_ACT = 1.7
