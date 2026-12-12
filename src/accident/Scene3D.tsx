import { CameraControls, Html } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { CameraPreset } from '../data/types'
import { useStore } from '../store'
import Airport from './Airport'
import ViewOffset from '../lib/ViewOffset'
import Boeing747, { KLM_LIVERY, PANAM_LIVERY } from './Boeing747'
import { klmState, panamState, visibility, type AcState } from './paths'

const STATIC: Partial<Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }>> = {
  top: { pos: [1700, 3600, 1400], target: [1700, 0, -200] },
  overview: { pos: [2900, 700, 1100], target: [1950, 0, -120] },
  apron: { pos: [820, 150, -120], target: [470, 0, -360] },
  tower: { pos: [690, 31, -515], target: [1500, 0, -20] },
  c3: { pos: [1380, 260, -430], target: [1600, 0, -40] },
  impact: { pos: [1760, 70, 230], target: [2000, 8, -5] },
}

function softTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.45, 'rgba(255,255,255,0.55)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

/** Sürüklenen sis kümeleri: üstten bakan kamerada sisin konumunu ve yoğunluğunu gösterir */
function FogBanks({ tex }: { tex: THREE.Texture }) {
  const group = useRef<THREE.Group>(null)
  const banks = useMemo(() => {
    const r: { x: number; z: number; y: number; s: number; sp: number }[] = []
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 140; i++) {
      r.push({ x: -800 + rnd() * 5200, z: -900 + rnd() * 1500, y: 8 + rnd() * 70, s: 180 + rnd() * 320, sp: 2 + rnd() * 4 })
    }
    return r
  }, [])
  useFrame(() => {
    const t = useStore.getState().simT
    const v = visibility(t)
    const dens = THREE.MathUtils.clamp((1500 - v) / 1250, 0.08, 1)
    group.current?.children.forEach((s, i) => {
      const b = banks[i]
      // alçak bulutlar meydanın üzerinden batıdan doğuya kayar
      s.position.x = ((b.x + t * b.sp + 800) % 5200) - 800
      ;((s as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.22 * dens
    })
  })
  return (
    <group ref={group}>
      {banks.map((b, i) => (
        <sprite key={i} position={[b.x, b.y, b.z]} scale={[b.s, b.s * 0.45, 1]}>
          <spriteMaterial map={tex} color="#e6eaee" transparent depthWrite={false} opacity={0.2} />
        </sprite>
      ))}
    </group>
  )
}

function Fire({ tex, intensity, spread = 1 }: { tex: THREE.Texture; intensity: number; spread?: number }) {
  const g = useRef<THREE.Group>(null)
  const parts = useMemo(
    () => Array.from({ length: 36 }, (_, i) => ({ x: (Math.random() - 0.5) * 50 * spread, z: (Math.random() - 0.5) * 30, p: Math.random(), smoke: i % 3 === 0 })),
    [spread],
  )
  useFrame(({ clock }) => {
    if (!g.current) return
    g.current.visible = intensity > 0.01
    g.current.children.forEach((c, i) => {
      if (!(c instanceof THREE.Sprite)) return
      const p = parts[i]
      const k = (clock.elapsedTime * (p.smoke ? 0.25 : 0.9) + p.p) % 1
      c.position.set(p.x, (p.smoke ? 10 : 2) + k * (p.smoke ? 110 : 18), p.z)
      const s = (p.smoke ? 25 + k * 60 : 10 + (1 - k) * 12) * intensity
      c.scale.set(s, s, 1)
      ;(c.material as THREE.SpriteMaterial).opacity = (p.smoke ? 0.55 * (1 - k) : 0.9 * (1 - k)) * intensity
    })
  })
  return (
    <group ref={g}>
      {parts.map((p, i) => (
        <sprite key={i}>
          <spriteMaterial
            map={tex}
            color={p.smoke ? '#2c2c2e' : i % 2 ? '#ff7a1a' : '#ffc14d'}
            transparent
            depthWrite={false}
            blending={p.smoke ? THREE.NormalBlending : THREE.AdditiveBlending}
            toneMapped={false}
          />
        </sprite>
      ))}
      <pointLight color="#ff8a2a" intensity={intensity * 60000} distance={500} decay={2} position={[0, 20, 0]} />
    </group>
  )
}

function Aircraft({ which, tex }: { which: 'klm' | 'panam'; tex: THREE.Texture }) {
  const g = useRef<THREE.Group>(null)
  const label = useRef<HTMLDivElement>(null)
  const st = useRef<AcState>(which === 'klm' ? klmState(0) : panamState(0))
  const liv = which === 'klm' ? KLM_LIVERY : PANAM_LIVERY
  const cockpit = useStore((s) => s.cameraOverride ?? s.camera)
  const lightsRef = useRef(false)
  const [, force] = useForceUpdate()

  useFrame(() => {
    const t = useStore.getState().simT
    const s = which === 'klm' ? klmState(t) : panamState(t)
    st.current = s
    if (g.current) {
      g.current.position.set(s.x, s.y, s.z)
      g.current.rotation.set(0, s.yaw, 0)
      g.current.rotateZ(s.pitch)
      g.current.rotateX(s.roll)
    }
    if (s.landingLights !== lightsRef.current) {
      lightsRef.current = s.landingLights
      force()
    }
    if (label.current) {
      label.current.querySelector('.spd')!.textContent = s.speedKt > 1 ? `${Math.round(s.speedKt)} kt` : s.broken ? 'çarpışma' : 'duruyor'
    }
  })

  return (
    <>
      <group ref={g}>
        <Boeing747 livery={liv} landingLights={lightsRef.current} beams={!(which === 'klm' && cockpit === 'klmCockpit')} />
        <Html position={[0, 34, 0]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
          <div ref={label} className={`ac-tag ${which}`}>
            <b>{which === 'klm' ? 'KLM 4805' : 'Pan Am 1736'}</b>
            <span className="spd" />
          </div>
        </Html>
      </group>
      <FireFollower which={which} tex={tex} />
    </>
  )
}

function FireFollower({ which, tex }: { which: 'klm' | 'panam'; tex: THREE.Texture }) {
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
      <Fire tex={tex} intensity={inten.current} spread={which === 'klm' ? 1.4 : 1} />
    </group>
  )
}

function useForceUpdate() {
  const [n, set] = useState(0)
  const f = useCallback(() => set((x) => x + 1), [])
  return [n, f] as const
}

function CameraRig() {
  const controls = useRef<CameraControls>(null)
  const { camera, scene } = useThree()
  const preset = useStore((s) => s.cameraOverride ?? s.camera)
  const smooth = useRef(new THREE.Vector3())
  const smoothT = useRef(new THREE.Vector3())
  const first = useRef(true)

  useEffect(() => {
    const p = STATIC[preset]
    const c = controls.current
    if (!c) return
    c.enabled = !!p
    if (p) {
      c.setLookAt(...p.pos, ...p.target, !first.current)
      first.current = false
    }
  }, [preset])

  useFrame((_, dt) => {
    const t = useStore.getState().simT
    const vis = visibility(t)
    const fog = scene.fog as THREE.Fog
    const ground = preset === 'tower' || preset === 'klmCockpit' || preset === 'panamCockpit'
    // yer seviyesindeki kamerada gerçek görüş mesafesi; yukarıdan bakışta sis kümeleri gösterilir
    const far = ground ? vis * 1.25 : 14000
    fog.near = THREE.MathUtils.lerp(fog.near, ground ? 15 : 4000, 0.1)
    fog.far = THREE.MathUtils.lerp(fog.far, far, 0.1)

    if (STATIC[preset]) return
    const s = preset.startsWith('klm') ? klmState(t) : panamState(t)
    const dir = new THREE.Vector3(Math.cos(s.yaw), 0, -Math.sin(s.yaw))
    let pos: THREE.Vector3
    let tgt: THREE.Vector3
    if (preset === 'klmCockpit' || preset === 'panamCockpit') {
      pos = new THREE.Vector3(s.x, s.y + 9.6, s.z).addScaledVector(dir, 31)
      tgt = pos.clone().addScaledVector(dir, 400).setY(s.y + 4)
    } else {
      const side = new THREE.Vector3(-dir.z, 0, dir.x)
      pos = new THREE.Vector3(s.x, 70, s.z).addScaledVector(dir, -170).addScaledVector(side, -90)
      tgt = new THREE.Vector3(s.x, 6, s.z).addScaledVector(dir, 60)
    }
    const k = 1 - Math.exp(-dt * (preset.endsWith('Cockpit') ? 30 : 3))
    if (smooth.current.lengthSq() === 0 || camera.position.distanceTo(pos) > 2500) {
      smooth.current.copy(pos)
      smoothT.current.copy(tgt)
    }
    smooth.current.lerp(pos, k)
    smoothT.current.lerp(tgt, k)
    camera.position.copy(smooth.current)
    camera.lookAt(smoothT.current)
    ;(camera as THREE.PerspectiveCamera).fov = preset.endsWith('Cockpit') ? 55 : 45
    camera.updateProjectionMatrix()
  })

  return <CameraControls ref={controls} minDistance={30} maxDistance={7000} maxPolarAngle={Math.PI / 2.05} />
}

function Clock() {
  // oynatma: simT'yi gerçek zamanla ilerletir
  useFrame((_, dt) => {
    const s = useStore.getState()
    if (!s.playing) return
    let t = s.simT + Math.min(dt, 0.1) * s.speed
    if (s.playUntil != null && t >= s.playUntil) {
      t = s.playUntil
      useStore.setState({ simT: t, playing: false, playUntil: null })
      return
    }
    if (t >= 690) {
      useStore.setState({ simT: 690, playing: false })
      return
    }
    useStore.setState({ simT: t })
  })
  return null
}

export default function Scene3D() {
  const tex = useMemo(softTexture, [])
  return (
    <Canvas shadows camera={{ position: [1700, 3600, 1400], fov: 45, near: 1, far: 30000 }} dpr={[1, 2]} gl={{ antialias: true }}>
      <color attach="background" args={['#c4ccd4']} />
      <fog attach="fog" args={['#c4ccd4', 4000, 14000]} />
      <hemisphereLight args={['#e8eef4', '#56604c', 1.4]} />
      <directionalLight position={[-1500, 2500, 1200]} intensity={1.1} color="#f3f1ea" />
      <Airport />
      <Aircraft which="klm" tex={tex} />
      <Aircraft which="panam" tex={tex} />
      <FogBanks tex={tex} />
      <CameraRig />
      <ViewOffset left={452} right={392} minWidth={760} />
      <Clock />
    </Canvas>
  )
}
