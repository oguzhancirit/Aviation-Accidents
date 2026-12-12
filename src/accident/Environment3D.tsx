import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { fbm, mulberry, valueNoise } from '../lib/noise'
import { useStore } from '../store'
import { visibility } from './paths'

/** Los Rodeos çevresi — şematik ama coğrafi yönelimi gözeten prosedürel arazi.
 *  Sahne çerçevesi: +x ≈ 120° (pist 12 yönü, DGD), -z ≈ KKD, +z ≈ GGB.
 *  KD'de Anaga dağları, GB'de La Esperanza sırtı (Teide yönüne yükselir),
 *  DGD'de La Laguna şehri, KB'de kıyıya doğru alçalan vadi. */

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Havalimanı düzlüğü (yükseklik 0) dışındaki arazi yüksekliği, metre */
export function heightAt(x: number, z: number) {
  // havalimanı kutusundan uzaklık
  const dx = Math.max(-400 - x, 0, x - 3800)
  const dz = Math.max(-900 - z, 0, z - 500)
  const d = Math.hypot(dx, dz)
  const mask = smooth(0, 900, d)
  let h = 0
  // GB: La Esperanza sırtı
  h += smooth(500, 9000, z) * 1500
  // KD: Anaga masifi
  const ax = (x - 7500) / 5200
  const az = (z + 5200) / 3400
  h += Math.exp(-(ax * ax + az * az)) * 820
  h += Math.exp(-(((x - 3500) / 4000) ** 2 + ((z + 6500) / 2200) ** 2)) * 420
  // KB: kıyıya doğru alçalan vadi
  h -= smooth(-800, -9000, x) * 520 * smooth(-3000, 2000, -z)
  // DGD: Santa Cruz'a inen yamaç
  h -= smooth(7500, 14000, x) * 480
  // detay
  const n = fbm(x / 1800, z / 1800, 5, 3) - 0.5
  const r = Math.abs(fbm(x / 700, z / 700, 4, 9) - 0.5)
  h += n * 260 + r * 120 * smooth(200, 2000, h)
  return h * mask + (fbm(x / 300, z / 300, 3, 5) - 0.5) * 3 * (1 - mask)
}

const C = {
  grass: new THREE.Color('#6f7f4d'),
  grass2: new THREE.Color('#7c8a55'),
  dry: new THREE.Color('#9a9467'),
  field: new THREE.Color('#87915a'),
  soil: new THREE.Color('#7d6a52'),
  forest: new THREE.Color('#3c4c33'),
  forest2: new THREE.Color('#33422c'),
  rock: new THREE.Color('#6f6a62'),
  town: new THREE.Color('#9a958b'),
}

function detailTexture() {
  const S = 512
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  const img = g.createImageData(S, S)
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const n = valueNoise(x / 6, y / 6, 1) * 0.5 + valueNoise(x / 1.5, y / 1.5, 2) * 0.35 + valueNoise(x / 24, y / 24, 3) * 0.15
      const v = 170 + n * 85
      const i = (y * S + x) * 4
      img.data[i] = v
      img.data[i + 1] = v
      img.data[i + 2] = v * 0.97
      img.data[i + 3] = 255
    }
  g.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(900, 900)
  t.anisotropy = 16
  return t
}

const CENTER: [number, number] = [1700, -150]
const SIZE = 40000

/* ---------- yakın çevre arazi örtüsü (kuşbakışında tarla dokusu) ---------- */
const LC_SIZE = 7000
const LC_ORIGIN: [number, number] = [CENTER[0] - LC_SIZE / 2, CENTER[1] - LC_SIZE / 2]

