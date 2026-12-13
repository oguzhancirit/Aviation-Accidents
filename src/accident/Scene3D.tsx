import { CameraControls, Environment, Lightformer } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, SMAA, Vignette } from '@react-three/postprocessing'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { CameraPreset } from '../data/types'
import ViewOffset from '../lib/ViewOffset'
import { mulberry } from '../lib/noise'
import { useStore } from '../store'
import Airport from './Airport'
import Boeing747, { KLM_LIVERY, PANAM_LIVERY } from './Boeing747'
import Environment3D, { cloudTexture } from './Environment3D'
import { LabelProjector, type Label3D } from './labels'
import { IMPACT_T, klmState, panamState, visibility, type AcState } from './paths'
import { audio } from '../lib/audio'

export const STATIC: Partial<Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number]; fov?: number }>> = {
  top: { pos: [700, 1150, 1650], target: [1750, 0, -180] },
  overview: { pos: [2650, 300, 640], target: [1850, 0, -120] },
  apron: { pos: [640, 30, -548], target: [410, 3, -335] },
  tower: { pos: [702, 27.2, -521], target: [900, 0, -120], fov: 46 },
  c3: { pos: [1330, 150, -400], target: [1620, 0, -50] },
  impact: { pos: [1840, 40, 190], target: [2000, 9, -6] },
}

const FOG = '#c7ced4'
const focus = new THREE.Vector3(1700, 0, -150)

