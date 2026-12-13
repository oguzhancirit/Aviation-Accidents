// Anlatıcı ve CVR/ATC seslerini ElevenLabs ile üretir: public/audio/<kaza>/*.mp3 + public/audio/manifest.json
// Kullanım:  ELEVENLABS_API_KEY=... npm run voices
// Ses seçimi scripts/voices.json'da tutulur; ilk çalıştırmada hesabındaki seslerden otomatik seçilip yazılır,
// istersen dosyadaki voice_id'leri değiştirip tekrar çalıştır (var olan mp3'ler atlanır; yeniden üretmek için dosyayı sil).
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NARRATION } from '../src/data/narration.ts'
import { tenerife } from '../src/data/tenerife.ts'
import { eastern401 } from '../src/data/eastern401.ts'
import { united173 } from '../src/data/united173.ts'
import { airflorida90 } from '../src/data/airflorida90.ts'

const KEY = process.env.ELEVENLABS_API_KEY
if (!KEY) {
  console.error('ELEVENLABS_API_KEY tanımlı değil. Örnek: ELEVENLABS_API_KEY=sk_... npm run voices')
  process.exit(1)
}
const API = 'https://api.elevenlabs.io/v1'
const MODEL = process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public', 'audio')
const voicesFile = join(root, 'scripts', 'voices.json')
const stories = [tenerife, eastern401, united173, airflorida90]

/** konuşmacı → ses rolü: anlatıcı, kule/yaklaşma, ya da her uçağın kaptan/yardımcı/mühendis sesi */
function roleOf(speaker) {
  if (/TWR$|APP$/.test(speaker)) return 'atc'
  const [ac, r] = [speaker.replace(/-(CAPT|FO|FE|RT)$/, ''), speaker.match(/-(CAPT|FO|FE|RT)$/)?.[1]]
  return `${ac}-${r === 'RT' ? 'FO' : r}`
}

async function pickVoices() {
  if (existsSync(voicesFile)) return JSON.parse(readFileSync(voicesFile, 'utf8'))
  const r = await fetch(`${API}/voices`, { headers: { 'xi-api-key': KEY } })
  if (!r.ok) throw new Error(`Ses listesi alınamadı: ${r.status} ${await r.text()}`)
  const all = (await r.json()).voices ?? []
  const male = all.filter((v) => (v.labels?.gender ?? '').toLowerCase() === 'male')
  const pool = male.length ? male : all
  const narrator = all.find((v) => /narrat|documentary|story/i.test(JSON.stringify(v.labels ?? {}))) ?? pool[0]
  const roles = new Set()
  for (const s of stories) for (const l of s.transcript) if (l.channel !== 'event') roles.add(`${s.id}:${roleOf(l.speaker)}`)
  const map = { narrator: narrator.voice_id }
  let i = 0
  for (const r of [...roles].sort()) {
    let v = pool[i++ % pool.length]
    if (v.voice_id === narrator.voice_id && pool.length > 1) v = pool[i++ % pool.length]
    map[r] = v.voice_id
  }
  writeFileSync(voicesFile, JSON.stringify(map, null, 2) + '\n')
  console.log(`Sesler seçildi → scripts/voices.json (${Object.keys(map).length} rol)`)
  return map
}

async function tts(voiceId, text, file) {
  const r = await fetch(`${API}/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text, model_id: MODEL, voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.25 } }),
  })
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`)
  writeFileSync(file, Buffer.from(await r.arrayBuffer()))
}

const voices = await pickVoices()
const manifest = existsSync(join(outDir, 'manifest.json')) ? JSON.parse(readFileSync(join(outDir, 'manifest.json'), 'utf8')) : {}
let made = 0
let chars = 0
for (const s of stories) {
  const dir = join(outDir, s.id)
  mkdirSync(dir, { recursive: true })
  const m = (manifest[s.id] ??= {})
  const jobs = []
  for (const c of s.chapters) {
    const text = NARRATION[s.id]?.[c.id]
    if (text) jobs.push({ key: `narr|${c.id}`, name: `narr-${c.id}.mp3`, voice: voices.narrator, text })
  }
  for (const l of s.transcript) {
    if (l.channel === 'event') continue
    const key = `${l.speaker}|${l.text}`
    const name = `line-${createHash('sha1').update(key).digest('hex').slice(0, 12)}.mp3`
    jobs.push({ key, name, voice: voices[`${s.id}:${roleOf(l.speaker)}`] ?? voices.narrator, text: l.text.replace(/—|…/g, ', ') })
  }
  for (const j of jobs) {
    const file = join(dir, j.name)
    if (!existsSync(file)) {
      process.stdout.write(`${s.id}/${j.name} … `)
      await tts(j.voice, j.text, file)
      made++
      chars += j.text.length
      console.log('tamam')
    }
    m[j.key] = `./audio/${s.id}/${j.name}`
  }
}
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n')
console.log(`Bitti: ${made} yeni dosya, ${chars} karakter. manifest.json güncellendi.`)
