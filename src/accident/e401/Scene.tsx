import { Stars } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { fbm, mulberry, valueNoise } from '../../lib/noise'
import { useStore } from '../../store'
import Airliner, { EASTERN_LIVERY, L1011 } from '../Airliner'
import type { Label3D } from '../labels'
import SceneShell, { Burst, DebrisField, softTexture, type FollowCam, type StaticCam } from '../SceneShell'
import { CRASH_SITE, FT, IMPACT, END, e401Parts, e401State } from './path'

const qa = new THREE.Quaternion()
const qb = new THREE.Quaternion()
const eu = new THREE.Euler()
export function acQuat(yaw: number, pitch: number, roll: number, out = new THREE.Quaternion()) {
  out.setFromEuler(eu.set(0, yaw, 0))
  qa.setFromEuler(eu.set(0, 0, pitch))
  qb.setFromEuler(eu.set(roll, 0, 0))
  return out.multiply(qa).multiply(qb)
}

/* ---------- gökyüzü: gece, doğu ufkunda Miami ışık kirliliği ---------- */
function NightSky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying vec3 vDir;
          void main(){
            float h = max(vDir.y, 0.0);
            vec3 c = mix(vec3(0.030,0.045,0.080), vec3(0.006,0.010,0.022), pow(h, 0.45));
            float east = max(dot(normalize(vec3(vDir.x, 0.0, vDir.z)), vec3(1.0,0.0,0.0)), 0.0);
            c += vec3(0.20,0.11,0.05) * pow(east, 6.0) * exp(-h * 22.0);
            if (vDir.y < 0.0) c = vec3(0.012,0.016,0.014);
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )
  return (
    <mesh scale={100000} material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[1, 32, 16]} />
    </mesh>
  )
}

/* ---------- Everglades: testere otu bataklığı, su kanalları, ağaç adacıkları ---------- */
function marshTexture() {
  const S = 1024
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  const img = g.createImageData(S, S)
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = x / S
      const v = y / S
      const n = fbm(u * 8, v * 8, 5, 3)
      const w = valueNoise(u * 40 + fbm(u * 3, v * 3, 2, 9) * 6, v * 6, 4)
      let r = 34 + n * 30
      let gg = 42 + n * 34
      let b = 26 + n * 16
      if (w > 0.72) {
        // açık su
        r = 10
        gg = 16
        b = 22
      }
      const i = (y * S + x) * 4
      img.data[i] = r
      img.data[i + 1] = gg
      img.data[i + 2] = b
      img.data[i + 3] = 255
    }
  g.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(60, 60)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function Marsh() {
  const map = useMemo(marshTexture, [])
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-15000, 0, -6000]} receiveShadow>
      <planeGeometry args={[120000, 120000]} />
      <meshStandardMaterial map={map} roughness={0.85} metalness={0.05} />
    </mesh>
  )
}

function Hammocks() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const N = 2600
  useMemo(() => {
    requestAnimationFrame(() => {
      const m = ref.current
      if (!m) return
      const rnd = mulberry(401)
      const o = new THREE.Object3D()
      for (let i = 0; i < N; i++) {
        const x = -42000 + rnd() * 40000
        const z = -26000 + rnd() * 30000
        const s = 20 + rnd() * 90
        o.position.set(x, 4, z)
        o.scale.set(s, 6 + rnd() * 10, s * (0.5 + rnd()))
        o.rotation.y = rnd() * Math.PI
        o.updateMatrix()
        m.setMatrixAt(i, o.matrix)
      }
      m.instanceMatrix.needsUpdate = true
    })
  }, [])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 5]} />
      <meshStandardMaterial color="#121a10" roughness={1} />
    </instancedMesh>
  )
}

