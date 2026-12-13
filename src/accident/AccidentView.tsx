import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { AccidentStory, Term, Verification } from '../data/types'
import { useStore } from '../store'
import Learn from './Learn'
import { SoundButton, useAudioDirector, useSoundOn } from './AudioDirector'
import { KITS } from './kits'
import type { Kit } from './kits/types'
import { LabelLayer } from './labels'
import { NoWebGL, SceneBoundary } from '../lib/SafeCanvas'

export function VBadge({ v }: { v: Verification }) {
  if (v === 'report') return null
  return (
    <span className={`vbadge ${v}`} title={v === 'approx' ? 'Zaman/geometri yaklaşık' : 'Birincil kaynakla doğrulanamadı'}>
      {v === 'approx' ? '≈ yaklaşık' : 'doğrulanmadı'}
    </span>
  )
}

function TermCard({ term, onClose }: { term: Term; onClose: () => void }) {
  return (
    <div className="term-card" role="dialog">
      <button className="x" onClick={onClose} aria-label="Kapat">
        ×
      </button>
      <div className="term-en">{term.en}</div>
      {term.abbr && <div className="term-abbr">{term.abbr}</div>}
      <div className="term-tr">{term.tr}</div>
      <p>{term.def}</p>
      <div className="term-why">
        <b>Bu sahnede neden önemli?</b>
        <p>{term.why}</p>
      </div>
      {term.example && <div className="term-ex">{term.example}</div>}
    </div>
  )
}

/** zamana göre bölüm: başlangıcı ≤ t < bitişi olan son bölüm; yoksa başlangıcı ≤ t olan son bölüm */
function chapterAt(story: AccidentStory, t: number) {
  let inRange = -1
  let started = 0
  story.chapters.forEach((c, i) => {
    if (c.start <= t) started = i
    if (c.start <= t && t < c.end) inRange = i
  })
  return inRange >= 0 ? inRange : started
}

function Transcript({ story, tz }: { story: AccidentStory; tz: string }) {
  const simT = useStore((s) => s.simT)
  const box = useRef<HTMLDivElement>(null)
  const current = useMemo(() => {
    let idx = -1
    story.transcript.forEach((l, i) => {
      if (l.t <= simT + 0.01) idx = i
    })
    return idx
  }, [simT, story])
  useEffect(() => {
    const el = box.current?.querySelector(`[data-i="${current}"]`) as HTMLElement | null
    if (el && box.current) box.current.scrollTo({ top: el.offsetTop - box.current.clientHeight / 2, behavior: 'smooth' })
  }, [current])
  return (
    <div className="transcript" ref={box}>
      <div className="tr-head">
        CVR / ATC transkripti <span className="muted">{tz} · tıkla: o ana git</span>
      </div>
      {story.transcript.map((l, i) => {
        const sp = story.speakers[l.speaker] ?? { name: l.speaker, cls: 'evt' }
        return (
          <div
            key={i}
            data-i={i}
            className={`tline ${sp.cls} ${l.channel} ${i === current ? 'now' : ''} ${l.t > simT ? 'future' : ''} ${l.overlap ? 'overlap' : ''}`}
            onClick={() => useStore.setState({ simT: l.t, chapter: chapterAt(story, l.t) })}
          >
            <div className="tmeta">
              <span className="ttime">{l.time}</span>
              <span className="tspk">{sp.name}</span>
              <span className="tch">{l.channel === 'radio' ? '📻' : l.channel === 'cockpit' ? 'CVR' : ''}</span>
              <VBadge v={l.v} />
            </div>
            <div className="ttext">“{l.text}”</div>
            {l.en && <div className="ten">EN: {l.en}</div>}
            <div className="ttr">{l.tr}</div>
            {l.note && i === current && <div className="tnote">{l.note}</div>}
          </div>
        )
      })}
    </div>
  )
}

function SlowMoBadge({ kit }: { kit: Kit }) {
  const on = useStore((s) => !!kit.slowMo && s.playing && s.speed === 1 && s.simT > kit.slowMo[0] && s.simT < kit.slowMo[1])
  return on ? <div className="slowmo">AĞIR ÇEKİM ×0,5</div> : null
}