function puffTexture() {
  const base = cloudTexture(256, 3, 9, 0.3)
  const src = base.image as HTMLCanvasElement
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.drawImage(src, 0, 0)
  g.globalCompositeOperation = 'destination-in'
  const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128)
  grd.addColorStop(0, 'rgba(0,0,0,1)')
  grd.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function softTexture() {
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

/** Yer seviyesinde, pist boyunca sürüklenen sis kümeleri */
function FogBanks({ tex }: { tex: THREE.Texture }) {
  const group = useRef<THREE.Group>(null)
  const banks = useMemo(() => {
    const rnd = mulberry(11)
    return Array.from({ length: 220 }, () => ({
      x: -900 + rnd() * 5400,
      z: -800 + rnd() * 1300,
      y: 3 + rnd() * 22,
      s: 120 + rnd() * 200,
      sp: 1.5 + rnd() * 3,
      r: rnd() * Math.PI,
    }))
  }, [])
  useFrame(({ camera }) => {
    const t = useStore.getState().simT
    const v = visibility(t)
    // kuşbakışında sis kümeleri yeri örtmesin
    const above = THREE.MathUtils.smoothstep(camera.position.y, 120, 500)
    const dens = THREE.MathUtils.clamp((1600 - v) / 1300, 0.1, 1) * (1 - above * 0.75)
    group.current?.children.forEach((s, i) => {
      const b = banks[i]
      s.position.x = ((b.x + t * b.sp + 900) % 5400) - 900
      const m = (s as THREE.Sprite).material as THREE.SpriteMaterial
      m.opacity = 0.24 * dens
    })
  })
  return (
    <group ref={group}>
      {banks.map((b, i) => (
        <sprite key={i} position={[b.x, b.y, b.z]} scale={[b.s, b.s * 0.38, 1]}>
          <spriteMaterial map={tex} color="#d6dce0" transparent depthWrite={false} opacity={0.2} rotation={b.r} />
        </sprite>
      ))}
    </group>
  )
}

function Fire({ tex, puff, intensity, spread = 1 }: { tex: THREE.Texture; puff: THREE.Texture; intensity: number; spread?: number }) {
  const g = useRef<THREE.Group>(null)
  const parts = useMemo(() => {
    const rnd = mulberry(Math.round(spread * 100))
    return Array.from({ length: 70 }, (_, i) => ({
      x: (rnd() - 0.5) * 60 * spread,
      z: (rnd() - 0.5) * 34,
      p: rnd(),
      smoke: i % 3 === 0,
    }))
  }, [spread])
  useFrame(({ clock }) => {
    if (!g.current) return
    g.current.visible = intensity > 0.01
    g.current.children.forEach((c, i) => {
      if (!(c instanceof THREE.Sprite)) return
      const p = parts[i]
      const k = (clock.elapsedTime * (p.smoke ? 0.12 : 0.8) + p.p) % 1
      c.position.set(p.x + (p.smoke ? k * 60 : 0), (p.smoke ? 14 : 1.5) + k * (p.smoke ? 260 : 22), p.z)
      const s = (p.smoke ? 30 + k * 140 : 9 + (1 - k) * 16) * intensity
      c.scale.set(s, s, 1)
      ;(c.material as THREE.SpriteMaterial).opacity = (p.smoke ? 0.6 * (1 - k * 0.8) : 0.95 * (1 - k)) * intensity
    })
  })
  return (
    <group ref={g}>
      {parts.map((p, i) => (
        <sprite key={i}>
          <spriteMaterial
            map={p.smoke ? puff : tex}
            color={p.smoke ? '#262524' : i % 2 ? '#ff6a10' : '#ffb340'}
            transparent
            depthWrite={false}
            blending={p.smoke ? THREE.NormalBlending : THREE.AdditiveBlending}
            toneMapped={false}
          />
        </sprite>
      ))}
      <pointLight color="#ff7a20" intensity={intensity * 90000} distance={700} decay={2} position={[0, 18, 0]} />
    </group>
  )
}

/** Çarpışma anındaki ateş topu (KLM yakıtı) */
function Fireball({ at, t0, size, tex }: { at: [number, number, number]; t0: number; size: number; tex: THREE.Texture }) {
  const ref = useRef<THREE.Group>(null)
  const parts = useMemo(() => {
    const rnd = mulberry(Math.round(t0))
    return Array.from({ length: 26 }, () => [rnd() - 0.5, rnd(), rnd() - 0.5, rnd()] as const)
  }, [t0])
  useFrame(() => {
    const t = useStore.getState().simT - t0
    if (!ref.current) return
    ref.current.visible = t > 0 && t < 7
    if (!ref.current.visible) return
    ref.current.children.forEach((c, i) => {
      const [dx, dy, dz, r] = parts[i]
      const grow = 1 - Math.exp(-t * 2.2)
      c.position.set(dx * size * 1.6 * grow, (0.3 + dy) * size * grow + t * 6, dz * size * grow)
      const s = size * (0.5 + r * 0.6) * (0.3 + grow)
      c.scale.set(s, s, 1)
      const m = (c as THREE.Sprite).material as THREE.SpriteMaterial
      m.opacity = Math.max(0, 1 - t / 6) * 0.9
      m.color.setHSL(0.07 - Math.min(t, 3) * 0.02, 1, 0.55 - Math.min(t, 5) * 0.07)
    })
  })
  return (
    <group ref={ref} position={at}>
      {parts.map((_, i) => (
        <sprite key={i}>
          <spriteMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      ))}
    </group>
  )
}

/** Enkaz parçaları: çarpışma noktasından KLM'nin hareket yönünde (−x) savrulur; zamana göre deterministik */
function Debris() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const N = 140
  const parts = useMemo(() => {
    const rnd = mulberry(77)
    return Array.from({ length: N }, () => ({
      vx: -(25 + rnd() * 70),
      vy: 6 + rnd() * 24,
      vz: (rnd() - 0.5) * 40,
      s: 0.4 + rnd() * 2.2,
      spin: rnd() * 8,
      ox: (rnd() - 0.5) * 20,
      oz: -6 + (rnd() - 0.5) * 8,
    }))
  }, [])
  const m = useMemo(() => new THREE.Matrix4(), [])
  const q = useMemo(() => new THREE.Quaternion(), [])
  const e = useMemo(() => new THREE.Euler(), [])
  useFrame(() => {
    const t = useStore.getState().simT - IMPACT_T
    if (!ref.current) return
    ref.current.visible = t > 0
    if (t <= 0) return
    parts.forEach((p, i) => {
      // basit balistik + sürtünme; yere değince durur
      const tt = Math.min(t, 6)
      const k = 1 - Math.exp(-tt * 0.6)
      const x = 1966 + p.ox + (p.vx / 0.6) * k
      let y = 12 + p.vy * tt - 4.9 * tt * tt
      const z = p.oz + (p.vz / 0.6) * k
      if (y < p.s * 0.3) y = p.s * 0.3
      e.set(p.spin * tt, p.spin * 0.7 * tt, 0)
      q.setFromEuler(e)
      m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(p.s, p.s * 0.25, p.s * 0.8))
      ref.current!.setMatrixAt(i, m)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} castShadow>
      <boxGeometry />
      <meshStandardMaterial color="#8d9196" roughness={0.6} metalness={0.5} />
    </instancedMesh>
  )
}

/** KLM'nin kuyruğu piste sürtünürken çıkan kıvılcımlar */
function TailSparks({ tex }: { tex: THREE.Texture }) {
  const ref = useRef<THREE.Group>(null)
  const parts = useMemo(() => {
    const rnd = mulberry(5)
    return Array.from({ length: 40 }, () => [rnd(), rnd() - 0.5, rnd()] as const)
  }, [])
  useFrame(({ clock }) => {
    const t = useStore.getState().simT
    const on = t > IMPACT_T - 2.6 && t < IMPACT_T - 0.4
    if (!ref.current) return
    ref.current.visible = on
    if (!on) return
    const s = klmState(t)
    ref.current.position.set(s.x + 33, 0.4, s.z)
    ref.current.children.forEach((c, i) => {
      const [a, b, r] = parts[i]
      const k = (clock.elapsedTime * 3 + a) % 1
      c.position.set(k * 30, k * (1 - k) * 6 * r, b * 4 + b * k * 8)
      const sc = 0.8 + (1 - k) * 1.5
      c.scale.set(sc, sc, 1)
    })
  })
  return (
    <group ref={ref}>
      {parts.map((_, i) => (
        <sprite key={i}>
          <spriteMaterial map={tex} color="#ffd27a" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      ))}
    </group>
  )
}

/** Kuyruk sürtme izi: pistte yaklaşık 20 m'lik iz (görsel temsil) */
function ScrapeMark() {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const t = useStore.getState().simT
    if (!ref.current) return
    ref.current.visible = t > IMPACT_T - 2
    const s0 = klmState(IMPACT_T - 2.6)
    const s1 = klmState(Math.min(t, IMPACT_T - 0.4))
    const len = Math.max(0.1, s0.x - s1.x)
    ref.current.scale.set(len, 1, 1)
    ref.current.position.set(s1.x + 33 + len / 2, 0.09, 0)
  })
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1, 1.6]} />
      <meshBasicMaterial color="#1b1b1b" transparent opacity={0.75} />
    </mesh>
  )
}

