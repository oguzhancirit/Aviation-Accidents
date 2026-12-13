// Anlatıcı ve CVR/ATC seslerini ElevenLabs ile üretir: public/audio/<kaza>/*.mp3 + public/audio/manifest.json
// Kullanım:  ELEVENLABS_API_KEY=... npm run voices   (ya da GitHub'da Actions → "Sesleri üret")
// Varsayılan model en ucuz doğal model olan eleven_flash_v2_5; ELEVENLABS_MODEL ile değiştirilebilir.
// Kota biterse yeniden denemez: o ana kadar üretilenleri kaydeder ve açık bir mesajla durur (çıkış kodu 0).
// Ses seçimi scripts/voices.json'da tutulur; ilk çalıştırmada hesabındaki seslerden otomatik seçilip yazılır,
// istersen dosyadaki voice_id'leri değiştirip tekrar çalıştır (var olan mp3'ler atlanır; yeniden üretmek için dosyayı sil).
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NARRATION, NARRATION_BEATS } from '../src/data/narration.ts'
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
const MODEL = process.env.ELEVENLABS_MODEL || 'eleven_flash_v2_5'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public', 'audio')
const voicesFile = join(root, 'scripts', 'voices.json')
const allStories = [tenerife, eastern401, united173, airflorida90]
// STORIES=tenerife,united-173 gibi verilirse yalnızca o kazalar seslendirilir (boş = hepsi)
const only = (process.env.STORIES ?? '').split(',').map((x) => x.trim()).filter(Boolean)
const stories = only.length ? allStories.filter((s) => only.includes(s.id)) : allStories
if (only.length && !stories.length) {
  console.error(`STORIES içinde bilinen kaza yok. Seçenekler: ${allStories.map((s) => s.id).join(', ')}`)
  process.exit(1)
}

/** konuşmacı → ses rolü: anlatıcı, kule/yaklaşma, ya da her uçağın kaptan/yardımcı/mühendis sesi */
function roleOf(speaker) {
  if (/TWR$|APP$/.test(speaker)) return 'atc'
  const [ac, r] = [speaker.replace(/-(CAPT|FO|FE|RT)$/, ''), speaker.match(/-(CAPT|FO|FE|RT)$/)?.[1]]
  return `${ac}-${r === 'RT' ? 'FO' : r}`
}

async function pickVoices() {
  if (existsSync(voicesFile)) return JSON.parse(readFileSync(voicesFile, 'utf8'))
  const r = await fetch(`${API}/voices`, { headers: { 'xi-api-key': KEY } })
  if (!r.ok) {
    const body = await r.text()
    let d = {}
    try { d = JSON.parse(body).detail ?? {} } catch {}
    if (/api_key_id_used/i.test(body)) {
      console.error("Anahtar geçersiz. ELEVENLABS_API_KEY secret'ına anahtarın kimliğini değil, oluşturulurken bir kez gösterilen 'sk_' ile başlayan anahtarın kendisini koy.")
      process.exit(1)
    }
    if (/library voices|voice_not_found/i.test(body)) throw new VoiceError(body.slice(0, 200))
    if (/missing_permissions/i.test(body)) {
      // anahtarda ses listesini okuma izni yok: ElevenLabs'in herkese açık hazır (premade) seslerini kullan
      console.log('Anahtarın ses listesi izni yok; ElevenLabs\'in hazır sesleri kullanılıyor.')
      return assign(PREMADE.narrator, PREMADE.pool)
    }
    if (r.status === 401 || /invalid_api_key|authentication/i.test(body)) {
      console.error(`ElevenLabs anahtarı reddetti (${r.status} ${d.status ?? d.code ?? ''}): ${d.message ?? ''}`)
      process.exit(1)
    }
    throw new Error(`Ses listesi alınamadı: ${r.status} ${body.slice(0, 300)}`)
  }
  const listed = (await r.json()).voices ?? []
  // ücretsiz planda API yalnızca hazır (premade) sesleri ve kendi seslerini kullanabilir
  const own = listed.filter((v) => v.category === 'premade' || v.category === 'cloned' || v.category === 'generated')
  const all = own.length ? own : listed
  const male = all.filter((v) => (v.labels?.gender ?? '').toLowerCase() === 'male')
  const pool = male.length ? male : all
  const narrator = all.find((v) => /narrat|documentary|story/i.test(JSON.stringify(v.labels ?? {}))) ?? pool[0]
  return assign(narrator.voice_id, pool.map((v) => v.voice_id))
}