function useImpactShake(story: AccidentStory) {
  useEffect(() =>
    useStore.subscribe((s, p) => {
      if (s.playing && p.simT < story.impactT && s.simT >= story.impactT) {
        const el = document.querySelector('.accident-view .scene-wrap')
        el?.classList.remove('shake')
        void (el as HTMLElement | null)?.offsetWidth
        el?.classList.add('shake')
      }
    }),
  [story])
}

function Timeline({ kit }: { kit: Kit }) {
  const { story } = kit
  const { simT, playing, speed, setSimT, setPlaying, setSpeed } = useStore()
  const max = story.simEnd
  const marks = story.chapters.filter((c) => c.end > c.start)
  return (
    <div className="timeline">
      <button className="play" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Duraklat' : 'Oynat'}>
        {playing ? '❚❚' : '▶'}
      </button>
      <div className="tl-track">
        <input
          type="range"
          min={0}
          max={max}
          step={0.1}
          value={simT}
          onChange={(e) => {
            setPlaying(false)
            setSimT(Number(e.target.value))
          }}
          aria-label="Zaman çizelgesi"
        />
        <div className="tl-marks">
          {marks.map((c) => (
            <span key={c.id} style={{ left: `${(c.start / max) * 100}%` }} title={c.title} />
          ))}
          <span className="impact" style={{ left: `${(story.impactT / max) * 100}%` }} title="Çarpışma" />
        </div>
        <div className="tl-labels">
          {kit.tlLabels.map((l) => {
            const x = (l.t / max) * 100
            return (
              <span key={l.label} className={l.red ? 'red' : ''} style={{ left: `${x}%`, transform: `translateX(${x < 4 ? 0 : x > 96 ? -100 : -50}%)` }}>
                {l.label}
              </span>
            )
          })}
        </div>
      </div>
      <div className="speeds">
        {kit.speeds.map((s) => (
          <button key={s} className={speed === s ? 'on' : ''} onClick={() => setSpeed(s)}>
            {s}×
          </button>
        ))}
      </div>
    </div>
  )
}