function landcoverTexture() {
  const S = 2048
  const k = S / LC_SIZE
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  const P = (x: number, z: number): [number, number] => [(x - LC_ORIGIN[0]) * k, (z - LC_ORIGIN[1]) * k]
  const rnd = mulberry(77)
  // çit/çalı zemin (parsel aralarında görünür)
  g.fillStyle = '#56613e'
  g.fillRect(0, 0, S, S)
  const th = 0.42
  const ux = Math.cos(th)
  const uz = Math.sin(th)
  const W = (a: number, b: number): [number, number] => P(CENTER[0] + a * ux - b * uz, CENTER[1] + a * uz + b * ux)
  const fields = ['#6d7d45', '#78894d', '#62723f', '#a39a68', '#b0a473', '#7b6550', '#8a705a', '#8f8a62', '#74844a', '#99915f']
  const aEdges: number[] = []
  for (let a = -5200; a < 5200; a += 260 + rnd() * 260) aEdges.push(a)
  const bEdges: number[] = []
  for (let b = -5200; b < 5200; b += 200 + rnd() * 220) bEdges.push(b)
  const quad = (p: [number, number][], fill: string) => {
    g.fillStyle = fill
    g.beginPath()
    g.moveTo(...p[0])
    for (let i = 1; i < 4; i++) g.lineTo(...p[i])
    g.closePath()
    g.fill()
  }
  const inset = 1.6
  for (let i = 0; i < aEdges.length - 1; i++)
    for (let j = 0; j < bEdges.length - 1; j++) {
      const a0 = aEdges[i]
      const a1 = aEdges[i + 1]
      const b0 = bEdges[j]
      const b1 = bEdges[j + 1]
      // bloğu şeritlere böl
      let a = a0
      while (a < a1 - 10) {
        const aw = Math.min(a1 - a, 22 + rnd() * 60)
        const splits = rnd() < 0.5 ? 1 : 2
        for (let s2 = 0; s2 < splits; s2++) {
          const bb0 = b0 + ((b1 - b0) * s2) / splits
          const bb1 = b0 + ((b1 - b0) * (s2 + 1)) / splits
          const cxw = CENTER[0] + (a + aw / 2) * ux - ((bb0 + bb1) / 2) * uz
          const czw = CENTER[1] + (a + aw / 2) * uz + ((bb0 + bb1) / 2) * ux
          const town = townDensity(cxw, czw)
          let col = fields[Math.floor(rnd() * fields.length)]
          if (town > 0.45) col = rnd() < 0.7 ? '#a29d93' : '#8f8b82'
          else if (heightAt(cxw, czw) > 260) col = rnd() < 0.6 ? '#3f4f34' : '#4a5a3a'
          const pts: [number, number][] = [W(a + inset, bb0 + inset), W(a + aw - inset, bb0 + inset), W(a + aw - inset, bb1 - inset), W(a + inset, bb1 - inset)]
          quad(pts, col)
          // sürülmüş tarla izleri
          if (town < 0.45 && rnd() < 0.3) {
            g.strokeStyle = 'rgba(40,30,20,0.18)'
            g.lineWidth = 1
            g.beginPath()
            for (let q = bb0 + 4; q < bb1 - 3; q += 6) {
              g.moveTo(...W(a + inset, q))
              g.lineTo(...W(a + aw - inset, q))
            }
            g.stroke()
          }
        }
        a += aw
      }
    }
  // toprak yollar (blok kenarları boyunca)
  g.strokeStyle = '#8c8370'
  g.lineWidth = 3.5 * k + 0.6
  g.beginPath()
  for (const a of aEdges)
    if (rnd() < 0.35) {
      g.moveTo(...W(a, -5200))
      g.lineTo(...W(a, 5200))
    }
  for (const b of bEdges)
    if (rnd() < 0.3) {
      g.moveTo(...W(-5200, b))
      g.lineTo(...W(5200, b))
    }
  g.stroke()
  // havalimanı: biçilmiş çim şeritleri (pist ekseni boyunca)
  const [ax0, az0] = P(-350, -850)
  const [ax1, az1] = P(3750, 350)
  g.fillStyle = '#7b8a51'
  g.fillRect(ax0, az0, ax1 - ax0, az1 - az0)
  g.fillStyle = '#869659'
  for (let z = -850; z < 350; z += 24) {
    const [, y0] = P(0, z)
    g.fillRect(ax0, y0, ax1 - ax0, 12 * k)
  }
  g.strokeStyle = '#8d8c86'
  g.lineWidth = 4 * k
  g.strokeRect(ax0, az0, ax1 - ax0, az1 - az0)
  // ana yollar (şematik)
  const road = (pts: [number, number][], w: number) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)))
    const pp = curve.getPoints(120)
    for (const [col, lw] of [
      ['#5d5c58', w + 3],
      ['#77766f', w],
    ] as const) {
      g.strokeStyle = col
      g.lineWidth = lw * k
      g.beginPath()
      pp.forEach((v, i) => (i ? g.lineTo(...P(v.x, v.z)) : g.moveTo(...P(v.x, v.z))))
      g.stroke()
    }
  }
  road([[-1900, 980], [0, 720], [1500, 640], [3000, 690], [4200, 320], [5300, -320]], 9)
  road([[5300, -1700], [3800, -1250], [2500, -1480], [1000, -2280], [-1900, -2600]], 7)
  road([[4300, 330], [4700, 1400], [5000, 3400]], 6)
  const t = new THREE.CanvasTexture(c)
  t.flipY = false
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  return t
}