function FuelTruck({ x, z, rot = 0 }: { x: number; z: number; rot?: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    if (ref.current) ref.current.visible = useStore.getState().simT < 110
  })
  return (
    <group ref={ref} position={[x, 0, z]} rotation={[0, rot, 0]}>
      <mesh position={[4.5, 1.6, 0]} castShadow>
        <boxGeometry args={[2.4, 2.6, 2.5]} />
        <meshStandardMaterial color="#d8d4c8" roughness={0.6} />
      </mesh>
      <mesh position={[-1.2, 1.9, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[1.25, 1.25, 8.5, 20]} />
        <meshStandardMaterial color="#e9e6df" roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh position={[-1.2, 0.5, 0]}>
        <boxGeometry args={[11, 0.5, 2.2]} />
        <meshStandardMaterial color="#2b2b2b" />
      </mesh>
      {[-4.5, -2.5, 4.4].map((wx) =>
        [1, -1].map((s) => (
          <mesh key={`${wx}${s}`} position={[wx, 0.5, s * 1.15]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.5, 0.5, 0.4, 12]} />
            <meshStandardMaterial color="#111" />
          </mesh>
        )),
      )}
    </group>
  )
}

function useForceUpdate() {
  const [n, set] = useState(0)
  const f = useCallback(() => set((x) => x + 1), [])
  return [n, f] as const
}

function Aircraft({ which }: { which: 'klm' | 'panam' }) {
  const g = useRef<THREE.Group>(null)
  const liv = which === 'klm' ? KLM_LIVERY : PANAM_LIVERY
  const cam = useStore((s) => s.cameraOverride ?? s.camera)
  const vis = useRef({ lights: false, dmg: 0, torn: false })
  const [, force] = useForceUpdate()

  useFrame(() => {
    const t = useStore.getState().simT
    const s: AcState = which === 'klm' ? klmState(t) : panamState(t)
    if (g.current) {
      g.current.position.set(s.x, s.y, s.z)
      g.current.rotation.set(0, s.yaw, 0)
      g.current.rotateZ(s.pitch)
      g.current.rotateX(s.roll)
    }
    const dmg = Math.round(Math.min(1, s.fire * 1.2) * 10) / 10
    const torn = which === 'panam' && t > IMPACT_T
    if (s.landingLights !== vis.current.lights || dmg !== vis.current.dmg || torn !== vis.current.torn) {
      vis.current = { lights: s.landingLights, dmg, torn }
      force()
    }
  })

  return (
    <group ref={g}>
      <Boeing747
        livery={liv}
        landingLights={vis.current.lights}
        beams={!(which === 'klm' && cam === 'klmCockpit')}
        damage={vis.current.dmg}
        roofTorn={vis.current.torn}
      />
    </group>
  )
}

