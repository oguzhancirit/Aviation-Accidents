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

## Yapı
- `src/data/accidents.ts` — küre listesindeki tüm kazalar (yıl, uçuşlar, rota, kilitli mi).
- `src/data/<kaza>.ts` — bir kazanın tüm içeriği: bölümler, transkript, terimler, CRM, Swiss Cheese, quiz, kaynaklar. Yeni kaza = yeni veri dosyası + 3D sahne konfigürasyonu.
- `src/globe/*` — açılış küresi. `src/accident/*` — inceleme ekranı ve 3D sahne.
- Sahne koordinatı: metre; pist 12/30 x ekseni boyunca, x=0 eşik 12 (KB ucu), x=3400 eşik 30 (GD ucu); paralel taksi yolu z<0 (doğuya giden uçağın solu).
- Sim saati: saniye, 0 = 16:56:00 GMT. Çarpışma 17:06:50 = 650 s.

## Kararlar (kullanıcı onayladı)
- Three.js/R3F, uçaklar ve havalimanı kodla modellenir (lisans sorunu yok).
- Dil: Türkçe anlatım, ATC/CVR orijinal İngilizce (Hollandaca satırlar + çeviri), terim kartları EN + TR.
- Fotoğraf: yalnızca kamu malı / CC lisanslı, kaynak ve lisans yazılır.
- Anlatım: bölüm + ileri/geri sarılabilir zaman çizelgesi. Sonda CRM kartları, Swiss Cheese, mülakat, quiz, kural değişiklikleri.
- Küre listesi: Tenerife aktif, diğer CRM kazaları "yakında" kilitli.
- Önizleme: Claude artifact linki.

## İçerik doğruluğu
- Uydurma detay yok. Kesin olmayan bilgi `verified: false` ile işaretlenir ve UI'da "doğrulanmadı" rozeti gösterir.
- Havalimanı geometrisi şematiktir; çıkış aralıkları yaklaşık (UI'da belirtilir).
