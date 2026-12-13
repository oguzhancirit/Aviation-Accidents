import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { fbm, mulberry } from '../lib/noise'
import { useStore } from '../store'
import { FT, type FlightState } from './flightPath'

const qa = new THREE.Quaternion()
const qb = new THREE.Quaternion()
const eu = new THREE.Euler()
/** uçak yönelimi: baş (y), yunuslama (yerel z), yatış (yerel x) */
export function acQuat(yaw: number, pitch: number, roll: number, out = new THREE.Quaternion()) {
  out.setFromEuler(eu.set(0, yaw, 0))
  qa.setFromEuler(eu.set(0, 0, pitch))
  qb.setFromEuler(eu.set(roll, 0, 0))
  return out.multiply(qa).multiply(qb)
}

/** Gece göğü; ufukta şehir ışığı parıltısı (glow yönü: dünya xz) */
export function NightSky({ glow = [1, 0], glowColor = [0.2, 0.11, 0.05], top = [0.006, 0.01, 0.022], horizon = [0.03, 0.045, 0.08], ground = [0.012, 0.016, 0.014] }: {
  glow?: [number, number]
  glowColor?: [number, number, number]
  top?: [number, number, number]
  horizon?: [number, number, number]
  ground?: [number, number, number]
}) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uGlow: { value: new THREE.Vector3(glow[0], 0, glow[1]).normalize() },
          uGlowC: { value: new THREE.Color(...glowColor) },
          uTop: { value: new THREE.Color(...top) },
          uHor: { value: new THREE.Color(...horizon) },
          uGround: { value: new THREE.Color(...ground) },
        },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying vec3 vDir; uniform vec3 uGlow; uniform vec3 uGlowC; uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uGround;
          void main(){
            float h = max(vDir.y, 0.0);
            vec3 c = mix(uHor, uTop, pow(h, 0.45));
            float g = max(dot(normalize(vec3(vDir.x, 0.0, vDir.z)), uGlow), 0.0);
            c += uGlowC * pow(g, 6.0) * exp(-h * 22.0);
            if (vDir.y < 0.0) c = uGround;
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  return (
    <mesh scale={100000} material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[1, 32, 16]} />
    </mesh>
  )
}

