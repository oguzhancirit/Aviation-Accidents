import { Component, type ReactNode } from 'react'

/** Tarayıcı WebGL sağlıyor mu (kapalı sürücü, kısıtlı gömülü görünüm vb.) */
export const HAS_WEBGL = (() => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
})()

/** 3D sahne çökerse ya da WebGL yoksa uygulamanın geri kalanı çalışmaya devam eder */
export class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: !HAS_WEBGL }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(e: unknown) {
    console.warn('3D sahne başlatılamadı:', e)
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

export function NoWebGL({ what }: { what: string }) {
  return (
    <div className="no-webgl">
      <b>{what} bu tarayıcıda gösterilemiyor</b>
      <span>3D görünüm WebGL gerektirir. Hikâye, transkript, analiz ve quiz bölümleri yine de çalışır. Donanım hızlandırmasını açmak ya da başka bir tarayıcı denemek 3D'yi getirir.</span>
    </div>
  )
}
