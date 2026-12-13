import { Stars } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { fbm } from '../../lib/noise'
import { useStore } from '../../store'
import Airliner, { DC8_61, UNITED_LIVERY } from '../Airliner'
import type { Label3D } from '../labels'
import { AltitudeCurtain, CityLights, Forest, NightSky, RunwayLights, acQuat } from '../night'
import SceneShell, { Burst, DebrisField, softTexture, type FollowCam, type StaticCam } from '../SceneShell'
import { CRASH_SITE, END, IMPACT, MAYDAY, u173, u173Parts } from './path'

function groundTexture() {
  const S = 1024
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  const img = g.createImageData(S, S)
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const n = fbm((x / S) * 10, (y / S) * 10, 5, 17)
      const i = (y * S + x) * 4
      img.data[i] = 20 + n * 22
      img.data[i + 1] = 26 + n * 26
      img.data[i + 2] = 20 + n * 14
      img.data[i + 3] = 255
    }
  g.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(50, 50)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function Ground() {
  const map = useMemo(groundTexture, [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[10000, 0, 10000]}>
        <planeGeometry args={[160000, 160000]} />
        <meshStandardMaterial map={map} roughness={0.95} />
      </mesh>
      {/* Columbia Nehri: havalimanının hemen kuzeyi */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.4, -2700]}>
        <planeGeometry args={[120000, 1500]} />
        <meshStandardMaterial color="#050a12" roughness={0.25} metalness={0.6} />
      </mesh>
    </group>
  )
}

/** Hood Dağı: doğu ufkunda karlı koni (şematik konum) */
function MountHood() {
  return (
    <group position={[82000, 0, 22000]}>
      <mesh position={[0, 1700, 0]}>
        <coneGeometry args={[14000, 3400, 32, 1]} />
        <meshStandardMaterial color="#1b2026" roughness={1} />
      </mesh>
      <mesh position={[0, 2800, 0]}>
        <coneGeometry args={[4000, 1000, 32, 1]} />
        <meshStandardMaterial color="#8d97a3" roughness={1} />
      </mesh>
    </group>
  )
}

/** Kaza bölgesi: banliyö evleri ve sokak lambaları */
function Houses() {
  const { boxes, lamps } = useMemo(() => {
    const boxes: [number, number, number, number][] = []
    const lamps: number[] = []
    for (let i = -6; i <= 6; i++)
      for (let j = -6; j <= 6; j++) {
        const x = CRASH_SITE[0] + i * 70 + (j % 2) * 20
        const z = CRASH_SITE[1] + j * 70 + 150
        if (Math.abs(i) < 2 && Math.abs(j) < 3) continue
        if (fbm(x / 300, z / 300, 2, 5) < 0.42) continue
        boxes.push([x, z, 12 + (i * 7 + j * 3) % 6, (i + j) * 0.3])
        if ((i + j) % 3 === 0) lamps.push(x + 20, 6, z + 25)
      }
    return { boxes, lamps: new THREE.Float32BufferAttribute(lamps, 3) }
  }, [])
  return (
    <group>
      {boxes.map(([x, z, w, r], k) => (
        <group key={k} position={[x, 0, z]} rotation={[0, r, 0]}>
          <mesh position={[0, 3, 0]}>
            <boxGeometry args={[w, 6, 9]} />
            <meshStandardMaterial color="#3a3530" roughness={0.9} />
          </mesh>
          <mesh position={[0, 7, 0]} rotation={[0, 0, Math.PI / 4]} scale={[1, 1, 1]}>
            <boxGeometry args={[4.6, 4.6, 9.4]} />
            <meshStandardMaterial color="#221e1c" roughness={0.9} />
          </mesh>
          {k % 3 !== 0 && (
            <mesh position={[0, 3, 4.55]}>
              <planeGeometry args={[1.6, 1.2]} />
              <meshBasicMaterial color="#ffc477" toneMapped={false} />
            </mesh>
          )}
        </group>
      ))}
      <points>
        <bufferGeometry attributes={{ position: lamps }} />
        <pointsMaterial size={3} sizeAttenuation={false} color="#ffcf8a" toneMapped={false} />
      </points>
      <pointLight position={[CRASH_SITE[0] + 60, 30, CRASH_SITE[1] + 200]} intensity={900} distance={400} color="#ffbf73" />
    </group>
  )
}

function Aircraft() {
  const g = useRef<THREE.Group>(null)
  const lastKey = useRef(-2)
  const [parts, setParts] = useState<ReturnType<typeof u173Parts>>(null)
  useFrame(() => {
    const st = useStore.getState()
    const t = st.simT
    const s = u173.state(t)
    if (g.current) {
      g.current.visible = (st.cameraOverride ?? st.camera) !== 'cockpit'
      g.current.position.set(s.x, s.crashed ? 0 : s.y, s.z)
      acQuat(s.yaw, s.crashed ? 0.02 : s.pitch, s.crashed ? 0.04 : s.roll, g.current.quaternion)
    }
    const key = t >= IMPACT ? Math.round(Math.min(1, (t - IMPACT) / 2.5) * 20) : -1
    if (key !== lastKey.current) {
      lastKey.current = key
      setParts(u173Parts(t))
    }
  })
  const t = useStore((s) => Math.floor(s.simT))
  const crashed = t >= IMPACT
  // tüm motorlar durunca jeneratörler de durur: dış ışıklar söner (yaklaşık)
  const dark = t >= MAYDAY + 20
  return (
    <group ref={g}>
      <Airliner
        spec={DC8_61}
        livery={UNITED_LIVERY}
        lights={{ nav: !crashed && !dark, beacon: !crashed && !dark, strobe: false, cabin: !crashed, landing: t > IMPACT - 140 && !crashed && !dark }}
        parts={parts}
        damage={crashed ? 0.35 : 0}
        gearDown
      />
    </group>
  )
}

