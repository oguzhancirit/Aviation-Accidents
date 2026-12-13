# Sabah raporu — CRM Kaza Simülatörü

## Linkler
- Repo (dal `claude/wizardly-albattani-zzth79`): https://github.com/oguzhancirit/Aviation-Accidents/tree/claude/wizardly-albattani-zzth79
- Önizleme (Claude artifact, yalnızca sana açık): https://claude.ai/artifact/HrxFC4C8BCdkAYiLV9mBRL

## Tamamlananlar (4 detaylı kaza, senin sınırın)
| Kaza | 3D sahne | Kameralar | İçerik |
|---|---|---|---|
| Tenerife 1977 | Sisli Los Rodeos, KLM 747 + Pan Am 747, pist/taksi yolu, çarpışma | kuş bakışı, genel, kule, apron, iki takip, iki kokpit | 12 bölüm, CVR/ATC (Hollandaca + çeviri), terimler, CRM, Swiss Cheese, mülakat, quiz, kural değişiklikleri, lisanslı Pan Am fotoğrafı |
| Eastern 401 · 1972 | Gece Everglades, L-1011, Miami ışıkları, irtifa perdesi (2.000 ft çizgisi), kaza yeri | genel, takip, yan profil, kokpit, kaza yeri | 11 bölüm, 16 terim, C-akor uyarısı, "We did something to the altitude…" |
| United 173 · 1978 | Gece Portland, DC-8, 1 saatlik bekleme paterni, Columbia Nehri, Hood Dağı, ormanda kaza yeri | genel, takip, yan profil, kokpit, kaza yeri | 10 bölüm, 15 terim, motor sönme sırası, "Fuel.", A-79-47 → CRM'in doğuşu |
| Air Florida 90 · 1982 | Karlı DCA, kuyrukta DC-9 + B737, kar yağışı, 14th Street köprüsü (araçlarla), buzlu Potomac | kule, kuyruk, takip, kokpit, köprü, nehir | 10 bölüm, 13 terim, "Anti-ice? — Off.", EPR 2,04/1,70, 4 itiraz, stick shaker, kurtarma |

Ortak: küre + yıl seçimi + uçuş listesi + rota animasyonu, kazaya özel "akılda kalıcı" bilgi kartı, ileri/geri sarılabilir zaman çizelgesi (1×–60×, çarpışmada ağır çekim), tıklanınca o ana giden transkript, cızırtılı telsiz sesi + sentez konuşma, telefonda ve masaüstünde hatasız açılış (Playwright ile kontrol edildi, konsol hatası 0), WebGL yoksa yedek görünüm.

## Verdiğim kararlar ve nedenleri
- **Her kaza bir "kit"** (veri + sahne + HUD + kokpit + ses): yeni kaza eklemek tek klasör işi; inceleme ekranı ortak.
- **Uçaklar kodla modellendi**, boyalar temsili: lisans sorunu yok. Sahne altında "boya şeması temsili" notu var.
- **Uçuş yolları rapordaki zaman işaretlerinden yaklaşık kuruldu**, coğrafya şematik: UI'da not ve "≈ yaklaşık" rozetleri var.
- **Gece kazaları (E401, UA173)** için ortak gece paketi (gökyüzü, şehir ışıkları, irtifa perdesi): karanlıkta "hiçbir şey görünmüyor" sorununu çözmek için irtifayı renkli perdeyle gösterdim.
- **Air Florida'da çarpışma anı**: köprü kamerası nehrin kuzeyinden bakar; uçak burnu yukarıda köprüye gelir, sonra kuyruk bölümü buzlu suda kalır. Ateş topu yok (raporla uyumlu).
- **Telefon HUD'u** 3 kutuya indirildi ve üst butonların altına alındı.