// ElevenLabs'in hazır erkek sesleri (anlatıcı: George)
const PREMADE = {
  narrator: 'JBFqnCBsd6RMkjVDRZzb',
  pool: ['pNInz6obpgDQGcFmaJgB', 'onwK4e9ZLuTAKqWW03F9', 'nPczCjzI2devNBz1zQrb', 'iP95p4xoKVk53GoZ742B', 'cjVigY5qzO86Huf0OWal', 'N2lVS1w4EtoT3dr4eOWO', 'IKne3meq5aSn9XLyUdCD', 'TX3LPaxmHKxFdv7VOQHJ', 'CwhRBWXzGAHq8TQ4Fs17', 'bIHbv24MWmeRgasZH58o'],
}

function assign(narratorId, poolIds) {
  const roles = new Set()
  for (const s of allStories) for (const l of s.transcript) if (l.channel !== 'event') roles.add(`${s.id}:${roleOf(l.speaker)}`)
  const map = { narrator: narratorId }
  let i = 0
  for (const r of [...roles].sort()) {
    let v = poolIds[i++ % poolIds.length]
    if (v === narratorId && poolIds.length > 1) v = poolIds[i++ % poolIds.length]
    map[r] = v
  }
  writeFileSync(voicesFile, JSON.stringify(map, null, 2) + '\n')
  console.log(`Sesler seçildi → scripts/voices.json (${Object.keys(map).length} rol)`)
  return map
}

class QuotaError extends Error {}
class VoiceError extends Error {}
const QUOTA = /quota_exceeded|insufficient|credits|character_limit|payment_required|paid_plan_required|exceeds your quota/i

