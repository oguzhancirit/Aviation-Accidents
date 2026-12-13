# CRM Kaza Simülatörü — Proje Kuralları

## Amaç
Pilot adayı (Oğuzhan, havacılık mühendisi) için CRM mülakatına hazırlık aracı. Kazalar 3D sahnelerle, resmî rapor detay seviyesinde hikâyeleştirilir.

## Token kuralları
- Yanıtlar Türkçe ve kısa: sonuç + sonraki adım.
- Önce Grep/Glob, sonra yalnızca gereken satır aralığını oku. node_modules, dist, lock, textures okunmaz.
- Sessiz komutlar: `git status -s`, `git log --oneline -n 10`, uzun çıktıyı `tail -n 40` ile kes.
- Küçük diff, kapsam dışı refactor yok.

## Teknoloji
- Vite + React + TypeScript, three.js / @react-three/fiber / @react-three/drei, zustand.
- `vite.config.ts` içinde `base: './'` (artifact ve statik hosting için göreli yollar).
- Dünya dokuları: `public/textures` (three-globe örnekleri, MIT; kaynak: NASA Blue Marble).
- Fontlar: @fontsource-variable/inter (npm, internetten font çekilmez).

## Kapsam
- 4 detaylı kaza (kullanıcı sınırı): Tenerife 1977, Eastern 401 (1972), United 173 (1978), Air Florida 90 (1982). Daha fazlası eklenmez.

## Yapı
- `src/data/accidents.ts` — küre listesindeki kazalar (yıl, uçuşlar, rota, hook, keyFacts, kilitli mi).
- `src/data/<kaza>.ts` — bir kazanın tüm içeriği: bölümler, transkript, terimler, CRM, Swiss Cheese, quiz, kaynaklar.
- `src/accident/kits/<kaza>.tsx` — kit: story + lazy Scene + kameralar + etiketler + HUD + Kokpit + ses/cue. `kits/index.ts` içinde KITS'e kaydedilir.
  Yeni kaza = veri dosyası + `src/accident/<kısa>/{path.ts,Scene.tsx}` + kit + KITS kaydı + accidents.ts'de `locked: false`.
- `src/accident/SceneShell.tsx` — ortak Canvas: statik kameralar, takip kameraları `(t) => {pos,target,fov?,snap?,up?}`, sis fonksiyonu, saat, Burst/DebrisField.
- `src/accident/flightPath.ts` — `makePath({wp, spd, alt, impact})`: hız profilinden yay uzunluğu, dönüşten yatış, dikey hızdan yunuslama.
- `src/accident/night.tsx` — gece ortak parçaları: acQuat, NightSky, CityLights, AltitudeCurtain, Forest, RunwayLights.
- `src/accident/Airliner.tsx` — kodla modellenen uçaklar (747, L-1011, DC-8, B737-200, DC-9) ve temsili boyalar.
- `src/globe/*` — açılış küresi. `src/accident/*` — inceleme ekranı.
- Uçak yerel ekseni: ileri +x, yukarı +y, sol −z. Negatif roll = sola yatış.

## Sahne koordinatları (metre) ve sim saati (saniye)
- Tenerife: pist 12/30 x ekseni; x=0 eşik 12, x=3400 eşik 30; taksi yolu z<0. 0 = 16:56:00 GMT, çarpışma 650 s.
- Eastern 401: orijin MIA, x doğu, −z kuzey. 0 = 23:32:00 EST.
- United 173: orijin PDX. 0 = 17:05:00 PST.
- Air Florida 90: x kuzey (pist 36), z doğu; x=0 eşik 36. 0 = 15:40:00 EST, çarpışma 16:01:01.

## Kararlar (kullanıcı onayladı)
- Three.js/R3F, uçaklar ve havalimanı kodla modellenir (lisans sorunu yok).
- Dil: Türkçe anlatım, ATC/CVR orijinal İngilizce (Hollandaca satırlar + çeviri), terim kartları EN + TR.
- Fotoğraf: yalnızca kamu malı / CC lisanslı, kaynak ve lisans yazılır.
- Anlatım: bölüm + ileri/geri sarılabilir zaman çizelgesi. Sonda CRM kartları, Swiss Cheese, mülakat, quiz, kural değişiklikleri.
- Küre listesi: 4 kaza da aktif.
- Önizleme: Claude artifact linki.

## İçerik doğruluğu
- Uydurma detay yok. Kesin olmayan bilgi `verified: false` ile işaretlenir ve UI'da "doğrulanmadı" rozeti gösterir.
- Havalimanı geometrisi şematiktir; çıkış aralıkları yaklaşık (UI'da belirtilir).
- Uçuş yolları rapordaki zaman işaretlerinden yaklaşık kurgulanır; boyalar temsilidir (sahne altı notunda yazar).
- CVR saatleri NTSB raporlarının FAA/arşiv kopyalarıyla (Tenerife: PBS NOVA) Aralık 2026'da kontrol edildi; kaynak bulunamayan satırlar `approx` rozetlidir.