const STATICS: Record<string, StaticCam> = {
  map: { pos: [-9000, 15000, 56000], target: [14000, 0, 12000], fov: 45 },
  crash: { pos: [CRASH_SITE[0] - 230, 70, CRASH_SITE[1] + 190], target: [CRASH_SITE[0] + 60, 5, CRASH_SITE[1] - 10], fov: 50 },
}

const tmpQ = new THREE.Quaternion()
const off = new THREE.Vector3()
const FOLLOWS: Record<string, FollowCam> = {
  chase: (t) => {
    const s = u173.state(Math.min(t, IMPACT - 0.5))
    const dir = new THREE.Vector3(Math.cos(s.yaw), 0, -Math.sin(s.yaw))
    const left = new THREE.Vector3(dir.z, 0, -dir.x)
    const base = new THREE.Vector3(s.x, s.y, s.z)
    return { pos: base.clone().addScaledVector(dir, -150).addScaledVector(left, 55).add(new THREE.Vector3(0, 35, 0)), target: base.clone().addScaledVector(dir, 40), fov: 45 }
  },
  profile: (t) => {
    const s = u173.state(Math.min(t, IMPACT))
    const dir = new THREE.Vector3(Math.cos(s.yaw), 0, -Math.sin(s.yaw))
    const right = new THREE.Vector3(-dir.z, 0, dir.x)
    const base = new THREE.Vector3(s.x, s.crashed ? 0 : s.y, s.z)
    return { pos: base.clone().addScaledVector(right, 1900).setY(700), target: base.clone().setY(Math.max(200, s.y * 0.6)), fov: 52 }
  },
  cockpit: (t) => {
    const s = u173.state(Math.min(t, IMPACT - 0.1))
    acQuat(s.yaw, s.pitch, s.roll, tmpQ)
    const eye = new THREE.Vector3(s.x, s.y, s.z).add(off.set(DC8_61.x1 - 3, DC8_61.cy + 1.1, -0.5).applyQuaternion(tmpQ))
    const tgt = eye.clone().add(new THREE.Vector3(300, -20, 0).applyQuaternion(tmpQ))
    return { pos: eye, target: tgt, up: new THREE.Vector3(0, 1, 0).applyQuaternion(tmpQ), fov: 60, snap: true }
  },
}

const SAMPLES = u173.samples(4)
const FOREST_AREA: [number, number, number, number] = [CRASH_SITE[0] - 900, CRASH_SITE[1] - 700, CRASH_SITE[0] + 900, CRASH_SITE[1] + 700]
/** uçağın ağaçları devirerek açtığı koridor ve enkaz alanı */
const clearing = (x: number, z: number) => Math.abs(z - CRASH_SITE[1]) < 45 && x > CRASH_SITE[0] - 120 && x < CRASH_SITE[0] + 450

export default function U173Scene({ active, labels }: { active: boolean; labels: Label3D[] }) {
  const tex = useMemo(softTexture, [])
  return (
    <SceneShell
      active={active}
      labels={labels}
      statics={STATICS}
      follows={FOLLOWS}
      initial="map"
      background="#03060c"
      fogColor="#060a12"
      fog={(_, cam) => (cam === 'map' ? [40000, 150000] : cam === 'crash' ? [800, 9000] : [6000, 110000])}
      end={END}
      slowMo={[IMPACT - 8, IMPACT + 3]}
      exposure={1.15}
      bloom={1.2}
    >
      <NightSky glow={[-1, 0.2]} glowColor={[0.18, 0.1, 0.05]} />
      <Stars radius={60000} depth={20000} count={3500} factor={900} saturation={0} fade />
      <hemisphereLight args={['#33476e', '#10140c', 0.9]} />
      <directionalLight position={[-20000, 30000, 20000]} intensity={0.45} color="#9fb4d9" />
      <Ground />
      <MountHood />
      <CityLights
        seed={173}
        blobs={[
          { x: -15000, z: 7000, rx: 11000, rz: 10000, n: 55000 },
          { x: 15000, z: 5000, rx: 11000, rz: 7000, n: 30000 },
          { x: -6000, z: -10000, rx: 9000, rz: 5500, n: 22000 },
          { x: 0, z: 18000, rx: 14000, rz: 7000, n: 16000 },
        ]}
        exclude={[
          [-60000, -3500, 60000, -1900],
          [-2600, -1500, 2600, 1500],
          [CRASH_SITE[0] - 600, CRASH_SITE[1] - 600, CRASH_SITE[0] + 600, CRASH_SITE[1] + 600],
        ]}
      />
      <RunwayLights cx={0} cz={-500} len={2995} />
      <RunwayLights cx={200} cz={600} len={3353} />
      <Forest area={FOREST_AREA} n={2200} seed={8} h={[14, 32]} avoid={clearing} />
      <Houses />
      <AltitudeCurtain samples={SAMPLES} step={4} refFt={5000} trail={240} hideCams={['cockpit', 'crash']} />
      <Aircraft />
      <Burst at={[CRASH_SITE[0], 4, CRASH_SITE[1]]} t0={IMPACT} size={18} color="#3d3a35" tex={tex} count={26} life={6} rise={2} />
      <DebrisField at={[CRASH_SITE[0], 3, CRASH_SITE[1]]} t0={IMPACT} dir={[-1, -0.1]} n={120} speed={35} spread={20} color="#6f6a5e" />
    </SceneShell>
  )
}
