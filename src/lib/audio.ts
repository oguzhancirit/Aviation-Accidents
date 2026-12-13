/** Sahne sesleri — canlandırmadır, gerçek CVR/ATC kaydı DEĞİLDİR.
 *  - Telsiz: sürekli hafif cızırtı + bas-konuş (squelch) patlamaları
 *  - Konuşmalar: Web Speech API (konuşmacıya göre dil/aksan/ton)
 *  - Heterodyne: aynı anda iki yayının oluşturduğu ıslık
 *  - KLM kalkış itkisi ve çarpışma */

import type { Speaker, TranscriptLine } from '../data/types'

type VoicePref = { langs: string[]; pitch: number; rate: number }

const VOICES: Record<string, VoicePref> = {
  TWR: { langs: ['es-ES', 'es-MX', 'es', 'en-GB'], pitch: 0.95, rate: 0.98 },
  'KLM-RT': { langs: ['en-GB', 'en'], pitch: 1.0, rate: 1.08 },
  'KLM-CAPT': { langs: ['en-GB', 'en'], pitch: 0.85, rate: 1.05 },
  'KLM-FO': { langs: ['en-GB', 'en'], pitch: 1.05, rate: 1.1 },
  'KLM-FE': { langs: ['en-GB', 'en'], pitch: 0.95, rate: 1.0 },
  'PAA-RT': { langs: ['en-US'], pitch: 1.0, rate: 1.05 },
  'PAA-CAPT': { langs: ['en-US'], pitch: 0.85, rate: 1.1 },
  'PAA-FO': { langs: ['en-US'], pitch: 1.05, rate: 1.2 },
  'PAA-FE': { langs: ['en-US'], pitch: 0.95, rate: 1.05 },
  EVENT: { langs: ['en-US'], pitch: 1, rate: 1 },
}

class AudioEngine {
  ctx: AudioContext | null = null
  master: GainNode | null = null
  staticGain: GainNode | null = null
  engineGain: GainNode | null = null
  engineFilter: BiquadFilterNode | null = null
  enabled = false
  private noise: AudioBuffer | null = null
  private brown: AudioBuffer | null = null
  private duckGain: GainNode | null = null
  private hum: OscillatorNode[] = []
  private voices: SpeechSynthesisVoice[] = []
  /** üretilmiş ses dosyaları: kaza id → anahtar → dosya yolu (public/audio/manifest.json) */
  private manifest: Record<string, Record<string, string>> = {}
  private clips = new Set<HTMLAudioElement>()

