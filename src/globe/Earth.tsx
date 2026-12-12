import { useTexture } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

const base = import.meta.env.BASE_URL

const atmosphereVert = /* glsl */ `
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`

const atmosphereFrag = /* glsl */ `
varying vec3 vNormal;
varying vec3 vView;
uniform vec3 uColor;
void main() {
  float rim = 1.0 - max(dot(vNormal, vView), 0.0);
  float a = pow(rim, 3.0) * 1.2;
  gl_FragColor = vec4(uColor, a);
}`

const haloFrag = /* glsl */ `
varying vec3 vNormal;
varying vec3 vView;
uniform vec3 uColor;
void main() {
  float d = dot(vNormal, vView);
  float a = pow(clamp(1.0 + d * 1.05, 0.0, 1.0), 6.0) * 0.9;
  gl_FragColor = vec4(uColor, a);
}`

export default function Earth() {
  const [map, bump, water] = useTexture([
    `${base}textures/earth-blue-marble.jpg`,
    `${base}textures/earth-topology.png`,
    `${base}textures/earth-water.png`,
  ])
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const light = useRef<THREE.DirectionalLight>(null)
  const { camera } = useThree()

  useFrame(() => {
    if (!light.current) return
    // ışık kameranın sol-üstünden: aydınlık yüz her zaman izleyiciye dönük
    const p = camera.position.clone().normalize()
    const side = new THREE.Vector3(0, 1, 0).cross(p).normalize()
    light.current.position.copy(p.multiplyScalar(5).add(side.multiplyScalar(-2.5)).add(new THREE.Vector3(0, 1.5, 0)))
  })

  const atmoUniforms = useMemo(() => ({ uColor: { value: new THREE.Color('#6fb6ff') } }), [])
  const haloUniforms = useMemo(() => ({ uColor: { value: new THREE.Color('#4d9dff') } }), [])

  return (
    <group>
      <ambientLight intensity={0.55} />
      <directionalLight ref={light} intensity={2.2} color="#fff6e8" />
      <mesh>
        <sphereGeometry args={[1, 128, 128]} />
        <meshPhongMaterial
          map={map}
          bumpMap={bump}
          bumpScale={4}
          specularMap={water}
          specular={new THREE.Color('#5a7a99')}
          shininess={18}
        />
      </mesh>
      {/* iç parıltı (fresnel) */}
      <mesh>
        <sphereGeometry args={[1.003, 96, 96]} />
        <shaderMaterial
          vertexShader={atmosphereVert}
          fragmentShader={atmosphereFrag}
          uniforms={atmoUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {/* dış hale */}
      <mesh scale={1.16}>
        <sphereGeometry args={[1, 64, 64]} />
        <shaderMaterial
          vertexShader={atmosphereVert}
          fragmentShader={haloFrag}
          uniforms={haloUniforms}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  )
}
