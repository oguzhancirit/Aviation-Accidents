import { useEffect, useState } from 'react'
import { audio } from '../lib/audio'
import { useStore } from '../store'
import type { Kit } from './kits/types'
import { nextVoiceAt } from './storyFlow'

/** Zaman çizelgesini dinler; satır ya da olay anı geçildiğinde ses/konuşma tetikler */
export function useAudioDirector(kit: Kit, on: boolean) {
  useEffect(() => {
    if (!on) return
    const { story } = kit
    const unsub = useStore.subscribe((s, prev) => {
      const dt = s.simT - prev.simT
      const cam = s.cameraOverride ?? s.camera
      const a = kit.audio(s.simT, cam)
      audio.setEngine(s.playing ? a.thrust : a.thrust * 0.4, a.near)
      audio.setStatic(s.playing ? a.static : a.static * 0.25)

      if (!s.playing) return
      if (dt < 0 || dt > 30) {
        audio.stopSpeech()
        return
      }
      const crossed = (t: number) => prev.simT < t && s.simT >= t
      for (const c of kit.cues) {
        if (!crossed(c.t)) continue
        if (c.kind === 'heterodyne') audio.heterodyne(c.dur ?? 3.5)
        else if (c.kind === 'chime') audio.chime()
        else if (c.kind === 'shaker') audio.shaker(Math.min(c.dur ?? 3, 30))
        else if (c.kind === 'impact') {
          audio.stopSpeech()
          audio.impact()
        }
      }
      if (s.speed > 2) return
      for (const l of story.transcript) {
        if (l.channel === 'event' || !crossed(l.t)) continue
        // üst üste binen yayınlar ve konuşma sürerken söylenenler hemen çalar; diğerleri sırayla
        if (l.overlap || l.over) audio.speak(l, story.id, { now: true })
        else audio.speak(l, story.id, { fit: nextVoiceAt(kit, l.t) - l.t })
      }
    })
    return () => {
      unsub()
      audio.setEngine(0, false)
      audio.setStatic(0)
      audio.stopSpeech()
    }
  }, [kit, on])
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
      title="Anlatıcı, telsiz konuşmaları, uyarı sesleri, motor ve çarpışma sesi. Gerçek CVR kaydı değildir; sesler canlandırmadır."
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