/** Şehir ışıkları: elips biçimli, kenarı gürültülü sönen yerleşim lekeleri */
export function CityLights({ blobs, seed = 7, size = 2.2, exclude }: {
  blobs: { x: number; z: number; rx: number; rz: number; n: number; grid?: number }[]
  seed?: number
  size?: number
  /** ışık konmayacak dikdörtgenler [x0, z0, x1, z1] */
  exclude?: [number, number, number, number][]
}) {
  const geo = useMemo(() => {
    const rnd = mulberry(seed)
    const pts: number[] = []
    const cols: number[] = []
    const c = new THREE.Color()
    for (const b of blobs) {
      const grid = b.grid ?? 150
      for (let i = 0; i < b.n; i++) {
        const x = b.x + (rnd() * 2 - 1) * b.rx * 1.3
        const z = b.z + (rnd() * 2 - 1) * b.rz * 1.3
        const r = Math.hypot((x - b.x) / b.rx, (z - b.z) / b.rz) + (fbm(x / 5000, z / 5000, 3, seed) - 0.5) * 0.7
        if (r > 1 || rnd() > (1 - r) * 0.95) continue
        if (exclude?.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) continue
        const g = rnd() < 0.55
        pts.push(g ? Math.round(x / grid) * grid : x, 3 + rnd() * 6, g ? z : Math.round(z / grid) * grid)
        c.set(rnd() < 0.72 ? '#ffb15c' : rnd() < 0.5 ? '#fff1d2' : '#c9dcff')
        cols.push(c.r, c.g, c.b)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
    return g
  }, [blobs, seed, exclude])
  return (
    <points geometry={geo}>
      <pointsMaterial size={size} sizeAttenuation={false} vertexColors fog={false} toneMapped={false} transparent opacity={0.9} />
    </points>
  )
}

/** İrtifa perdesi: uçuş yolunun altında, renk = seçili irtifaya göre (yeşil → kırmızı); seçili irtifa kesik çizgi */
export function AltitudeCurtain({ samples, step, refFt, start = 0, hideCams = ['cockpit'], trail }: {
  samples: FlightState[]
  step: number
  refFt: number
  start?: number
  hideCams?: string[]
  /** perde yalnızca son `trail` saniyeyi gösterir (üst üste binen bekleme turları için) */
  trail?: number
}) {
  const { geo, line, ref, ground } = useMemo(() => {
    const n = samples.length
    const pos = new Float32Array(n * 6)
    const col = new Float32Array(n * 6)
    const lp = new Float32Array(n * 3)
    const lc = new Float32Array(n * 3)
    const r2 = new Float32Array(n * 3)
    const gp = new Float32Array(n * 3)
    const c = new THREE.Color()
    const hi = new THREE.Color('#3fd08a')
    const mid = new THREE.Color('#ffb020')
    const lo = new THREE.Color('#ff4a3a')
    samples.forEach((s, i) => {
      const k = s.altFt / refFt
      c.copy(k > 0.5 ? mid.clone().lerp(hi, Math.min(1, (k - 0.5) * 2)) : lo.clone().lerp(mid, k * 2))
      pos.set([s.x, s.y, s.z, s.x, 0.5, s.z], i * 6)
      col.set([c.r, c.g, c.b, c.r * 0.3, c.g * 0.3, c.b * 0.3], i * 6)
      lp.set([s.x, s.y, s.z], i * 3)
      lc.set([c.r, c.g, c.b], i * 3)
      r2.set([s.x, refFt * FT, s.z], i * 3)
      gp.set([s.x, 3, s.z], i * 3)
    })
    const idx: number[] = []
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setIndex(idx)
    const mk = (a: Float32Array, cc?: Float32Array) => {
      const b = new THREE.BufferGeometry()
      b.setAttribute('position', new THREE.BufferAttribute(a, 3))
      if (cc) b.setAttribute('color', new THREE.BufferAttribute(cc, 3))
      return b
    }
    return { geo: g, line: mk(lp, lc), ref: mk(r2), ground: mk(gp) }
  }, [samples, refFt])
  const refLine = useMemo(() => {
    const l = new THREE.Line(ref, new THREE.LineDashedMaterial({ color: '#cfe1ff', dashSize: 120, gapSize: 90, transparent: true, opacity: 0.55, fog: false }))
    l.computeLineDistances()
    return l
  }, [ref])
  const lines = useMemo(
    () => ({
      path: new THREE.Line(line, new THREE.LineBasicMaterial({ vertexColors: true, fog: false, toneMapped: false })),
      ground: new THREE.Line(ground, new THREE.LineBasicMaterial({ color: '#9fc3ff', transparent: true, opacity: 0.28, fog: false, toneMapped: false })),
    }),
    [line, ground],
  )
  useEffect(() => () => [geo, line, ref, ground].forEach((g) => g.dispose()), [geo, line, ref, ground])
  const group = useRef<THREE.Group>(null)
  useFrame(() => {
    const s = useStore.getState()
    const cam = s.cameraOverride ?? s.camera
    const n = Math.max(0, Math.min(Math.floor((s.simT - start) / step), samples.length - 1))
    const s0 = trail ? Math.max(0, n - Math.floor(trail / step)) : 0
    geo.setDrawRange(s0 * 6, (n - s0) * 6)
    line.setDrawRange(0, n + 1)
    ref.setDrawRange(s0, n + 1 - s0)
    if (group.current) group.current.visible = !hideCams.includes(cam)
  })
  return (
    <group ref={group}>
      <mesh geometry={geo} frustumCulled={false}>
        <meshBasicMaterial vertexColors transparent opacity={0.32} side={THREE.DoubleSide} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
      <primitive object={lines.path} />
      <primitive object={refLine} />
      <primitive object={lines.ground} />
    </group>
  )
}

/** Örneklenmiş orman: konik/küresel ağaçlar (tek InstancedMesh) */
export function Forest({ area, n, seed = 3, color = '#13190f', h = [10, 25], avoid }: {
  area: [number, number, number, number]
  n: number
  seed?: number
  color?: string
  h?: [number, number]
  avoid?: (x: number, z: number) => boolean
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = ref.current
    if (!m) return
    const rnd = mulberry(seed)
    const o = new THREE.Object3D()
    let k = 0
    for (let i = 0; i < n * 3 && k < n; i++) {
      const x = area[0] + rnd() * (area[2] - area[0])
      const z = area[1] + rnd() * (area[3] - area[1])
      if (avoid?.(x, z)) continue
      if (fbm(x / 900, z / 900, 3, seed) < 0.45) continue
      const hh = h[0] + rnd() * (h[1] - h[0])
      o.position.set(x, hh / 2, z)
      o.scale.set(hh * 0.28, hh / 2, hh * 0.28)
      o.rotation.y = rnd() * Math.PI
      o.updateMatrix()
      m.setMatrixAt(k++, o.matrix)
    }
    m.count = k
    m.instanceMatrix.needsUpdate = true
  }, [area, n, seed, h, avoid])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}>
      <coneGeometry args={[1, 2, 6]} />
      <meshStandardMaterial color={color} roughness={1} />
    </instancedMesh>
  )
}

/** Pist ışıkları (kenar + eşik) — x ekseni boyunca, merkez (cx, cz) */
export function RunwayLights({ cx, cz, len, w = 46, rot = 0 }: { cx: number; cz: number; len: number; w?: number; rot?: number }) {
  const pts = useMemo(() => {
    const a: number[] = []
    for (let x = -len / 2; x <= len / 2; x += 60) a.push(x, 0.6, -w / 2, x, 0.6, w / 2)
    for (let i = 1; i < 14; i++) a.push(-len / 2 - i * 30, 1, 0, len / 2 + i * 30, 1, 0)
    return new THREE.Float32BufferAttribute(a, 3)
  }, [len, w])
  return (
    <group position={[cx, 0, cz]} rotation={[0, rot, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.3, 0]}>
        <planeGeometry args={[len, w]} />
        <meshStandardMaterial color="#1d1f22" roughness={0.9} />
      </mesh>
      <points>
        <bufferGeometry attributes={{ position: pts }} />
        <pointsMaterial size={2.6} sizeAttenuation={false} color="#fff3d0" fog={false} toneMapped={false} />
      </points>
    </group>
  )
}