/* ---------- Miami şehir ışıkları ve MIA pisti ---------- */
function CityLights() {
  const geo = useMemo(() => {
    const rnd = mulberry(305)
    const pts: number[] = []
    const cols: number[] = []
    const c = new THREE.Color()
    // Miami metropolü: merkezi yoğun, kenarları gürültülü sönen bir leke; doğuda kıyı çizgisi (x ≈ 16 km)
    for (let i = 0; i < 60000; i++) {
      const x = -8000 + rnd() * 26000
      const z = -26000 + rnd() * 34000
      const r = Math.hypot((x - 7000) / 12000, (z + 6000) / 16000) + (fbm(x / 6000, z / 6000, 3, 7) - 0.5) * 0.7
      const coast = 15000 + (fbm(z / 9000, 3, 2, 11) - 0.5) * 3000
      if (x > coast || r > 1 || rnd() > (1 - r) * 0.9) continue
      if (Math.abs(x) < 2200 && Math.abs(z) < 1800) continue // havalimanı sahası
      const grid = rnd() < 0.55
      pts.push(grid ? Math.round(x / 160) * 160 : x, 3 + rnd() * 6, grid ? z : Math.round(z / 160) * 160)
      c.set(rnd() < 0.75 ? '#ffb15c' : '#fff1d2')
      cols.push(c.r, c.g, c.b)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
    return g
  }, [])
  return (
    <points geometry={geo}>
      <pointsMaterial size={2.2} sizeAttenuation={false} vertexColors fog={false} toneMapped={false} transparent opacity={0.9} />
    </points>
  )
}

function Runway() {
  // MIA 9L/27R (şematik): 3.200 m, doğu–batı
  const pts = useMemo(() => {
    const a: number[] = []
    for (let x = -1600; x <= 1600; x += 60) a.push(x, 0.6, -23, x, 0.6, 23)
    for (let i = 1; i < 14; i++) a.push(-1600 - i * 30, 1, 0) // yaklaşma ışıkları
    return new THREE.Float32BufferAttribute(a, 3)
  }, [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.3, 0]}>
        <planeGeometry args={[3200, 46]} />
        <meshStandardMaterial color="#1d1f22" roughness={0.9} />
      </mesh>
      <points>
        <bufferGeometry attributes={{ position: pts }} />
        <pointsMaterial size={2.6} sizeAttenuation={false} color="#fff3d0" fog={false} toneMapped={false} />
      </points>
    </group>
  )
}

/* ---------- irtifa perdesi: uçuş yolunun altında, renk = irtifa ---------- */
const STEP = 2
function AltitudeCurtain() {
  const { geo, line, ref2000, ground } = useMemo(() => {
    const n = Math.floor(IMPACT / STEP) + 1
    const pos = new Float32Array(n * 2 * 3)
    const col = new Float32Array(n * 2 * 3)
    const lp = new Float32Array(n * 3)
    const lc = new Float32Array(n * 3)
    const r2 = new Float32Array(n * 3)
    const c = new THREE.Color()
    const hi = new THREE.Color('#3fd08a')
    const mid = new THREE.Color('#ffb020')
    const lo = new THREE.Color('#ff4a3a')
    for (let i = 0; i < n; i++) {
      const s = e401State(i * STEP)
      const k = s.altFt / 2000
      c.copy(k > 0.5 ? mid.clone().lerp(hi, (k - 0.5) * 2) : lo.clone().lerp(mid, k * 2))
      pos.set([s.x, s.y, s.z, s.x, 0.5, s.z], i * 6)
      col.set([c.r, c.g, c.b, c.r * 0.3, c.g * 0.3, c.b * 0.3], i * 6)
      lp.set([s.x, s.y, s.z], i * 3)
      lc.set([c.r, c.g, c.b], i * 3)
      r2.set([s.x, 2000 * FT, s.z], i * 3)
    }
    const idx: number[] = []
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setIndex(idx)
    const l = new THREE.BufferGeometry()
    l.setAttribute('position', new THREE.BufferAttribute(lp, 3))
    l.setAttribute('color', new THREE.BufferAttribute(lc, 3))
    const rr = new THREE.BufferGeometry()
    rr.setAttribute('position', new THREE.BufferAttribute(r2, 3))
    // tüm rotanın yerdeki izi (soluk): izleyici uçağın nereye gideceğini görür
    const gp = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) gp.set([lp[i * 3], 3, lp[i * 3 + 2]], i * 3)
    const gt = new THREE.BufferGeometry()
    gt.setAttribute('position', new THREE.BufferAttribute(gp, 3))
    return { geo: g, line: l, ref2000: rr, ground: gt }
  }, [])
  const group = useRef<THREE.Group>(null)
  const refLine = useMemo(() => {
    const m = new THREE.LineDashedMaterial({ color: '#cfe1ff', dashSize: 120, gapSize: 90, transparent: true, opacity: 0.55, fog: false })
    const l = new THREE.Line(ref2000, m)
    l.computeLineDistances()
    return l
  }, [ref2000])
  useFrame(() => {
    const s = useStore.getState()
    const cam = s.cameraOverride ?? s.camera
    const n = Math.max(0, Math.min(Math.floor(s.simT / STEP), Math.floor(IMPACT / STEP)))
    geo.setDrawRange(0, n * 6)
    line.setDrawRange(0, n + 1)
    ref2000.setDrawRange(0, n + 1)
    if (group.current) group.current.visible = cam !== 'cockpit'
  })
  return (
    <group ref={group}>
      <mesh geometry={geo} frustumCulled={false}>
        <meshBasicMaterial vertexColors transparent opacity={0.32} side={THREE.DoubleSide} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
      <line>
        <primitive object={line} attach="geometry" />
        <lineBasicMaterial vertexColors fog={false} toneMapped={false} />
      </line>
      <primitive object={refLine} />
      <line>
        <primitive object={ground} attach="geometry" />
        <lineBasicMaterial color="#9fc3ff" transparent opacity={0.28} fog={false} toneMapped={false} />
      </line>
    </group>
  )
}