## Güncelleme · 13 Aralık 2026 (Claude Duet oturumu)
- **Kaynak kontrolü yapıldı:** Air Florida (NTSB AAR-82-8), Eastern 401 (AAR-73-14) ve United 173 (AAR-79-7) CVR saatleri resmi raporların FAA/arşiv kopyalarıyla karşılaştırıldı; Tenerife saatleri PBS NOVA transkriptiyle (resmi rapor kopyasında saat yok). Doğrulanan satırlardaki `≈ yaklaşık` rozetleri kaldırıldı, yanlış saatler düzeltildi (ör. Air Florida kalkış izni 15:59:24, stick shaker 16:00:39, en yüksek irtifa 352 ft; Eastern 401 çarpışma hızı ≈ 198 kt, 28° sola yatış). Kaynak bulunamayan satırlar rozetli kaldı.
- **Fotoğraflar hâlâ eksik:** commons.wikimedia.org ve upload.wikimedia.org bu ortamdan da açılmadı; lisans doğrulanamadığı için fotoğraf eklenmedi.
- **Air Florida kokpiti:** kokpit kamerasında sis mesafesi uzatıldı, pist orta hat çizgileri eklendi, kenar ışıkları büyütüldü.
- **Hikâye akışı:** her bölümde önce anlatıcı konuşur (`src/data/narration.ts`), sonra sahne oynar ve kendiliğinden sonraki bölüme geçilir. Duraklat/geri sar çalışır; akış oradan sürer. Olaysız 14 sn'den uzun aralıklar ≈ 5 sn'de geçilir.
- **Küre:** kaza özet kartı varsayılan kapalı; "ℹ Kaza özeti" ile açılır.
- **Doğal ses:** `ELEVENLABS_API_KEY=... npm run voices` anlatıcı ve CVR/ATC seslerini `public/audio/` altına üretir (≈ 9.500 karakter). Dosya yoksa tarayıcının en doğal sesi kullanılır (Edge'deki "Natural" sesler en iyisi).

## Bitmeyen / engellenen
- **Birincil kaynak doğrulaması yapılamadı.** NTSB/FAA/Wikipedia sayfaları bu ortamın güvenlik kuralıyla engellendi; içerik bilgiye dayanıyor. Kesin olmayan CVR satırları ve saatler `≈ yaklaşık` rozetli. Rapordan satır satır kontrol önerilir.
- **Gerçek fotoğraflar:** yalnızca Tenerife'de 1 lisanslı fotoğraf var (Pan Am 747, CC BY-SA). Diğer 3 kaza için Wikimedia erişimi hız sınırı/engel yüzünden yapılamadı; `photos: []` boş.
- **Air Florida kokpit görüşü:** yoğun karda pist zor seçiliyor (gerçekçi ama daha belirgin olabilir).

## Onayını bekleyenler (sabah)
1. **Kaynak doğrulama için ağ izni:** `www.ntsb.gov`, `www.faa.gov`, `commons.wikimedia.org`, `upload.wikimedia.org` izin verilirse CVR satırlarını raporlarla karşılaştırıp "yaklaşık" rozetlerini azaltırım ve kamu malı fotoğrafları eklerim.
2. **Paylaşım:** artifact şu an yalnızca sana açık. Herkese açık link ya da GitHub Pages/Cloudflare Pages yayını geri alınması zor bir adım olduğu için senin kararın.
3. **PR:** dalı `main`'e birleştirmek için PR açmamı ister misin? (İstemeden açmadım.)

## Önerilerim (bir sonraki adım)
- Her kazaya 1 dakikalık "mülakatta anlat" sesli özet modu (yol kampı skill'inle uyumlu).
- Quiz sonuçlarını tarayıcıda saklayıp kazalar arası "zayıf CRM konusu" özeti.
- Kokpit görünümüne gerçek gösterge değerleri (Air Florida için N1/EPR çifti) ve PF/PM sesli çağrılar.
- Kaynak doğrulaması geldiğinde transkriptleri rapordaki CVR ile birebir eşleme.
