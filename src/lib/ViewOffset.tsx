import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import * as THREE from 'three'

/** Görüntü merkezini panellerin arasında kalan boş alana kaydırır */
export default function ViewOffset({ left, right, minWidth = 900 }: { left: number; right: number; minWidth?: number }) {
  const { camera, size } = useThree()
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    const r = size.width < 1180 ? 0 : right
    if (size.width < minWidth) cam.clearViewOffset()
    else cam.setViewOffset(size.width, size.height, -(left - r) / 2, 0, size.width, size.height)
    cam.updateProjectionMatrix()
  }, [camera, size, left, right, minWidth])
  return null
}