/* ---------- uçak ---------- */
function Aircraft() {
  const g = useRef<THREE.Group>(null)
  const lastKey = useRef(-2)
  const [parts, setParts] = useState<ReturnType<typeof e401Parts>>(null)
  useFrame(() => {
    const st = useStore.getState()
    const t = st.simT
    const s = e401State(t)
    if (g.current) {
      g.current.visible = (st.cameraOverride ?? st.camera) !== 'cockpit'
      g.current.position.set(s.x, s.crashed ? 0 : s.y, s.z)
      acQuat(s.yaw, s.crashed ? 0 : s.pitch, s.crashed ? 0 : s.roll, g.current.quaternion)
    }
    const key = t >= IMPACT ? Math.round(Math.min(1, (t - IMPACT) / 3) * 20) : -1
    if (key !== lastKey.current) {
      lastKey.current = key
      setParts(e401Parts(t))
    }
  })
  const t = useStore((s) => Math.floor(s.simT))
  const crashed = t >= IMPACT
  return (
    <group ref={g}>
      <Airliner
        spec={L1011}
        livery={EASTERN_LIVERY}
        lights={{ nav: !crashed, beacon: !crashed, strobe: !crashed, cabin: !crashed, landing: t < 130 }}
        parts={parts}
        damage={crashed ? 0.45 : 0}
        gearDown={t < 150 || crashed}
      />
    </group>
  )
}

/* ---------- hava botu (kurtarma): çarpışmadan sonra ---------- */
function Airboat({ tex }: { tex: THREE.Texture }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    const t = useStore.getState().simT - IMPACT
    if (!ref.current) return
    ref.current.visible = t > 20
    const k = Math.min(1, Math.max(0, (t - 20) / 30))
    ref.current.position.set(CRASH_SITE[0] + 900 - 820 * k, 0.4, CRASH_SITE[1] + 600 - 560 * k)
  })
  return (
    <group ref={ref} rotation={[0, Math.PI * 0.8, 0]}>
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[4.5, 0.5, 2]} />
        <meshStandardMaterial color="#6a6f72" />
      </mesh>
      <mesh position={[-1.8, 1.4, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.9, 0.08, 6, 18]} />
        <meshStandardMaterial color="#2a2d30" />
      </mesh>
      <sprite position={[1.6, 1.4, 0]} scale={[6, 6, 1]}>
        <spriteMaterial map={tex} color="#fff2c8" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <spotLight position={[1.6, 1.6, 0]} target-position={[40, 0, 0]} angle={0.3} penumbra={0.6} intensity={30000} distance={500} color="#fff2c8" />
    </group>
  )
}

