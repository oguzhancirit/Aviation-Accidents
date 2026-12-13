import { CameraControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, SMAA, Vignette } from '@react-three/postprocessing'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import ViewOffset from '../lib/ViewOffset'
import { useStore } from '../store'
import { LabelProjector, type Label3D } from './labels'
import { audio } from '../lib/audio'

export type V3 = [number, number, number]
export type StaticCam = { pos: V3; target: V3; fov?: number }
/** zaman → kamera konumu/hedefi (takip ve kokpit kipleri); snap: yumuşatmasız (kokpit) */
export type FollowCam = (t: number) => { pos: THREE.Vector3; target: THREE.Vector3; fov?: number; snap?: boolean; up?: THREE.Vector3 }

/** Gölge ışığının ve sis hesabının odaklandığı nokta */
export const shellFocus = new THREE.Vector3()

function Rig({ statics, follows, fog }: { statics: Record<string, StaticCam>; follows: Record<string, FollowCam>; fog?: (t: number, cam: string, camY: number) => [number, number] }) {
  const controls = useRef<CameraControls>(null)
  const { camera, scene } = useThree()
  const preset = useStore((s) => s.cameraOverride ?? s.camera)
  const smooth = useRef(new THREE.Vector3())
  const smoothT = useRef(new THREE.Vector3())
  const first = useRef(true)
  const tv = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    const p = statics[preset]
    const c = controls.current
    if (!c) return
    c.enabled = !!p
    if (p) {
      c.setLookAt(...p.pos, ...p.target, !first.current)
      first.current = false
    } else smooth.current.set(0, 0, 0)
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = p?.fov ?? 45
    cam.updateProjectionMatrix()
  }, [preset, camera, statics])

  useFrame((_, dt) => {
    const t = useStore.getState().simT
    if (fog && scene.fog) {
      const [n, f] = fog(t, preset, camera.position.y)
      const fg = scene.fog as THREE.Fog
      fg.near = THREE.MathUtils.lerp(fg.near, n, 0.1)
      fg.far = THREE.MathUtils.lerp(fg.far, f, 0.1)
    }
    if (statics[preset]) {
      controls.current?.getTarget(tv)
      shellFocus.copy(tv)
      camera.up.set(0, 1, 0)
      return
    }
    const f = follows[preset]
    if (!f) return
    const r = f(t)
    shellFocus.copy(r.target)
    const k = r.snap ? 1 : 1 - Math.exp(-dt * 3)
    if (smooth.current.lengthSq() === 0 || camera.position.distanceTo(r.pos) > 4000) {
      smooth.current.copy(r.pos)
      smoothT.current.copy(r.target)
    }
    smooth.current.lerp(r.pos, k)
    smoothT.current.lerp(r.target, k)
    camera.position.copy(smooth.current)
    if (r.up) camera.up.copy(r.up)
    else camera.up.set(0, 1, 0)
    camera.lookAt(smoothT.current)
    const cam = camera as THREE.PerspectiveCamera
    const fov = r.fov ?? 45
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
  })
  return <CameraControls ref={controls} minDistance={10} maxDistance={90000} maxPolarAngle={Math.PI / 2.02} />
}

function Clock({ end, slowMo }: { end: number; slowMo?: [number, number] }) {
  useFrame((_, dt) => {
    const s = useStore.getState()
    if (!s.playing) return
    const slow = slowMo && s.speed === 1 && s.simT > slowMo[0] && s.simT < slowMo[1] ? 0.5 : 1
    let rate = s.speed * slow
    // boş süre: aralığın ortası ≈ 5 saniyede geçilir, kenarlarda 2 sn normal hız
    // anlatıcı konuşurken sahne gerçek hızda akar; boş süre ancak anlatım bitince hızlı geçilir
    const gap = audio.narrating() ? undefined : s.gaps.find(([a, b]) => s.simT >= a + 2 && s.simT < b - 2)
    if (gap) rate = Math.max(rate, (gap[1] - gap[0] - 4) / 5)
    let t = s.simT + Math.min(dt, 0.1) * rate
    if (gap && t > gap[1] - 2) t = gap[1] - 2
    if (s.holdAt != null && t >= s.holdAt) {
      if (s.simT !== s.holdAt) useStore.setState({ simT: Math.max(s.simT, s.holdAt) })
      return
    }
    if (s.playUntil != null && t >= s.playUntil) {
      useStore.setState({ simT: s.playUntil, playing: false, playUntil: null })
      return
    }
    if (t >= end) {
      t = end
      useStore.setState({ simT: t, playing: false })
      return
    }
    useStore.setState({ simT: t })
  })
  return null
}