export default function AccidentView({ active = true }: { active?: boolean }) {
  const selectedId = useStore((s) => s.selectedId)
  const kit = KITS[selectedId ?? 'tenerife'] ?? KITS.tenerife
  const { story, Scene, Hud, Cockpit } = kit
  const { chapter, goChapter, backToGlobe, cameraOverride, setCameraOverride, camera } = useStore()
  const [tab, setTab] = useState<'story' | 'learn' | 'cvr'>('story')
  const [term, setTerm] = useState<Term | null>(null)
  const ch = story.chapters[chapter]
  useImpactShake(story)
  const soundOn = useSoundOn()
  useAudioDirector(kit, active && soundOn)
  const termsById = useMemo(() => Object.fromEntries(story.terms.map((t) => [t.id, t])), [story])

  useEffect(() => {
    if (!active) return
    const c = story.chapters[0]
    goChapter(0, c.start, c.end, c.camera)
    setTab('story')
  }, [story, goChapter, active])

  const go = (i: number) => {
    const c = story.chapters[i]
    if (!c) return
    setTerm(null)
    goChapter(i, c.start, c.end, c.camera)
    document.querySelector('.story-body')?.scrollTo({ top: 0 })
  }

  return (
    <div className="accident-view">
      <div className="scene-wrap">
        <SceneBoundary key={`b-${story.id}`} fallback={<NoWebGL what="3D kaza sahnesi" />}>
          <Suspense fallback={<div className="loading">Sahne yükleniyor…</div>}>
            <Scene key={story.id} active={active} labels={kit.labels} />
          </Suspense>
        </SceneBoundary>
        <LabelLayer key={`l-${story.id}`} labels={kit.labels} />
        <Hud />
        <Cockpit />
        <SlowMoBadge kit={kit} />
        <div className="cam-bar">
          {kit.cams.map((c) => (
            <button key={c.id} className={(cameraOverride ?? camera) === c.id ? 'on' : ''} onClick={() => setCameraOverride(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="schematic-note">{kit.note}</div>
      </div>

      <header className="topbar">
        <button className="back" onClick={backToGlobe}>
          ← Küre
        </button>
        <div className="tb-title">
          <b>{kit.title}</b>
          <span>{kit.subtitle}</span>
        </div>
        <SoundButton />
      </header>

      <aside className="panel story-panel">
        <nav className="tabs">
          <button className={tab === 'story' ? 'on' : ''} onClick={() => setTab('story')}>
            Hikâye
          </button>
          <button className={`only-mobile ${tab === 'cvr' ? 'on' : ''}`} onClick={() => setTab('cvr')}>
            CVR/ATC
          </button>
          <button className={tab === 'learn' ? 'on' : ''} onClick={() => setTab('learn')}>
            Analiz ve mülakat
          </button>
        </nav>

        {tab === 'story' && (
          <div className="story-body">
            <div className="ch-nav">
              <span className="ch-count">
                Bölüm {chapter + 1}/{story.chapters.length}
              </span>
              <div className="dots">
                {story.chapters.map((c, i) => (
                  <button key={c.id} className={i === chapter ? 'on' : i < chapter ? 'done' : ''} onClick={() => go(i)} title={c.title} aria-label={c.title} />
                ))}
              </div>
            </div>
            <div className="ch-clock">{ch.clock}</div>
            <h2>{ch.title}</h2>
            {ch.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            {ch.facts && (
              <dl className="facts">
                {ch.facts.map((f) => (
                  <div key={f.label}>
                    <dt>{f.label}</dt>
                    <dd>
                      {f.value} <VBadge v={f.v} />
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {ch.photo !== undefined && story.photos[ch.photo] && (
              <figure className="ch-photo">
                <img src={story.photos[ch.photo].src} alt={story.photos[ch.photo].caption} loading="lazy" />
                <figcaption>
                  {story.photos[ch.photo].caption} · {story.photos[ch.photo].author} ·{' '}
                  <a href={story.photos[ch.photo].url} target="_blank" rel="noreferrer">
                    {story.photos[ch.photo].license}
                  </a>
                </figcaption>
              </figure>
            )}
            {ch.callout && (
              <div className={`callout ${ch.callout.kind}`}>
                <b>{ch.callout.title}</b>
                <p>{ch.callout.text}</p>
              </div>
            )}
            <div className="terms">
              <div className="sec-title">Bu sahnede öğren</div>
              <div className="chips">
                {ch.terms.map((id) => {
                  const t = termsById[id]
                  if (!t) return null
                  return (
                    <button key={id} className={`chip term ${term?.id === id ? 'on' : ''}`} onClick={() => setTerm(term?.id === id ? null : t)}>
                      {t.en}
                      {t.abbr && t.abbr.length < 6 ? ` (${t.abbr})` : ''}
                    </button>
                  )
                })}
              </div>
              {term && <TermCard term={term} onClose={() => setTerm(null)} />}
            </div>
            {chapter === 0 && (
              <div className="people">
                {story.people.map((p) => (
                  <div key={p.aircraft} className="crew">
                    <b>{p.aircraft}</b>
                    {p.rows.map((r) => (
                      <div key={r.name} className="crew-row">
                        <span>{r.role}</span>
                        <span>{r.name}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
            <div className="ch-buttons">
              <button disabled={chapter === 0} onClick={() => go(chapter - 1)}>
                ← Önceki
              </button>
              {ch.end > ch.start && (
                <button onClick={() => go(chapter)} className="ghost">
                  ↺ Sahneyi tekrar oynat
                </button>
              )}
              {chapter < story.chapters.length - 1 ? (
                <button className="primary" onClick={() => go(chapter + 1)}>
                  Sonraki →
                </button>
              ) : (
                <button className="primary" onClick={() => setTab('learn')}>
                  Analize geç →
                </button>
              )}
            </div>
          </div>
        )}
        {tab === 'cvr' && <Transcript story={story} tz={kit.tz === 'Z' ? 'GMT' : kit.tz} />}
        {tab === 'learn' && <Learn story={story} />}
      </aside>

      <aside className="panel cvr-panel">
        <Transcript story={story} tz={kit.tz === 'Z' ? 'GMT' : kit.tz} />
      </aside>

      <Timeline kit={kit} />
    </div>
  )
}