function FireAt({ which, tex, puff }: { which: 'klm' | 'panam'; tex: THREE.Texture; puff: THREE.Texture }) {
  const g = useRef<THREE.Group>(null)
  const inten = useRef(0)
  const [, force] = useForceUpdate()
  useFrame(() => {
    const t = useStore.getState().simT
    const s = which === 'klm' ? klmState(t) : panamState(t)
    g.current?.position.set(s.x, 0, s.z)
    const q = Math.round(s.fire * 10) / 10
    if (q !== inten.current) {
      inten.current = q
      force()
    }
  })
  return (
    <group ref={g}>
      <Fire tex={tex} puff={puff} intensity={inten.current} spread={which === 'klm' ? 1.5 : 1} />
    </group>
  )
}

function CameraRig() {
  const controls = useRef<CameraControls>(null)
  const { camera, scene } = useThree()
  const preset = useStore((s) => s.cameraOverride ?? s.camera)
  const smooth = useRef(new THREE.Vector3())
  const smoothT = useRef(new THREE.Vector3())
  const first = useRef(true)
  const tv = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    const p = STATIC[preset]
    const c = controls.current
    if (!c) return
    c.enabled = !!p
    if (p) {
      c.setLookAt(...p.pos, ...p.target, !first.current)
      first.current = false
    } else smooth.current.set(0, 0, 0)
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = p?.fov ?? (preset.endsWith('Cockpit') ? 58 : 42)
    cam.updateProjectionMatrix()
  }, [preset, camera])

  useFrame((_, dt) => {
    const t = useStore.getState().simT
    const vis = visibility(t)
    const fog = scene.fog as THREE.Fog
    const ground = preset === 'tower' || preset === 'klmCockpit' || preset === 'panamCockpit' || preset === 'apron'
    // kuşbakışı: meydan yerleşimi okunabilsin diye sis uzağa itilir (sis yer görünümlerinde hissedilir)
    const aerial = camera.position.y > 300
    const far = ground ? vis * 1.35 : aerial ? 16000 : Math.max(2600, vis * 6)
    fog.near = THREE.MathUtils.lerp(fog.near, ground ? 10 : aerial ? 2200 : 300, 0.1)
    fog.far = THREE.MathUtils.lerp(fog.far, far, 0.08)

    if (STATIC[preset]) {
      controls.current?.getTarget(tv)
      focus.copy(tv)
      return
    }
    const s = preset.startsWith('klm') ? klmState(t) : panamState(t)
    const dir = new THREE.Vector3(Math.cos(s.yaw), 0, -Math.sin(s.yaw))
    const left = new THREE.Vector3(dir.z, 0, -dir.x)
    let pos: THREE.Vector3
    let tgt: THREE.Vector3
    if (preset === 'klmCockpit' || preset === 'panamCockpit') {
      // kaptan koltuğu: sol taraf, göz yüksekliği ≈ 8,8 m
      pos = new THREE.Vector3(s.x, s.y + 8.8, s.z).addScaledVector(dir, 31.5).addScaledVector(left, 0.55)
      tgt = pos.clone().addScaledVector(dir, 400).setY(s.y + 3)
    } else {
      pos = new THREE.Vector3(s.x, 45, s.z).addScaledVector(dir, -140).addScaledVector(left, 70)
      tgt = new THREE.Vector3(s.x, 6, s.z).addScaledVector(dir, 50)
    }
    focus.set(s.x, 0, s.z)
    const k = 1 - Math.exp(-dt * (preset.endsWith('Cockpit') ? 40 : 3))
    if (smooth.current.lengthSq() === 0 || camera.position.distanceTo(pos) > 2500) {
      smooth.current.copy(pos)
      smoothT.current.copy(tgt)
    }
    smooth.current.lerp(pos, k)
    smoothT.current.lerp(tgt, k)
    camera.position.copy(smooth.current)
    camera.lookAt(smoothT.current)
  })

  return <CameraControls ref={controls} minDistance={20} maxDistance={6000} maxPolarAngle={Math.PI / 2.02} />
}