/* ---------- kameralar ---------- */
const STATICS: Record<string, StaticCam> = {
  map: { pos: [-48000, 9000, -9000], target: [-14000, 0, -7000], fov: 45 },
  crash: { pos: [CRASH_SITE[0] + 320, 7, CRASH_SITE[1] + 230], target: [CRASH_SITE[0] - 80, 30, CRASH_SITE[1] - 140], fov: 50 },
}

const tmpQ = new THREE.Quaternion()
const off = new THREE.Vector3()
const FOLLOWS: Record<string, FollowCam> = {
  chase: (t) => {
    const s = e401State(Math.min(t, IMPACT - 0.5))
    const dir = new THREE.Vector3(Math.cos(s.yaw), 0, -Math.sin(s.yaw))
    const left = new THREE.Vector3(dir.z, 0, -dir.x)
    const base = new THREE.Vector3(s.x, s.crashed ? 0 : s.y, s.z)
    return { pos: base.clone().addScaledVector(dir, -150).addScaledVector(left, 60).add(new THREE.Vector3(0, 40, 0)), target: base.clone().addScaledVector(dir, 40), fov: 45 }
  },
  profile: (t) => {
    const s = e401State(Math.min(t, IMPACT))
    const dir = new THREE.Vector3(Math.cos(s.yaw), 0, -Math.sin(s.yaw))
    const right = new THREE.Vector3(-dir.z, 0, dir.x)
    const base = new THREE.Vector3(s.x, s.crashed ? 0 : s.y, s.z)
    // uçağın sağından, yerden ≈ 2.000 ft referansına kadar görünen geniş yan görüş
    return { pos: base.clone().addScaledVector(right, 1500).setY(330), target: base.clone().setY(Math.max(140, s.y * 0.55)), fov: 52 }
  },
  cockpit: (t) => {
    const s = e401State(Math.min(t, IMPACT - 0.1))
    acQuat(s.yaw, s.pitch, s.roll, tmpQ)
    const base = new THREE.Vector3(s.x, s.y, s.z)
    const eye = base.clone().add(off.set(24.5, L1011.cy + 1.25, -0.55).applyQuaternion(tmpQ))
    const tgt = eye.clone().add(new THREE.Vector3(300, -18, 0).applyQuaternion(tmpQ))
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(tmpQ)
    return { pos: eye, target: tgt, up, fov: 60, snap: true }
  },
}

export default function E401Scene({ active, labels }: { active: boolean; labels: Label3D[] }) {
  const tex = useMemo(softTexture, [])
  return (
    <SceneShell
      active={active}
      labels={labels}
      statics={STATICS}
      follows={FOLLOWS}
      initial="map"
      background="#03060c"
      fogColor="#050910"
      fog={(_, cam) => (cam === 'map' ? [30000, 110000] : [4000, 60000])}
      end={END}
      slowMo={[IMPACT - 8, IMPACT + 3]}
      exposure={1.15}
      bloom={1.2}
    >
      <NightSky />
      <Stars radius={60000} depth={20000} count={4000} factor={900} saturation={0} fade />
      <hemisphereLight args={['#33476e', '#10140c', 0.9]} />
      <directionalLight position={[-20000, 30000, 20000]} intensity={0.5} color="#9fb4d9" />
      <ambientLight intensity={0.08} />
      <Marsh />
      <Hammocks />
      <CityLights />
      <Runway />
      <AltitudeCurtain />
      <Aircraft />
      <Burst at={[CRASH_SITE[0], 2, CRASH_SITE[1]]} t0={IMPACT} size={22} color="#4a5559" tex={tex} count={28} life={6} rise={2} />
      <Burst at={[CRASH_SITE[0] - 60, 2, CRASH_SITE[1] + 80]} t0={IMPACT + 0.4} size={14} color="#ff9a4a" tex={tex} count={10} life={1.6} rise={4} additive />
      <DebrisField at={[CRASH_SITE[0], 2, CRASH_SITE[1]]} t0={IMPACT} dir={[-0.4, 1]} n={160} speed={70} spread={40} color="#a6adb4" />
      <Airboat tex={tex} />
    </SceneShell>
  )
}