  enable() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      this.ctx = new Ctx()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0.9
      this.master.connect(this.ctx.destination)
      this.noise = this.makeNoise(3)
      this.startEngine()
      // anlatıcı ya da telsiz konuşurken arka plan sesini kıs
      setInterval(() => {
        if (!this.ctx || !this.duckGain) return
        const talking = this.current != null || this.clips.size > 0
        this.duckGain.gain.setTargetAtTime(talking ? 0.3 : 1, this.ctx.currentTime, talking ? 0.15 : 0.8)
      }, 200)
      this.loadVoices()
      fetch('./audio/manifest.json')
        .then((r) => (r.ok ? r.json() : {}))
        .then((m) => (this.manifest = m ?? {}))
        .catch(() => {})
    }
    this.ctx.resume()
    this.enabled = true
  }

  disable() {
    this.enabled = false
    this.ctx?.suspend()
    this.stopSpeech()
  }

  private loadVoices() {
    if (!('speechSynthesis' in window)) return
    const load = () => (this.voices = speechSynthesis.getVoices())
    load()
    speechSynthesis.onvoiceschanged = load
  }

  private makeNoise(sec: number) {
    const ctx = this.ctx!
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    return b
  }

  /** yumuşak (kahverengi) gürültü: beyaz gürültüden çok daha az tıslar */
  private makeBrown(sec: number) {
    const ctx = this.ctx!
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate)
    const d = b.getChannelData(0)
    let last = 0
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
      d[i] = last * 3.5
    }
    return b
  }

  /** Kokpit ortam sesi: alçak, tonal bir uğultu. Sürekli gürültü yerine itkiyle yükselip alçalır,
   *  konuşma sırasında kısılır. Telsiz cızırtısı ve hava sesi yok. */
  private startEngine() {
    const ctx = this.ctx!
    this.duckGain = ctx.createGain()
    this.duckGain.connect(this.master!)
    this.engineFilter = ctx.createBiquadFilter()
    this.engineFilter.type = 'lowpass'
    this.engineFilter.frequency.value = 220
    this.engineFilter.Q.value = 0.3
    this.engineGain = ctx.createGain()
    this.engineGain.gain.value = 0
    this.engineFilter.connect(this.engineGain).connect(this.duckGain)
    for (const [f, type, v] of [
      [58, 'sine', 0.5],
      [87, 'triangle', 0.18],
      [116.5, 'sine', 0.22],
    ] as const) {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = f
      const g = ctx.createGain()
      g.gain.value = v
      o.connect(g).connect(this.engineFilter)
      o.start()
      this.hum.push(o)
    }
    // hava akışı hissi: yalnızca yüksek itkide, çok alçak ve yumuşak
    this.brown = this.makeBrown(4)
    const air = ctx.createBufferSource()
    air.buffer = this.brown
    air.loop = true
    const ag = ctx.createGain()
    ag.gain.value = 0.35
    air.connect(ag).connect(this.engineFilter)
    air.start()
  }

  /** Eskiden telsiz cızırtısıydı; artık sürekli cızırtı çalınmıyor. */
  setStatic(_level: number) {}

  /** 0…1 itki: kokpit uğultusunun seviyesi ve tınısı */
  setEngine(thrust: number, near: boolean) {
    if (!this.ctx || !this.engineGain || !this.engineFilter) return
    const now = this.ctx.currentTime
    this.engineGain.gain.setTargetAtTime(Math.min(thrust, 1) * (near ? 0.16 : 0.07), now, 0.6)
    this.engineFilter.frequency.setTargetAtTime(160 + thrust * 420, now, 0.8)
    this.hum.forEach((o, i) => o.frequency.setTargetAtTime([58, 87, 116.5][i] * (1 + thrust * 0.35), now, 1.2))
  }

  /** Bas-konuş patlaması (squelch tail) */
  squelch(len = 0.12, vol = 0.25) {
    if (!this.ctx || !this.enabled) return
    const ctx = this.ctx
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 2600
    bp.Q.value = 0.9
    const g = ctx.createGain()
    const t = ctx.currentTime
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + len)
    src.connect(bp).connect(g).connect(this.master!)
    src.start(t, Math.random() * 2, len + 0.05)
  }

  /** Eş zamanlı iki yayın: ıslık + bozuk ses */
  heterodyne(sec = 3.5) {
    if (!this.ctx || !this.enabled) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.1, t + 0.08)
    g.gain.setValueAtTime(0.1, t + sec - 0.2)
    g.gain.linearRampToValueAtTime(0, t + sec)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1800
    bp.Q.value = 0.6
    for (const [f, drift] of [
      [1180, 60],
      [1235, -40],
      [2410, 90],
    ]) {
      const o = ctx.createOscillator()
      o.type = 'square'
      o.frequency.setValueAtTime(f, t)
      o.frequency.linearRampToValueAtTime(f + drift, t + sec)
      const og = ctx.createGain()
      og.gain.value = 0.25
      o.connect(og).connect(bp)
      o.start(t)
      o.stop(t + sec)
    }
    bp.connect(g).connect(this.master!)
  }

  impact() {
    if (!this.ctx || !this.enabled) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(2500, t)
    lp.frequency.exponentialRampToValueAtTime(120, t + 3.5)
    const g = ctx.createGain()
    g.gain.setValueAtTime(1.0, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 4)
    src.connect(lp).connect(g).connect(this.master!)
    src.start(t, 0, 4)
    const sub = ctx.createOscillator()
    sub.frequency.setValueAtTime(70, t)
    sub.frequency.exponentialRampToValueAtTime(28, t + 2)
    const sg = ctx.createGain()
    sg.gain.setValueAtTime(0.8, t)
    sg.gain.exponentialRampToValueAtTime(0.001, t + 2.5)
    sub.connect(sg).connect(this.master!)
    sub.start(t)
    sub.stop(t + 2.6)
  }

  /** konuşmacı kimliğinden ses tercihi: önce tam eşleşme, sonra son ek (-CAPT, -FO, -FE, -RT), yoksa kontrolör */
  private prefFor(sp: Speaker): VoicePref {
    if (VOICES[sp]) return VOICES[sp]
    if (sp.endsWith('-CAPT')) return { langs: ['en-US'], pitch: 0.82, rate: 1.05 }
    if (sp.endsWith('-FO')) return { langs: ['en-US'], pitch: 1.08, rate: 1.12 }
    if (sp.endsWith('-FE')) return { langs: ['en-US'], pitch: 0.95, rate: 1.05 }
    if (sp.endsWith('-RT')) return { langs: ['en-US'], pitch: 1.0, rate: 1.08 }
    return { langs: ['en-US'], pitch: 0.92, rate: 1.05 }
  }

  /** irtifa uyarısı "C-chord" gongu (L-1011 tipi; temsili) */
  chime() {
    if (!this.ctx || !this.enabled) return
    const ctx = this.ctx
    const t = ctx.currentTime
    for (const [f, d] of [
      [523.25, 0],
      [659.25, 0],
      [783.99, 0],
    ]) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = f
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t + d)
      g.gain.linearRampToValueAtTime(0.09, t + d + 0.02)
      g.gain.exponentialRampToValueAtTime(0.001, t + d + 1.6)
      o.connect(g).connect(this.master!)
      o.start(t + d)
      o.stop(t + d + 1.7)
    }
  }

  /** stick shaker: kumanda kolonunu sarsan motorun takırtısı */
  shaker(sec = 3) {
    if (!this.ctx || !this.enabled) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = 28
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 14
    const lg = ctx.createGain()
    lg.gain.value = 0.5
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0, t)
    g.gain.linearRampToValueAtTime(0.22, t + 0.05)
    g.gain.setValueAtTime(0.22, t + sec - 0.1)
    g.gain.linearRampToValueAtTime(0, t + sec)
    lfo.connect(lg).connect(g.gain)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 400
    o.connect(lp).connect(g).connect(this.master!)
    o.start(t)
    lfo.start(t)
    o.stop(t + sec)
    lfo.stop(t + sec)
  }

  /** dile uyan sesler arasından en doğal olanı: Edge "Natural/Online", Chrome "Google", macOS "Premium/Enhanced" */
  private pickVoice(langs: string[], offset = 0) {
    const rank = (v: SpeechSynthesisVoice) => (/natural|neural/i.test(v.name) ? 3 : /online|google|premium|enhanced/i.test(v.name) ? 2 : v.localService ? 0 : 1)
    for (const l of langs) {
      const m = this.voices
        .filter((x) => x.lang.replace('_', '-').toLowerCase().startsWith(l.toLowerCase()))
        .sort((a, b) => rank(b) - rank(a))
      if (m.length) return m[offset % m.length]
    }
    return undefined
  }

  private clip(url: string, radio: boolean, onEnd?: () => void, fit?: number) {
    const el = new Audio(url)
    this.clips.add(el)
    let ended = false
    const done = () => {
      if (ended) return
      ended = true
      this.clips.delete(el)
      onEnd?.()
    }
    if (radio && this.ctx && this.master) {
      // telsiz bandı: 300–3000 Hz
      const src = this.ctx.createMediaElementSource(el)
      const hp = this.ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 300
      const lp = this.ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 3000
      src.connect(hp).connect(lp).connect(this.master)
    }
    // kayıt, bir sonraki satıra kadar sığmıyorsa en çok %30 hızlandır (gerçek konuşma temposuna yaklaşır)
    if (fit && fit > 0)
      el.onloadedmetadata = () => {
        if (isFinite(el.duration) && el.duration > fit) el.playbackRate = Math.min(1.3, el.duration / fit)
      }
    el.onended = done
    el.onerror = done
    el.play().catch(done)
    return el
  }

  // ---- konuşma kuyruğu: anlatıcı ve konuşmalar sırayla, asla üst üste değil ----
  private queue: Speech[] = []
  private current: { item: Speech; cancel: () => void } | null = null
  /** ses kapalıyken anlatım süresi (sahne yine anlatım temposunda akar) */
  private silentUntil = 0

  /** konuşma ya da anlatım sürüyor ya da sırada bekliyor mu */
  busy() {
    return this.current != null || this.queue.length > 0 || this.clips.size > 0 || performance.now() < this.silentUntil
  }

  /** şu an anlatıcı mı konuşuyor (sahne bu sırada hızlandırılmaz) */
  narrating() {
    return this.current?.item.kind === 'narr' || this.queue.some((q) => q.kind === 'narr') || performance.now() < this.silentUntil
  }

  private pump() {
    if (this.current || !this.queue.length) return
    const item = this.queue.shift()!
    const next = () => {
      if (this.current?.item !== item) return
      this.current = null
      this.pump()
    }
    // takılırsa kuyruğu kilitlemesin (duraklatılmışken beklemeye devam eder)
    const limit = Math.min(Math.max(item.text.length * 90, 4000), 30000)
    let safety = 0
    const watchdog = () => {
      if (this.paused) safety = window.setTimeout(watchdog, 1000)
      else {
        this.current?.cancel()
        next()
      }
    }
    safety = window.setTimeout(watchdog, limit)
    const finish = () => {
      clearTimeout(safety)
      next()
    }
    let cancel = () => clearTimeout(safety)
    if (item.url) {
      const el = this.clip(item.url, item.radio, finish, item.fit)
      cancel = () => {
        clearTimeout(safety)
        el.onended = el.onerror = null
        el.pause()
        this.clips.delete(el)
      }
    } else if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(item.text.replace(/—|…/g, ', '))
      const pref = item.kind === 'narr' ? { langs: ['tr-TR', 'tr'], pitch: 1, rate: 1 } : this.prefFor(item.speaker ?? 'EVENT')
      const v = this.pickVoice(pref.langs)
      if (v) {
        u.voice = v
        u.lang = v.lang
      } else u.lang = pref.langs[0]
      u.pitch = pref.pitch
      u.rate = pref.rate
      u.volume = item.radio ? 0.85 : 1
      u.onend = finish
      u.onerror = finish
      speechSynthesis.speak(u)
      cancel = () => {
        clearTimeout(safety)
        u.onend = u.onerror = null
        speechSynthesis.cancel()
      }
    } else {
      setTimeout(finish, 0)
    }
    this.current = { item, cancel }
  }

  /** anlatıcı: sıraya girer; key 'narr|<bölüm>' ya da 'beat|<ara anlatım>' */
  narrate(storyId: string, key: string, text: string) {
    if (!this.enabled) {
      const est = Math.min(Math.max(text.length * 65, 3500), 15000)
      this.silentUntil = Math.max(this.silentUntil, performance.now()) + est
      return
    }
    this.queue.push({ kind: 'narr', url: this.manifest[storyId]?.[key], text, radio: false })
    this.pump()
  }

  private paused = false

  pauseSpeech() {
    this.paused = true
    this.clips.forEach((c) => c.pause())
    if ('speechSynthesis' in window) speechSynthesis.pause()
  }

  resumeSpeech() {
    this.paused = false
    this.clips.forEach((c) => c.play().catch(() => {}))
    if ('speechSynthesis' in window) speechSynthesis.resume()
  }

  /** Bir CVR/ATC satırı. Hollandaca satırlar İngilizce çevirisiyle seslendirilir.
   *  now: üst üste binen yayın (sırayı beklemeden hemen çalar). fit: bir sonraki satıra kalan süre (sn). */
  speak(line: TranscriptLine, storyId = '', opt: { now?: boolean; fit?: number } = {}) {
    if (!this.enabled || line.channel === 'event') return
    const text = line.en ?? line.text
    const url = this.manifest[storyId]?.[`${line.speaker}|${text}`]
    const radio = line.channel === 'radio'
    if (opt.now) {
      if (url) this.clip(url, radio, undefined, opt.fit)
      return
    }
    this.queue.push({ kind: 'line', url, text, radio, fit: opt.fit, speaker: line.speaker })
    this.pump()
  }

  stopSpeech() {
    this.queue = []
    const c = this.current
    this.current = null
    c?.cancel()
    this.silentUntil = 0
    this.clips.forEach((c) => c.pause())
    this.clips.clear()
    if ('speechSynthesis' in window) speechSynthesis.cancel()
  }
}

type Speech = { kind: 'narr' | 'line'; url?: string; text: string; radio: boolean; fit?: number; speaker?: Speaker }

export const audio = new AudioEngine()