function Terrain() {
  const geo = useMemo(() => {
    const seg = 360
    const g = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg)
    g.rotateX(-Math.PI / 2)
    g.translate(CENTER[0], 0, CENTER[1])
    const pos = g.attributes.position as THREE.BufferAttribute
    const col = new Float32Array(pos.count * 3)
    const tmp = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const h = heightAt(x, z)
      pos.setY(i, h - 0.4)
      // tarla yamaları (düzlükte), orman (yamaçlarda), şehir (DGD)
      const cell = valueNoise(Math.floor(x / 230 + fbm(x / 900, z / 900, 2, 4) * 2), Math.floor(z / 170), 11)
      tmp.copy(C.grass)
      if (cell < 0.25) tmp.lerp(C.field, 0.9)
      else if (cell < 0.4) tmp.lerp(C.dry, 0.7)
      else if (cell < 0.5) tmp.lerp(C.soil, 0.55)
      else if (cell < 0.75) tmp.lerp(C.grass2, 0.8)
      const forest = smooth(250, 600, h + (fbm(x / 600, z / 600, 3, 8) - 0.5) * 400)
      tmp.lerp(cell > 0.5 ? C.forest : C.forest2, forest * 0.92)
      tmp.lerp(C.rock, smooth(1100, 1500, h) * 0.6)
      const town = townDensity(x, z)
      tmp.lerp(C.town, town * 0.75)
      // havalimanı içi biçilmiş çim
      const inAp = x > -300 && x < 3700 && z > -800 && z < 300
      if (inAp) tmp.copy(C.grass2).lerp(C.dry, valueNoise(x / 60, z / 60, 2) * 0.35)
      const shade = 0.88 + fbm(x / 120, z / 120, 3, 6) * 0.24
      col[i * 3] = tmp.r * shade
      col[i * 3 + 1] = tmp.g * shade
      col[i * 3 + 2] = tmp.b * shade
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    return g
  }, [])
  const detail = useMemo(detailTexture, [])
  const land = useMemo(landcoverTexture, [])
  const onBeforeCompile = useMemo(
    () => (sh: THREE.WebGLProgramParametersWithUniforms) => {
      sh.uniforms.uLand = { value: land }
      sh.uniforms.uLandO = { value: new THREE.Vector2(...LC_ORIGIN) }
      sh.uniforms.uLandS = { value: LC_SIZE }
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec2 uLandO;\nuniform float uLandS;\nvarying vec2 vLandUv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLandUv = ((modelMatrix * vec4(transformed, 1.0)).xz - uLandO) / uLandS;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uLand;\nvarying vec2 vLandUv;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          {
            vec4 lc = texture2D(uLand, vLandUv);
            float e = smoothstep(0.0, 0.14, min(min(vLandUv.x, vLandUv.y), min(1.0 - vLandUv.x, 1.0 - vLandUv.y)));
            diffuseColor.rgb = mix(diffuseColor.rgb, lc.rgb * sampledDiffuseColor.rgb * 1.12, lc.a * e);
          }`,
        )
    },
    [land],
  )
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial vertexColors map={detail} roughness={1} metalness={0} onBeforeCompile={onBeforeCompile} />
    </mesh>
  )
}

/** La Laguna yerleşim yoğunluğu (0…1) */
export function townDensity(x: number, z: number) {
  const a = Math.exp(-(((x - 6600) / 1900) ** 2 + ((z + 1500) / 1500) ** 2))
  const b = Math.exp(-(((x - 4700) / 700) ** 2 + ((z - 1500) / 650) ** 2)) * 0.7 // Los Rodeos çevresi mahalle
  const c2 = Math.exp(-(((x + 1800) / 900) ** 2 + ((z + 1600) / 700) ** 2)) * 0.55 // Tacoronte yönü
  return Math.min(1, (a + b + c2) * (0.6 + 0.8 * fbm(x / 400, z / 400, 2, 21)))
}

function Town() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const roofRef = useRef<THREE.InstancedMesh>(null)
  const items = useMemo(() => {
    const rnd = mulberry(42)
    const out: { x: number; z: number; w: number; d: number; h: number; r: number; c: THREE.Color; flat: boolean }[] = []
    const palette = ['#efe9dc', '#e8dcc2', '#f4f1ea', '#d9c7a3', '#e9d3b0', '#cfc6b8', '#f0e6d0']
    let tries = 0
    while (out.length < 2600 && tries < 60000) {
      tries++
      const x = -4000 + rnd() * 14000
      const z = -5000 + rnd() * 9000
      if (x > -500 && x < 3900 && z > -950 && z < 450) continue
      const dens = townDensity(x, z)
      const scatter = 0.008 + 0.03 * Math.max(0, valueNoise(x / 900, z / 900, 31) - 0.6)
      if (rnd() > dens * 0.9 + scatter) continue
      // sokak ızgarası: şehirde hizalı
      const ang = dens > 0.35 ? 0.52 + Math.round(rnd()) * (Math.PI / 2) : rnd() * Math.PI
      const big = dens > 0.6 ? 1.4 : 1
      out.push({
        x,
        z,
        w: (9 + rnd() * 14) * big,
        d: (8 + rnd() * 12) * big,
        h: (dens > 0.6 ? 7 : 5) + rnd() * (dens > 0.6 ? 12 : 5),
        r: ang,
        c: new THREE.Color(palette[Math.floor(rnd() * palette.length)]),
        flat: rnd() < 0.7,
      })
    }
    return out
  }, [])
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    let ri = 0
    items.forEach((b, i) => {
      const y = heightAt(b.x, b.z)
      q.setFromAxisAngle(up, b.r)
      m.compose(new THREE.Vector3(b.x, y + b.h / 2 - 1, b.z), q, new THREE.Vector3(b.w, b.h, b.d))
      ref.current!.setMatrixAt(i, m)
      ref.current!.setColorAt(i, b.c)
      if (!b.flat && roofRef.current) {
        m.compose(new THREE.Vector3(b.x, y + b.h - 1 + 1.6, b.z), q, new THREE.Vector3(b.w * 0.72, 3.2, b.d * 0.72))
        roofRef.current.setMatrixAt(ri++, m)
      }
    })
    ref.current!.instanceMatrix.needsUpdate = true
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true
    if (roofRef.current) {
      roofRef.current.count = ri
      roofRef.current.instanceMatrix.needsUpdate = true
    }
  }, [items])
  return (
    <group>
      <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow receiveShadow>
        <boxGeometry />
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={roofRef} args={[undefined, undefined, items.length]} castShadow>
        <coneGeometry args={[0.75, 1, 4]} />
        <meshStandardMaterial color="#a4563a" roughness={0.85} />
      </instancedMesh>
    </group>
  )
}

function Trees() {
  const pines = useRef<THREE.InstancedMesh>(null)
  const broad = useRef<THREE.InstancedMesh>(null)
  const data = useMemo(() => {
    const rnd = mulberry(7)
    const p: [number, number, number, number][] = []
    const b: [number, number, number, number][] = []
    for (let i = 0; i < 26000 && (p.length < 7000 || b.length < 4500); i++) {
      const x = -6000 + rnd() * 18000
      const z = -7000 + rnd() * 14000
      if (x > -450 && x < 3850 && z > -920 && z < 420) continue
      const h = heightAt(x, z)
      const forest = smooth(220, 560, h + (fbm(x / 600, z / 600, 3, 8) - 0.5) * 400)
      if (townDensity(x, z) > 0.45) continue
      if (forest > 0.4 && rnd() < forest && p.length < 7000) p.push([x, h, z, 10 + rnd() * 14])
      else if (rnd() < 0.05 && b.length < 4500) {
        // tarla sınırlarında ve yollarda dağınık ağaçlar
        b.push([x, h, z, 6 + rnd() * 9])
      }
    }
    return { p, b }
  }, [])
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const c = new THREE.Color()
    data.p.forEach(([x, y, z, s], i) => {
      m.makeScale(s * 0.42, s, s * 0.42).setPosition(x, y + s * 0.45, z)
      pines.current!.setMatrixAt(i, m)
      pines.current!.setColorAt(i, c.setHSL(0.27 + (i % 7) * 0.006, 0.28, 0.17 + (i % 5) * 0.015))
    })
    data.b.forEach(([x, y, z, s], i) => {
      m.makeScale(s * 0.75, s * 0.7, s * 0.75).setPosition(x, y + s * 0.55, z)
      broad.current!.setMatrixAt(i, m)
      broad.current!.setColorAt(i, c.setHSL(0.22 + (i % 9) * 0.008, 0.3, 0.24 + (i % 4) * 0.02))
    })
    for (const r of [pines.current!, broad.current!]) {
      r.instanceMatrix.needsUpdate = true
      if (r.instanceColor) r.instanceColor.needsUpdate = true
    }
  }, [data])
  return (
    <group>
      <instancedMesh ref={pines} args={[undefined, undefined, data.p.length]} castShadow>
        <coneGeometry args={[1, 1, 7]} />
        <meshStandardMaterial roughness={1} />
      </instancedMesh>
      <instancedMesh ref={broad} args={[undefined, undefined, data.b.length]} castShadow>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={1} flatShading />
      </instancedMesh>
    </group>
  )
}

const skyVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`
const skyFrag = /* glsl */ `
varying vec3 vDir;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uFogColor;
uniform float uFog;
void main() {
  float h = vDir.y;
  vec3 c = h > 0.0 ? mix(uHorizon, uTop, pow(clamp(h * 1.6, 0.0, 1.0), 0.7)) : mix(uHorizon, uGround, clamp(-h * 4.0, 0.0, 1.0));
  // sisin içindeyken gökyüzü de sis rengine boğulur (ufukta sert sınır kalmaz)
  c = mix(c, uFogColor, uFog);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`

function Sky() {
  const uniforms = useMemo(
    () => ({
      uTop: { value: new THREE.Color('#7f8c99') },
      uHorizon: { value: new THREE.Color('#c9d0d6') },
      uGround: { value: new THREE.Color('#9aa29a') },
      uFogColor: { value: new THREE.Color('#c7ced4') },
      uFog: { value: 0 },
    }),
    [],
  )
  useFrame(({ camera, scene }) => {
    const vis = visibility(useStore.getState().simT)
    const dens = THREE.MathUtils.clamp((1800 - vis) / 1300, 0, 1)
    const low = 1 - THREE.MathUtils.smoothstep(camera.position.y, 60, 420)
    uniforms.uFog.value = THREE.MathUtils.lerp(uniforms.uFog.value, low, 0.08)
    if (scene.fog) uniforms.uFogColor.value.copy((scene.fog as THREE.Fog).color)
  })
  return (
    <mesh scale={25000} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[1, 32, 16]} />
      <shaderMaterial vertexShader={skyVert} fragmentShader={skyFrag} uniforms={uniforms} side={THREE.BackSide} depthWrite={false} fog={false} />
    </mesh>
  )
}

export function cloudTexture(size = 1024, scale = 5, seed = 1, cover = 0.45) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const img = g.createImageData(size, size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      // kenarları sarmalanabilir fBm (tile)
      const u = x / size
      const v = y / size
      const n =
        fbm(u * scale, v * scale, 6, seed) * (1 - u) * (1 - v) +
        fbm((u - 1) * scale, v * scale, 6, seed) * u * (1 - v) +
        fbm(u * scale, (v - 1) * scale, 6, seed) * (1 - u) * v +
        fbm((u - 1) * scale, (v - 1) * scale, 6, seed) * u * v
      const a = Math.min(1, Math.max(0, (n - cover) / 0.22))
      const i = (y * size + x) * 4
      const shade = 225 + (n - 0.5) * 50
      img.data[i] = shade
      img.data[i + 1] = shade + 2
      img.data[i + 2] = shade + 6
      img.data[i + 3] = a * 255
    }
  g.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Meydanın hemen üzerindeki alçak bulut tabanı (stratus) ve yer seviyesinde kayan sis */
function CloudDeck() {
  const tex = useMemo(() => {
    const t = cloudTexture(1024, 4, 2, 0.5)
    t.repeat.set(5, 5)
    return t
  }, [])
  const tex2 = useMemo(() => {
    const t = cloudTexture(512, 3, 5, 0.5)
    t.repeat.set(3, 3)
    return t
  }, [])
  const m1 = useRef<THREE.MeshLambertMaterial>(null)
  const m2 = useRef<THREE.MeshLambertMaterial>(null)
  useFrame(({ camera }) => {
    const t = useStore.getState().simT
    const vis = visibility(t)
    const dens = THREE.MathUtils.clamp((1700 - vis) / 1400, 0.15, 1)
    tex.offset.set(t * 0.00012, t * 0.00004)
    tex2.offset.set(t * 0.0002, -t * 0.00003)
    // kamera bulut tabanının üstündeyse (kuşbakışı) katmanı seyrelt: aşağısı görünsün
    const above = THREE.MathUtils.smoothstep(camera.position.y, 150, 420)
    // yerdeyken (kule, kokpit) bulut tabanı sisin içinde kaybolur: katman gizlenir, gökyüzü sis rengine boğulur
    const below = 1 - THREE.MathUtils.smoothstep(camera.position.y, 40, 140)
    if (m1.current) m1.current.opacity = (0.55 + dens * 0.4) * (1 - above * 0.93) * (1 - below)
    if (m2.current) m2.current.opacity = (0.25 + dens * 0.45) * (1 - above * 0.88) * (1 - below)
  })
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[CENTER[0], 260, CENTER[1]]} renderOrder={2}>
        <planeGeometry args={[30000, 30000]} />
        <meshLambertMaterial ref={m1} map={tex} transparent depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[CENTER[0], 120, CENTER[1]]} renderOrder={3}>
        <planeGeometry args={[16000, 16000]} />
        <meshLambertMaterial ref={m2} map={tex2} transparent depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

export default function Environment3D() {
  return (
    <group>
      <Sky />
      <Terrain />
      <Town />
      <Trees />
      <CloudDeck />
    </group>
  )
}
