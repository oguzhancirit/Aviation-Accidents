import { useEffect, useState } from 'react'
import type { AccidentStory } from '../data/types'
import { audio } from '../lib/audio'
import { useStore } from '../store'
import { IMPACT_T } from './paths'
import { T } from '../data/tenerife'

const BRAKE = T('17:06:12')

/** Zaman çizelgesini dinler; satır geçildiğinde ses/konuşma tetikler */
export function useAudioDirector(story: AccidentStory, on: boolean) {
  useEffect(() => {
    if (!on) return
    const overlapStart = story.transcript.find((l) => l.overlap)?.t
    const unsub = useStore.subscribe((s, prev) => {
      const dt = s.simT - prev.simT
      const cam = s.cameraOverride ?? s.camera
      // itki
      let thrust = 0
      if (s.simT >= BRAKE && s.simT < IMPACT_T) thrust = 0.45 + 0.55 * Math.min(1, (s.simT - BRAKE) / 8)
      else if (s.simT > 150 && s.simT < BRAKE) thrust = 0.12
      audio.setEngine(s.playing ? thrust : thrust * 0.4, cam === 'klmCockpit' || cam === 'klmFollow')
      audio.setStatic(s.playing ? (s.simT > IMPACT_T + 1 ? 0.2 : 1) : 0.25)

      if (!s.playing) return
      if (dt < 0 || dt > 3) {
        audio.stopSpeech()
        return
      }
      const crossed = (t: number) => prev.simT < t && s.simT >= t
      if (overlapStart !== undefined && crossed(overlapStart)) audio.heterodyne(3.6)
      if (crossed(IMPACT_T)) {
        audio.stopSpeech()
        audio.impact()
      }
      if (s.speed > 2) return
      for (const l of story.transcript) {
        if (l.overlap || l.channel === 'event') continue
        if (crossed(l.t)) audio.speak(l)
      }
    })
    return () => {
      unsub()
      audio.setEngine(0, false)
      audio.setStatic(0)
      audio.stopSpeech()
    }
  }, [story, on])
}

export function SoundButton() {
  const [on, setOn] = useState(audio.enabled)
  return (
    <button
      className={`sound-btn ${on ? 'on' : ''}`}
      onClick={() => {
        if (on) audio.disable()
        else audio.enable()
        setOn(!on)
      }}
      title="Telsiz cızırtısı, konuşmalar (sentetik ses), heterodyne ıslığı, motor ve çarpışma sesi. Gerçek CVR kaydı değildir."
    >
      {on ? '🔊 Ses açık' : '🔈 Sesi aç'}
      <span>canlandırma</span>
    </button>
  )
}

export function useSoundOn() {
  const [on, setOn] = useState(audio.enabled)
  useEffect(() => {
    const id = setInterval(() => setOn(audio.enabled), 500)
    return () => clearInterval(id)
  }, [])
  return on
}