export default function SceneShell({
  active,
  labels,
  statics,
  follows,
  initial,
  background,
  fog,
  fogColor,
  end,
  slowMo,
  exposure = 1,
  bloom = 0.9,
  children,
}: {
  active: boolean
  labels: Label3D[]
  statics: Record<string, StaticCam>
  follows: Record<string, FollowCam>
  initial: string
  background: string
  fogColor: string
  fog?: (t: number, cam: string, camY: number) => [number, number]
  end: number
  slowMo?: [number, number]
  exposure?: number
  bloom?: number
  children: ReactNode
}) {
  const start = statics[initial] ?? Object.values(statics)[0]
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      shadows
      camera={{ position: start.pos, fov: 45, near: 0.5, far: 120000 }}
      dpr={[1, 1.75]}
      gl={{ antialias: false, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: exposure, powerPreference: 'high-performance', logarithmicDepthBuffer: true }}
    >
      <color attach="background" args={[background]} />
      <fog attach="fog" args={[fogColor, 2000, 60000]} />
      {children}
      <Rig statics={statics} follows={follows} fog={fog} />
      <Clock end={end} slowMo={slowMo} />
      <LabelProjector labels={labels} />
      <ViewOffset left={452} right={392} minWidth={760} />
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom mipmapBlur intensity={bloom} luminanceThreshold={0.7} luminanceSmoothing={0.25} />
        <SMAA />
        <Vignette offset={0.25} darkness={0.55} />
      </EffectComposer>
    </Canvas>
  )
}

/* ---------- ortak efektler ---------- */

export function softTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.4, 'rgba(255,255,255,0.5)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

/** Bir noktada zamanla büyüyüp sönen sıçrama / patlama bulutu */
export function Burst({ at, t0, size, color, tex, count = 30, life = 6, rise = 4, additive = false }: { at: V3; t0: number; size: number; color: string; tex: THREE.Texture; count?: number; life?: number; rise?: number; additive?: boolean }) {
  const ref = useRef<THREE.Group>(null)
  const parts = useMemo(() => {
    let s = Math.round(t0 * 7 + size)
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    return Array.from({ length: count }, () => [rnd() - 0.5, rnd(), rnd() - 0.5, rnd()] as const)
  }, [t0, size, count])
  useFrame(() => {
    const t = useStore.getState().simT - t0
    const g = ref.current
    if (!g) return
    g.visible = t > 0 && t < life
    if (!g.visible) return
    g.children.forEach((c, i) => {
      const [dx, dy, dz, r] = parts[i]
      const grow = 1 - Math.exp(-t * 2)
      c.position.set(dx * size * 1.8 * grow, (0.2 + dy) * size * grow + t * rise, dz * size * 1.8 * grow)
      const sc = size * (0.4 + r * 0.6) * (0.3 + grow)
      c.scale.set(sc, sc, 1)
      ;((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - t / life) * 0.85
    })
  })
  return (
    <group ref={ref} position={at}>
      {parts.map((_, i) => (
        <sprite key={i}>
          <spriteMaterial map={tex} color={color} transparent depthWrite={false} blending={additive ? THREE.AdditiveBlending : THREE.NormalBlending} toneMapped={!additive} />
        </sprite>
      ))}
    </group>
  )
}

/** Çarpışma noktasından savrulan enkaz parçaları (deterministik) */
export function DebrisField({ at, t0, dir, n = 120, speed = 60, color = '#9aa0a6', spread = 30 }: { at: V3; t0: number; dir: [number, number]; n?: number; speed?: number; color?: string; spread?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const parts = useMemo(() => {
    let s = 977
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    return Array.from({ length: n }, () => ({
      v: speed * (0.3 + rnd() * 0.9),
      a: (rnd() - 0.5) * 0.9,
      vy: 4 + rnd() * 18,
      sz: 0.3 + rnd() * 1.8,
      spin: rnd() * 7,
      o: [(rnd() - 0.5) * spread, (rnd() - 0.5) * spread * 0.5] as const,
    }))
  }, [n, speed, spread])
  const m = useMemo(() => new THREE.Matrix4(), [])
  const q = useMemo(() => new THREE.Quaternion(), [])
  const e = useMemo(() => new THREE.Euler(), [])
  const p = useMemo(() => new THREE.Vector3(), [])
  const sc = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    const t = useStore.getState().simT - t0
    const g = ref.current
    if (!g) return
    g.visible = t > 0
    if (t <= 0) return
    const base = Math.atan2(dir[1], dir[0])
    parts.forEach((d, i) => {
      const tt = Math.min(t, 6)
      const k = 1 - Math.exp(-tt * 0.7)
      const ang = base + d.a
      const dist = (d.v / 0.7) * k
      let y = at[1] + d.vy * tt - 4.9 * tt * tt
      if (y < at[1] - 1 + d.sz * 0.2) y = at[1] - 1 + d.sz * 0.2
      p.set(at[0] + d.o[0] + Math.cos(ang) * dist, y, at[2] + d.o[1] + Math.sin(ang) * dist)
      e.set(d.spin * tt, d.spin * 0.6 * tt, 0)
      q.setFromEuler(e)
      sc.set(d.sz, d.sz * 0.25, d.sz * 0.7)
      m.compose(p, q, sc)
      g.setMatrixAt(i, m)
    })
    g.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]} castShadow frustumCulled={false}>
      <boxGeometry />
      <meshStandardMaterial color={color} roughness={0.6} metalness={0.5} />
    </instancedMesh>
  )
}
