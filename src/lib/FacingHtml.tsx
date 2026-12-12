import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef, type ComponentProps } from 'react'
import * as THREE from 'three'

const v = new THREE.Vector3()
const n = new THREE.Vector3()

/** Küre üzerindeki etiket: kameraya bakmayan yüzdeyse soluklaşır ve tıklanamaz */
export default function FacingHtml({ anchor, hide = false, children, ...rest }: ComponentProps<typeof Html> & { anchor: THREE.Vector3; hide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useFrame(({ camera }) => {
    if (!ref.current) return
    n.copy(anchor).normalize()
    v.copy(camera.position).sub(anchor).normalize()
    const d = n.dot(v)
    const o = hide ? 0 : THREE.MathUtils.clamp((d - 0.05) / 0.2, 0, 1)
    ref.current.style.opacity = String(o)
    ref.current.style.pointerEvents = o > 0.5 ? 'auto' : 'none'
    ref.current.style.visibility = o < 0.02 ? 'hidden' : 'visible'
  })
  return (
    <Html {...rest}>
      <div ref={ref} style={{ transition: 'opacity .15s' }}>
        {children}
      </div>
    </Html>
  )
}