async function tts(voiceId, text, file) {
  const r = await fetch(`${API}/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text, model_id: MODEL, voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.25 } }),
  })
  if (!r.ok) {
    const body = await r.text()
    if (/library voices|voice_not_found/i.test(body)) throw new VoiceError(body.slice(0, 200))
    if (/missing_permissions/i.test(body))
      throw new QuotaError("anahtarın seslendirme (Text to Speech) izni yok; ElevenLabs'te anahtarı düzenleyip bu izni aç ve işi tekrar çalıştır.")
    if (r.status === 402 || ((r.status === 401 || r.status === 403 || r.status === 429) && QUOTA.test(body)))
      throw new QuotaError(`${r.status} ${body.slice(0, 300)}`)
    throw new Error(`${r.status} ${body.slice(0, 300)}`)
  }
  writeFileSync(file, Buffer.from(await r.arrayBuffer()))
}

/** kalan karakter hakkı; anahtarın bu izni yoksa null (o zaman yalnızca hata yanıtına bakılır) */
async function remainingChars() {
  try {
    const r = await fetch(`${API}/user/subscription`, { headers: { 'xi-api-key': KEY } })
    if (!r.ok) return null
    const j = await r.json()
    if (typeof j.character_limit !== 'number' || typeof j.character_count !== 'number') return null
    console.log(`Plan: ${j.tier ?? '?'} · kalan hak ≈ ${j.character_limit - j.character_count} karakter`)
    return j.character_limit - j.character_count
  } catch {
    return null
  }
}

function summary(lines) {
  const f = process.env.GITHUB_STEP_SUMMARY
  if (f) writeFileSync(f, lines.join('\n') + '\n', { flag: 'a' })
}

const voices = await pickVoices()
let budget = await remainingChars()
const bad = new Set()
let stopped = ''
const manifest = existsSync(join(outDir, 'manifest.json')) ? JSON.parse(readFileSync(join(outDir, 'manifest.json'), 'utf8')) : {}
let made = 0
let chars = 0
for (const s of stories) {
  const dir = join(outDir, s.id)
  mkdirSync(dir, { recursive: true })
  // manifest her seferinde yeniden kurulur: metni değişen ya da kaldırılan seslerin kaydı kalmaz
  const m = (manifest[s.id] = {})
  const h = (x) => createHash('sha1').update(x).digest('hex').slice(0, 12)
  const jobs = []
  // anlatım dosya adına metnin özeti girer: metin değişirse yalnızca o ses yeniden üretilir
  for (const c of s.chapters) {
    const text = NARRATION[s.id]?.[c.id]
    if (text) jobs.push({ key: `narr|${c.id}`, name: `narr-${c.id}-${h(text)}.mp3`, role: 'narrator', text })
  }
  for (const b of NARRATION_BEATS[s.id] ?? [])
    jobs.push({ key: `beat|${b.id}`, name: `beat-${b.id}-${h(b.text)}.mp3`, role: 'narrator', text: b.text })
  for (const l of s.transcript) {
    if (l.channel === 'event') continue
    // Hollandaca satırlar İngilizce çevirisiyle seslendirilir
    const spoken = l.en ?? l.text
    const key = `${l.speaker}|${spoken}`
    jobs.push({ key, name: `line-${h(key)}.mp3`, role: `${s.id}:${roleOf(l.speaker)}`, text: spoken.replace(/\s*\([^)]*\)/g, '').replace(/—|…/g, ', ') })
  }
  for (const j of jobs) {
    const file = join(dir, j.name)
    if (!existsSync(file) && !stopped) {
      if (budget !== null && j.text.length > budget) {
        stopped = `Karakter hakkı kalan seslere yetmiyor (kalan ≈ ${budget}).`
        continue
      }
      process.stdout.write(`${s.id}/${j.name} … `)
      try {
        // ücretsiz planda kullanılamayan bir ses çıkarsa o rolü sıradaki hazır sese geçir (karakter harcanmaz)
        for (;;) {
          const v = voices[j.role] ?? voices.narrator
          try {
            await tts(v, j.text, file)
            break
          } catch (e) {
            if (!(e instanceof VoiceError)) throw e
            bad.add(v)
            const next = PREMADE.pool.find((x) => !bad.has(x) && x !== voices.narrator)
            if (!next) throw new QuotaError('ücretsiz planda kullanılabilecek hazır ses kalmadı.')
            for (const k of Object.keys(voices)) if (voices[k] === v) voices[k] = next
            writeFileSync(voicesFile, JSON.stringify(voices, null, 2) + '\n')
            process.stdout.write(`(ses değişti) `)
          }
        }
      } catch (e) {
        if (e instanceof QuotaError) {
          stopped = `ElevenLabs isteği reddetti: ${e.message}`
          console.log('durdu')
          continue
        }
        throw e
      }
      made++
      chars += j.text.length
      if (budget !== null) budget -= j.text.length
      console.log('tamam')
    }
    if (existsSync(file)) m[j.key] = `./audio/${s.id}/${j.name}`
  }
  // artık kullanılmayan ses dosyalarını sil (durduysa silme: kalanlar sonra üretilecek)
  if (!stopped) {
    const keep = new Set(jobs.map((j) => j.name))
    for (const f of readdirSync(dir)) if (f.endsWith('.mp3') && !keep.has(f)) unlinkSync(join(dir, f))
  }
  if (!Object.keys(m).length) delete manifest[s.id]
}
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n')
const done = `${made} yeni dosya, ${chars} karakter. manifest.json güncellendi.`
if (stopped) {
  console.log(`\nDURDU: ${stopped}\nÜretilenler kaydedildi (${done}). Kalanlar, hak yenilenince aynı iş tekrar çalıştırılınca tamamlanır; var olan sesler yeniden üretilmez.`)
  summary([`### Sesler kısmen üretildi`, stopped, `${done} Kalanlar hak yenilenince tekrar çalıştırılınca üretilir.`])
} else {
  console.log(`Bitti: ${done}`)
  summary([`### Sesler üretildi`, done])
}