function SunAndShadow() {
  const light = useRef<THREE.DirectionalLight>(null)
  const { scene } = useThree()
  useEffect(() => {
    if (light.current) scene.add(light.current.target)
  }, [scene])
  useFrame(() => {
    const l = light.current
    if (!l) return
    l.position.set(focus.x - 260, 520, focus.z + 300)
    l.target.position.copy(focus)
    l.target.updateMatrixWorld()
  })
  return (
    <directionalLight
      ref={light}
      castShadow
      intensity={1.15}
      color="#f4efe6"
      shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-260}
      shadow-camera-right={260}
      shadow-camera-top={260}
      shadow-camera-bottom={-260}
      shadow-camera-near={10}
      shadow-camera-far={1500}
      shadow-bias={-0.0004}
      shadow-normalBias={0.6}
    />
  )
}

function Clock() {
  useFrame((_, dt) => {
    const s = useStore.getState()
    if (!s.playing) return
    // çarpışmaya yakın 1×'te ağır çekim
    const slow = s.speed === 1 && s.simT > IMPACT_T - 7 && s.simT < IMPACT_T + 3 ? 0.5 : 1
    let rate = s.speed * slow
    // boş süre: aralığın ortası ≈ 5 saniyede geçilir (SceneShell ile aynı kural)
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
    if (t >= 690) {
      t = 690
      useStore.setState({ simT: t, playing: false })
      return
    }
    useStore.setState({ simT: t })
  })
  return null
}

function Effects() {
  const { size } = useThree()
  const mobile = size.width < 760
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {mobile ? <></> : <N8AO aoRadius={6} intensity={2.2} distanceFalloff={1.2} halfRes quality="performance" color="#20262c" />}
      <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.82} luminanceSmoothing={0.2} />
      <SMAA />
      <Vignette offset={0.25} darkness={0.55} />
    </EffectComposer>
  )
}

export default function Scene3D({ active = true, labels }: { active?: boolean; labels: Label3D[] }) {
  const tex = useMemo(softTexture, [])
  const puff = useMemo(puffTexture, [])
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      shadows="soft"
      camera={{ position: STATIC.top!.pos, fov: 42, near: 0.5, far: 60000 }}
      dpr={[1, 1.75]}
      gl={{ antialias: false, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={[FOG]} />
      <fog attach="fog" args={[FOG, 300, 9000]} />
      <hemisphereLight args={['#e6ecf2', '#5a6450', 1.25]} />
      <SunAndShadow />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.6} color="#eef2f6" scale={[60, 20, 1]} position={[0, 30, 0]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={0.7} color="#cfd6dc" scale={[80, 10, 1]} position={[0, 4, -40]} />
        <Lightformer form="rect" intensity={0.5} color="#b8c0c6" scale={[80, 10, 1]} position={[0, 4, 40]} rotation-y={Math.PI} />
        <Lightformer form="rect" intensity={0.3} color="#6d7660" scale={[80, 80, 1]} position={[0, -10, 0]} rotation-x={-Math.PI / 2} />
      </Environment>
      <Environment3D />
      <Airport />
      <Aircraft which="klm" />
      <Aircraft which="panam" />
      <FuelTruck x={300} z={-300} rot={0} />
      <FuelTruck x={290} z={-360} rot={Math.PI} />
      <FireAt which="klm" tex={tex} puff={puff} />
      <FireAt which="panam" tex={tex} puff={puff} />
      <Fireball at={[1966, 12, -8]} t0={IMPACT_T} size={34} tex={tex} />
      <Fireball at={[1560, 6, 8]} t0={IMPACT_T + 2.6} size={60} tex={tex} />
      <Debris />
      <TailSparks tex={tex} />
      <ScrapeMark />
      <FogBanks tex={puff} />
      <CameraRig />
      <Clock />
      <LabelProjector labels={labels} />
      <ViewOffset left={452} right={392} minWidth={760} />
      <Effects />
    </Canvas>
  )
}
