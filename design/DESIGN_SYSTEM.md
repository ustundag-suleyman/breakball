# breakball — Tasarım Sistemi (Design System) `v0.3`

> **Sürüm**: **`v0.3`** (tek sabit `APP_VERSION` üzerinden yönetilir; logo yanında versiyon rozeti olarak gösterilir).
> **Marka / Wordmark**: **`breakball`** (tümü küçük harf, `Space Grotesk 700`, `letter-spacing: -0.03em`; top ikonu olmadan yalın tipografik wordmark + opsiyonel `#00B444` vurgu noktası + hemen sağında kompakt `v0.3` versiyon rozeti; sekme başlığı `<title>breakball</title>`).
> **Estetik Yönelim**: `ballball.club` tarzında **Modern Zümrüt Gece Stadyumu** — `#00B444` merkezli koyu zümrüt-kömür yüzeyler, projektör derinliği, 3 farklı rekabetçi arena teması (**Klasik Çim**, **Salon Futsal**, **Buz Arenası**) ve tüm sahalarda keskin ayrışan **12 seçilebilir takım rengi**.
> **Hedef Platform**: Masaüstü odaklı Web (1024px+ optimal, 768px+ uyumlu), HTML5 Canvas 2D (60–240 Hz sınırsız rAF akıcılığı) + React HUD.
> **Referans Belge**: `docs/PROJECT_SPEC.md`

---

## 1. Tasarım İlkeleri

1. **Saha Önceliği (Zero-Noise Arena)**: Maç sırasında arayüz kenarlara çekilir; göz yalnızca topu, 2 ifadeli gözlü oyuncuları, 3 dash noktasını ve karakter sınırına oturan belirgin vuruş halkasını takip eder.
2. **Anlık Okunabilirlik**: Skor, kronometre, 3 basamağa kadar (`60`–`240 FPS`) canlı `FPS`, `ms` ping, rövanş sayacı ve istatistik tablosu `tabular-nums` (sabit genişlikli rakam) ile kaymadan okunur.
3. **3 Saha Temasında Keskin Takım Kimliği**: Ana vurgu rengi `#00B444` zümrüt yeşilidir. Seçilebilir **12 takım renginin** tamamı **Klasik Çim**, **Salon Futsal** ve **Buz Arenası** zeminlerinin her üçünde de minimum **`4.61:1`** kontrast ve net renk ayrımı sağlar.
4. **60–240 Hz Yüksek Akıcılık**: Client tarafında yapay 60 FPS tavanı yoktur. Ağır `shadowBlur` filtreleri yasaktır; statik saha ve oyuncu gövde sprite'ları önbellekte tutulur, 2 göz, vuruş halkası ve esnek kale fileleri hafif Canvas çizimleriyle her karede çizilir.
5. **Erişilebilirlik (WCAG 2.1 AA/AAA)**: Tüm metin ve etkileşimli bileşenler minimum `4.5:1` (büyük metin/UI grafikler `3:1`) kontrastı sağlar. `#00B444` üzerinde her zaman koyu zümrüt-siyah **`#021007`** metin (`7.05:1`, AAA) kullanılır; beyaz metin (`2.76:1`, başarısız) **kesinlikle yasaktır**.

---

## 2. Renk Sistemi ve Tokenlar (`v0.3`)

### 2.1 Zemin ve Yüzey Katmanları (`#00B444` Zümrüt Gece Stadyumu)

`#00B444` (hue `143°`) ile doğal armoni kuran koyu zümrüt-kömür stadyum yüzeyleri:

| Token | Hex / RGBA | Kullanım |
| :--- | :--- | :--- |
| `--bg-canvas-void` | `#050c08` | Varsayılan maç ekranı dış stadyum boşluğu (letterbox) |
| `--bg-primary` | `#09120d` | Ana uygulama arka planı, input dolgusu |
| `--bg-surface` | `#0f1a14` | Ana kartlar, oda listesi, lobi panelleri |
| `--bg-elevated` | `#15231b` | Modallar, renk seçici popover, Hızlı Maç bloğu, aktif kart yüzeyi |
| `--bg-interactive` | `#1c2f24` | Hover edilmiş liste satırları, ikincil buton, `Renk` kapsül butonu |
| `--bg-interactive-active` | `#243b2e` | Basılı (active) yüzey durumu |
| `--bg-glass` | `rgba(15, 26, 20, 0.82)` | Maç içi skor tabelası, FPS/Ping kapsülü, maç içi sohbet |
| `--bg-backdrop` | `rgba(4, 10, 6, 0.78)` | Modal ve maç sonu overlay karartması |

### 2.2 Kenarlıklar (Borders)

| Token | Value | Kullanım |
| :--- | :--- | :--- |
| `--border-subtle` | `rgba(230, 248, 237, 0.08)` | Kart dış sınırları, liste ayırıcıları, HUD iç bölücü |
| `--border-default` | `rgba(230, 248, 237, 0.14)` | Input varsayılan kenarlığı, ikincil buton, `Renk` tetikleyici |
| `--border-strong` | `rgba(230, 248, 237, 0.26)` | Input hover, buton hover, seçili pasif öğe |
| `--border-accent` | `rgba(0, 180, 68, 0.58)` | Odaklanmış/seçili ana aksiyon çerçevesi, `v0.3` rozeti, seçili saha kartı |

### 2.3 Ana Marka ve Aksiyon (`#00B444` — Zümrüt Stadyum Yeşili)

| Token | Hex / RGBA | WCAG 2.1 Doğrulaması | Kullanım |
| :--- | :--- | :--- | :--- |
| `--accent-primary` | `#00B444` | `#021007` metin ile **`7.05:1` (AAA)**; `#0f1a14` üzerinde **`6.46:1` (AA+)** | Birincil CTA (**Hızlı Maç**, **Maçı Başlat**, **Hızlı Rövanş**, **Lobi Oluştur** submit), marka noktası, odak halkası |
| `--accent-hover` | `#12c956` | `#021007` metin ile **`8.81:1` (AAA)** | Birincil CTA hover durumu |
| `--accent-active` | `#009839` | `#021007` metin ile **`5.14:1` (AA)** | Birincil CTA basılı (active) durumu |
| `--accent-text` | `#34e073` | `#0f1a14` üzerinde **`10.23:1` (AAA)**; `#15231b` üzerinde **`9.36:1` (AAA)**; `--accent-tint` / yüzey üzerinde **`8.00:1` (AAA)** | Koyu veya tint yüzeylerde aksiyon metni, `v0.3` sürüm rozeti, rövanş oy verildi metni, seçili saha etiketi |
| `--accent-tint` | `rgba(0, 180, 68, 0.16)` | — | `v0.3` rozeti dolgusu, seçili saha kartı / Hızlı Maç vurgu dolgusu, rövanş onaylandı yüzeyi |
| `--accent-glow` | `rgba(0, 180, 68, 0.32)` | — | Birincil CTA dış ışıltısı, odak gölgesi |
| `--text-on-accent` | `#021007` | `#00B444` üzerinde **`7.05:1` (AAA)** | `#00B444` / `#12c956` / `#009839` ve 12 takım swatch'ı üzerindeki onay (`✓`) ikonları |

> **Yasaklı Düşük Kontrast Kombinasyonları (WCAG 2.1)**:
> - `#FFFFFF` metin/ikon üzerinde `#00B444` (`2.76:1`), `#12c956` (`2.21:1`) veya `#009839` (`3.78:1`) kullanımı **yasaktır**. Dolu vurgu butonları ve seçili segmentlerde her zaman `--text-on-accent` (`#021007`) kullanılır.
> - Takım renk swatch'ları (özellikle `white` `#e2e8f0`, `gold` `#facc15`, `cyan` `#22d3ee`, `teal` `#2dd4bf`) üzerinde beyaz `✓` ikonu (`1.23:1`–`1.86:1`) **yasaktır**; seçili onay işareti her 12 renkte de `--text-on-accent` (`#021007`, `6.52:1`–`15.78:1`) olarak çizilir.

### 2.4 Seçilebilir 12 Takım Rengi Paleti (`TEAM_COLOR_PRESETS`)

Her üç saha tipinde (**Klasik Çim** `#102a1b/#143322`, **Salon Futsal** `#2b1e14/#322318`, **Buz Arenası** `#102338/#152c45`) minimum **`4.61:1`** kontrast sağlayan ve birbirinden net ayrışan **12 hazır takım rengi** (`4×3` ızgara):

- **Varsayılan Takım A**: `violet` (**Lila**)
- **Varsayılan Takım B**: `orange` (**Mercan**)
- **Çakışma Kuralı**: İki takım aynı renk ID'sini aynı anda seçemez.
- **`white` (Beyaz) Ayrışma Kuralı**: Beyaz top (`r = 13`, saf `#ffffff` parlak çekirdek) ile karışmaması için `white` takımı gümüş-buz tonu (`primary: #e2e8f0`, `deep: #64748b` belirgin 3D kenar derinliği), daha büyük gövde (`r = 21`), koyu dış çizgi, 2 koyu çerçeveli göz, üst isim etiketi ve 3 dash noktasıyla net biçimde ayrışır.

| ID | Türkçe Ad | `primary` | `bright` | `deep` | `goalBg` | `goalNet` | `tint` | `border` | Min. Saha Kontrastı *(Çim / Futsal / Buz)* |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`violet`** *(Vars. A)* | **Lila** | `#a78bfa` | `#c4b5fd` | `#6d28d9` | `rgba(167, 139, 250, 0.13)` | `rgba(196, 181, 253, 0.30)` | `rgba(167, 139, 250, 0.14)` | `rgba(167, 139, 250, 0.44)` | `5.06` / `5.55` / `5.22` |
| **`orange`** *(Vars. B)* | **Mercan** | `#fb923c` | `#fdba74` | `#c2410c` | `rgba(251, 146, 60, 0.13)` | `rgba(253, 186, 116, 0.30)` | `rgba(251, 146, 60, 0.14)` | `rgba(251, 146, 60, 0.44)` | `6.08` / `6.68` / `6.28` |
| **`blue`** | **Mavi** | `#60a5fa` | `#93c5fd` | `#1d4ed8` | `rgba(96, 165, 250, 0.13)` | `rgba(147, 197, 253, 0.30)` | `rgba(96, 165, 250, 0.14)` | `rgba(96, 165, 250, 0.44)` | `5.41` / `5.95` / `5.59` |
| **`crimson`** | **Kırmızı** | `#fb6472` | `#fda4af` | `#be123c` | `rgba(251, 100, 114, 0.13)` | `rgba(253, 164, 175, 0.30)` | `rgba(251, 100, 114, 0.14)` | `rgba(251, 100, 114, 0.44)` | `4.70` / `5.16` / `4.85` |
| **`gold`** | **Altın** | `#facc15` | `#fde047` | `#a16207` | `rgba(250, 204, 21, 0.13)` | `rgba(253, 224, 71, 0.30)` | `rgba(250, 204, 21, 0.14)` | `rgba(250, 204, 21, 0.44)` | `8.98` / `9.87` / `9.28` |
| **`cyan`** | **Turkuaz** | `#22d3ee` | `#67e8f9` | `#0e7490` | `rgba(34, 211, 238, 0.13)` | `rgba(103, 232, 249, 0.30)` | `rgba(34, 211, 238, 0.14)` | `rgba(34, 211, 238, 0.44)` | `7.61` / `8.36` / `7.86` |
| **`pink`** | **Pembe** | `#f472b6` | `#f9a8d4` | `#be185d` | `rgba(244, 114, 182, 0.13)` | `rgba(249, 168, 212, 0.30)` | `rgba(244, 114, 182, 0.14)` | `rgba(244, 114, 182, 0.44)` | `5.19` / `5.71` / `5.36` |
| **`magenta`** | **Orkide** | `#e879f9` | `#f5d0fe` | `#a21caf` | `rgba(232, 121, 249, 0.13)` | `rgba(245, 208, 254, 0.30)` | `rgba(232, 121, 249, 0.14)` | `rgba(232, 121, 249, 0.44)` | `5.59` / `6.14` / `5.77` |
| **`white`** *(v0.3 YENİ)* | **Beyaz** | `#e2e8f0` | `#f8fafc` | `#64748b` | `rgba(226, 232, 240, 0.13)` | `rgba(248, 250, 252, 0.32)` | `rgba(226, 232, 240, 0.14)` | `rgba(226, 232, 240, 0.46)` | `11.16` / `12.26` / `11.52` |
| **`teal`** *(v0.3 YENİ)* | **Deniz Yeşili** | `#2dd4bf` | `#5eead4` | `#0f766e` | `rgba(45, 212, 191, 0.13)` | `rgba(94, 234, 212, 0.30)` | `rgba(45, 212, 191, 0.14)` | `rgba(45, 212, 191, 0.44)` | `7.39` / `8.12` / `7.63` |
| **`indigo`** *(v0.3 YENİ)* | **İndigo** | `#818cf8` | `#a5b4fc` | `#4338ca` | `rgba(129, 140, 248, 0.13)` | `rgba(165, 180, 252, 0.30)` | `rgba(129, 140, 248, 0.14)` | `rgba(129, 140, 248, 0.44)` | `4.61` / `5.07` / `4.76` |
| **`amber`** *(v0.3 YENİ)* | **Kehribar** | `#f59e0b` | `#fcd34d` | `#b45309` | `rgba(245, 158, 11, 0.13)` | `rgba(252, 211, 77, 0.30)` | `rgba(245, 158, 11, 0.14)` | `rgba(245, 158, 11, 0.44)` | `6.41` / `7.04` / `6.62` |

*(Not: Tablodaki saha kontrastları her sahanın daha açık şeridi — `classicB #143322`, `futsalB #322318`, `iceB #152c45` — baz alınarak en zorlayıcı senaryo için hesaplanmıştır.)*

**Sabit Rol (İzleyici)**:

| Rol | Primary | Bright | Deep | Surface Tint | Border |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **İzleyici (Spectator)** | `#94a3b8` | `#cbd5e1` | `#475569` | `rgba(148, 163, 184, 0.12)` | `rgba(148, 163, 184, 0.30)` |

### 2.5 Metin Hiyerarşisi

| Token | Hex | Kontrast (`#0f1a14` / `#15231b` / `#1c2f24`) | Kullanım |
| :--- | :--- | :--- | :--- |
| `--text-primary` | `#eef7f1` | `16.30:1` / `14.91:1` / `12.97:1` (AAA) | Başlıklar, oyuncu adları, takım adları, skor |
| `--text-secondary` | `#a1b8aa` | `8.45:1` / `7.73:1` / `6.72:1` (AAA/AA+) | Yardımcı metin, oda meta verisi, tablo başlıkları |
| `--text-muted` | `#7e9788` | `5.66:1` / `5.18:1` / `4.50:1` (AA) | Placeholder, zaman damgası, pasif bilgi |
| `--text-disabled` | `#4a5e52` | — | Devre dışı kontrol metni |
| `--text-on-accent` | `#021007` | `7.05:1` (`#00B444` üzerinde AAA) | Ana aksiyon buton metni ve swatch onay ikonları |

### 2.6 Anlamsal Durum Renkleri (Semantic)

| Durum | Primary | Surface Tint | Border | Kullanım |
| :--- | :--- | :--- | :--- | :--- |
| **Başarı / İyi Ping / İyi FPS** | `#4ade80` | `rgba(74, 222, 128, 0.14)` | `rgba(74, 222, 128, 0.38)` | `>=55 FPS` (`60`/`120`/`144`/`240`), `<60 ms` ping, kopyalandı, bağlantı aktif |
| **Uyarı / Altın Gol / MVP / Orta Performans** | `#fbbf24` | `rgba(251, 191, 36, 0.14)` | `rgba(251, 191, 36, 0.45)` | `40–54 FPS`, `60–120 ms` ping, Altın Gol rozeti, Host tacı, **★ MVP** rozeti |
| **Hata / Tehlike / Düşük Performans** | `#f87171` | `rgba(248, 113, 113, 0.15)` | `rgba(248, 113, 113, 0.45)` | `<40 FPS`, `>120 ms` ping, yanlış şifre, kick, kopma |
| **Bilgi** | `#38bdf8` | `rgba(56, 189, 248, 0.14)` | `rgba(56, 189, 248, 0.38)` | Sistem duyuruları, host devri, otomatik oda kurulum bildirimi |

### 2.7 3 Saha Teması Renk Sistemi (`FIELD_THEMES` — `v0.3`)

Tüm sahalar aynı fizik kurallarıyla çalışır (yalnızca görsel tema); beyaz top (`#f8fafc`) üç sahada da `>= 13.15:1` kontrast verir.

| Token / Özellik | `classic` — **Klasik Çim** *(Varsayılan)* | `futsal` — **Salon Futsal** | `ice` — **Buz Arenası** |
| :--- | :--- | :--- | :--- |
| **Önizleme / Rozet Noktası** | `#00B444` | `#b46936` | `#38bdf8` |
| **Dış Boşluk (`voidBg`)** | `#050c08` | `#0c0907` | `#050a12` |
| **Vinyet (`vignetteCenter` → `Edge`)** | `rgba(19, 51, 34, 0.26)` → `rgba(3, 9, 5, 0.64)` | `rgba(54, 35, 22, 0.28)` → `rgba(8, 5, 4, 0.66)` | `rgba(20, 48, 76, 0.28)` → `rgba(3, 7, 14, 0.66)` |
| **Dış Duvar (`wallBg` / `wallBorder`)** | `#0c1b13` / `#1e422e` | `#1c140e` / `#3f2c1f` | `#0c1726` / `#213c5c` |
| **Zemin Şerit A (`surfaceA`)** | `#102a1b` | `#2b1e14` | `#102338` |
| **Zemin Şerit B (`surfaceB`)** | `#143322` | `#322318` | `#152c45` |
| **Özel Doku Katmanı** | 10 dikey çim şeridi | 10 dikey parke bandı + ince ahşap derz (`rgba(15, 9, 5, 0.22)`) | 10 dikey koyu buz şeridi + diyagonal buz parlaması (`rgba(186, 230, 253, 0.05)`) + ceza alanı buz parlaklığı (`rgba(56, 189, 248, 0.09)`) |
| **Saha Çizgisi (`line` / `lineStrong`)** | `rgba(234, 250, 240, 0.36)` / `0.60` | `rgba(255, 243, 224, 0.38)` / `0.64` | `rgba(219, 242, 255, 0.38)` / `0.64` |
| **Köşe Projektör (`floodlightCenter`)** | `rgba(0, 180, 68, 0.09)` | `rgba(251, 191, 36, 0.08)` | `rgba(56, 189, 248, 0.10)` |
| **Kale Direği (`post` / `postStroke`)** | `#e6f2ea` / `#09120d` | `#f5ede0` / `#1a120c` | `#e6f2fa` / `#08111c` |
| **Top Kontrast Çerçevesi (`ballStroke`)** | `#102016` | `#1a120c` | `#0b1624` |
| **Top Kontrastı (`#f8fafc` / Şerit B)** | **`13.15:1`** | **`14.45:1`** | **`13.58:1`** |

---

## 3. Tipografi

### 3.1 Yazı Tipi Aileleri
- **Display & Başlıklar (`--font-display`)**: `'Space Grotesk', 'Inter', system-ui, -apple-system, sans-serif`
- **Arayüz Gövde (`--font-sans`)**: `'Inter', system-ui, -apple-system, sans-serif` (Türkçe karakter tam desteği)
- **Monospace (`--font-mono`)**: `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace` (`v0.3` rozeti, oda kodları, kronometre, `FPS` ve `ms`, `<kbd>`)

### 3.2 Tipografi Ölçeği

| Stil | Font Ailesi | Boyut | Ağırlık | Satır Yüksekliği | Harf Aralığı | Kullanım |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Display Hero** | Display | `48px` (`3rem`) | `700` | `1.05` | `-0.03em` | Gol kutlama (`GOL!`), Maç sonu skoru |
| **Score HUD** | Display | `28px` (`1.75rem`) | `700` | `1.0` | `-0.02em` | Üst orta canlı skor (`tabular-nums`) |
| **Heading 1** | Display | `24–28px` | `700` | `1.2` | `-0.03em` | `breakball` ana wordmark, maç sonu kazanan başlığı |
| **Heading 2** | Display | `20px` (`1.25rem`) | `600` | `1.3` | `-0.015em` | Modal başlığı, lobi oda adı |
| **Heading 3** | Sans | `16px` (`1rem`) | `600` | `1.35` | `-0.01em` | Panel başlığı (Açık Odalar, düzenlenebilir takım adları) |
| **Body** | Sans | `14px` (`0.875rem`) | `400` / `500` | `1.5` | `0` | Form etiketleri, oda satırları, sohbet, maç sonu satırları |
| **Body Small** | Sans | `13px` (`0.8125rem`) | `400` / `500` | `1.45` | `0` | Yardımcı açıklama, hata mesajı, kontrol ipuçları |
| **Caption / Badge** | Sans | `12px` (`0.75rem`) | `600` | `1.2` | `0.02em` | Rozetler (`2v2`, `Çim`, `Futsal`, `Buz`, `★ MVP`), `Renk` kapsülü |
| **Version Badge** | Mono | `11px` (`0.6875rem`) | `600` | `1.0` | `0.02em` | Logo yanı sürüm etiketi (`v0.3`) |
| **Code / Room ID** | Mono | `15px` (`0.9375rem`) | `600` | `1.2` | `0.12em` | 6 karakterli oda kodu (`#A7K9P2`) |
| **Timer / FPS / Ping** | Mono | `13px–14px` | `600` | `1.0` | `0.02em` | Kronometre (`02:45`), `144 FPS`, `24 ms` (`tabular-nums`) |

---

## 4. Boşluk, Izgara, Köşe Yarıçapı ve Derinlik

### 4.1 Boşluk Ölçeği (4px Tabanlı)
- `--space-1`: `4px` · `--space-2`: `8px` · `--space-3`: `12px` · `--space-4`: `16px` · `--space-5`: `20px` · `--space-6`: `24px` · `--space-8`: `32px` · `--space-10`: `40px`.

### 4.2 Köşe Yarıçapı (Border Radius)
- `--radius-xs`: `4px` (`<kbd>`, mikro barlar)
- `--radius-sm`: `8px` (inputlar, küçük butonlar, inline takım adı inputu, mini aksiyon butonları)
- `--radius-md`: `12px` (birincil butonlar, saha tipi önizleme kartları, oda satırları, renk popover, Hızlı Maç bloğu)
- `--radius-lg`: `16px` (ana paneller, modallar, takım sütunları)
- `--radius-xl`: `20px` (maç sonu kartı, skor tabelası kapsülü)
- `--radius-full`: `9999px` (`v0.3` rozeti, `Renk` kapsül butonu, saha rozeti, renk swatch daireleri)

### 4.3 Gölge ve Katman (Elevation & Z-Index)
- `--shadow-card`: `0 8px 24px rgba(0, 0, 0, 0.34)`
- `--shadow-popover`: `0 14px 36px rgba(0, 0, 0, 0.54)`
- `--shadow-modal`: `0 24px 64px rgba(0, 0, 0, 0.64)`
- `--shadow-hud`: `0 8px 28px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(230, 248, 237, 0.06)`
- `--shadow-accent`: `0 0 20px rgba(0, 180, 68, 0.28)`
- `--blur-glass`: `blur(12px)`

**Z-Index Katmanları**:
- `--z-canvas: 0` · `--z-hud: 20` · `--z-overlay: 30` · `--z-popover: 40` · `--z-modal: 50` · `--z-toast: 70`.

### 4.4 Hareket (Motion) Tokenları
- `--duration-fast`: `120ms` · `--duration-normal`: `200ms` · `--duration-celebrate`: `360ms`
- `--ease-standard`: `cubic-bezier(0.2, 0, 0, 1)` · `--ease-pop`: `cubic-bezier(0.16, 1, 0.3, 1)`
- **`prefers-reduced-motion: reduce`**: Gol parlaması, esnek file salınımı, Space vuruş halkası nabzı ve uzun animasyonlar kapatılır; yalnızca anlık opaklık geçişi (`<= 80ms`) korunur.

### 4.5 Ekran Kırılımları (Breakpoints)
- **Geniş Masaüstü (`>= 1280px`)**: Ana ekranda 2 sütun (Sol `390px` Kimlik + Hızlı Maç + Aksiyonlar, Sağ esnek Açık Odalar). Lobide 3 sütunlu takım alanı + sağ `320px` sohbet.
- **Standart Masaüstü (`1024px – 1279px`)**: Sol `350px` + Sağ esnek. Lobide sohbet `280px` yan panel veya alt panel.
- **Tablet / Dar Pencere (`768px – 1023px`)**: Ana ekran tek sütun yığılır; lobi takım sütunları `Takım A | Takım B` üstte, `İzleyici + Sohbet` altta.
- **Mobil (`< 768px`)**: Arayüz okunabilir kalır; `CreateLobbyModal` saha tipi kartları 3 sütundan esnek satıra geçebilir; maç ekranında masaüstü önerisi tek satır rozet olarak görünür.

---

## 5. Çekirdek Bileşen Spesifikasyonu (`v0.3`)

### 5.1 Yalın Marka Wordmark + Sürüm Rozeti (`BrandMark` — `v0.3` Temizlendi)
- **Kaldırılanlar**: `BrandBallIcon` ve kapsayıcı `.brand-mark` / `.brand-mark-compact` kutusu tamamen kaldırılır.
- **Yeni Yapı** (`display: inline-flex; align-items: center; gap: 8px` / compact `gap: 7px`):
  1. **`breakball` Wordmark** (`.brand-wordmark`): `--font-display`, `700`, `letter-spacing: -0.03em`, `--text-primary` (`24px` Ana Sayfa, `18px` Lobi üst bar), kelimenin hemen sonunda opsiyonel `6px` (`compact: 5px`) dairesel `#00B444` vurgu noktası (`.brand-dot`).
  2. **Versiyon Rozeti (`v0.3`)** (`.brand-version-badge`): `height: 20px`, `padding: 0 7px`, `radius-full`, `background: var(--accent-tint)`, `color: var(--accent-text)` (`#34e073`), `border: 1px solid var(--border-accent)`, `--font-mono`, `11px`, `600`, `user-select: none`. Değer tek sabit `APP_VERSION` (`'v0.3'`) üzerinden okunur.
- **Genişletilebilirlik**: İleride özel marka logosu/ikonu eklendiğinde `.brand-wordmark` önüne tek slot olarak eklenebilecek temiz DOM düzeni korunur.

### 5.2 Butonlar

| Varyant | Arka Plan | Metin | Kenarlık | Kullanım |
| :--- | :--- | :--- | :--- | :--- |
| **Primary** | `--accent-primary` (`#00B444`) | `--text-on-accent` (`#021007`) | Yok | **Hızlı Maç**, **Maçı Başlat**, **Hızlı Rövanş**, **Lobi Oluştur** (modal submit), **Odaya Gir** |
| **Primary Voted (Rövanş Onaylı)** | `--accent-tint` (`rgba(0, 180, 68, 0.16)`) | `--accent-text` (`#34e073`) | `1px solid --border-accent` | Hızlı Rövanş oy verildi durumu (`✓ Rövanş İstendi (1/2)`) |
| **Secondary** | `--bg-interactive` (`#1c2f24`) | `--text-primary` | `1px solid --border-default` | Ana sayfa **Lobi Oluştur** (modal aç), **Kodla Katıl**, **Davet Linki Kopyala**, **Lobiye Dön**, **İptal** |
| **Ghost** | `transparent` | `--text-secondary` | Yok | Odadan Çık, modal kapat, yardımcı aksiyonlar |
| **Danger** | `--status-danger-tint` | `--status-danger` (`#f87171`) | `1px solid --status-danger-border` | Oyuncuyu At (Kick), Odadan Ayrıl (onay) |
| **Dynamic Team** | Seçili takım `tint` | Seçili takım `bright` | `1px solid` seçili takım `border` | Lobi sütun alt butonları (`Takım Değiştir` / `Katıl · {takımAdı}`) |
| **Mini Action (`.mini-action-btn`)** | `--bg-elevated` | `--text-secondary` (hover: `--text-primary`) | `1px solid --border-default` | Host satır içi aksiyonları (**`Takım Değiştir`**, **`→ A`**, **`→ B`**, **`İzle`**, **`✕`**); `height: 24px`, `padding: 0 8px`, `white-space: nowrap`, `font-size: 11px` |
| **Icon Button** | `--bg-glass` veya `--bg-interactive` | `--text-primary` | `1px solid --border-subtle` | Ses, Tam Ekran, Kopyala, Menü, Düzenle (`32–40px`) |

**Durumlar**:
- **Hover**: Primary `#12c956` + `--shadow-accent`; Secondary `#243b2e` + `--border-strong`.
- **Active**: Primary `#009839` + `transform: translateY(1px)`.
- **Focus-Visible**: `outline: 2px solid var(--accent-primary); outline-offset: 2px;`.
- **Disabled**: `opacity: 0.42; cursor: not-allowed; pointer-events: none;`.
- **Loading**: Mevcut genişliği korur, sol tarafta `14px` dönen halka + `"Eşleşiyor..."` / `"Oluşturuluyor..."` / `"Katılınıyor..."`.

### 5.3 Segmented Control (Format, Süre, Gol, Lobi Saha Seçicisi)
- Kapsayıcı: `--bg-primary`, `1px solid --border-default`, `padding: 4px`, `radius-md`.
- Seçili öğe: Solid `--accent-primary` (`#00B444`) + `--text-on-accent` (`#021007`) metin (`7.05:1` AAA).
- Klavye: `role="radiogroup"` ve `role="radio"`.

### 5.4 Saha Tipi Görsel Seçici Kartları (`FieldTypeSelector` — `v0.3` YENİ)
- **Kullanım Yeri**: `CreateLobbyModal` içinde 3 sütunlu ızgara (`grid-template-columns: repeat(3, 1fr)`, `gap: 10px`, `role="radiogroup"`).
- **Her Kart (`role="radio"`)**:
  - `padding: 8px`, `radius-md`, `background: var(--bg-primary)`, `border: 1px solid var(--border-default)`, `text-align: left`.
  - **Üst Mini Saha Önizlemesi (`height: 48px`, `radius-sm`, `overflow: hidden`)**: Her sahanın gerçek renk şeritlerini, ince orta çizgisini ve orta dairesini gösteren temiz SVG/CSS mini saha grafiği (`classic`: zümrüt şeritler, `futsal`: koyu sıcak parke şeritleri, `ice`: koyu gece buz şeritleri + diyagonal parıltı).
  - **Alt Metin**: Başlık (`13px`, `600`, `--text-primary`: **Klasik Çim**, **Salon Futsal**, **Buz Arenası**) + kısa alt etiket (`11px`, `--text-muted`: `Gece Çimi`, `Kapalı Parke`, `Koyu Buz`).
  - **Seçili Durum (`aria-checked="true"`)**: `border: 1.5px solid var(--accent-primary)`, `background: var(--accent-tint)`, sağ üstte `16px` `#00B444` dairesel `✓` (`#021007`) rozeti.
  - **Hover**: `border-color: var(--border-strong)`, `background: var(--bg-surface)`.

### 5.5 Belirgin Takım Renk Seçici (`TeamColorPicker` — `v0.3` Yenilendi)
- **Yetkili Kullanıcı Tetikleyicisi (`.color-picker-btn` — Kapsül Buton)**:
  - Eski küçük nokta yerine açıkça fark edilen, etiketli kapsül buton:
  - `height: 28px`, `padding: 0 9px 0 6px`, `radius-full`, `gap: 6px`, `background: var(--bg-interactive)`, `border: 1px solid var(--border-default)`, `color: var(--text-primary)`, `font-size: 12px`, `font-weight: 600`.
  - İçerik sırası:
    1. `14×14px` canlı takım rengi dairesi (`background: team.primary`, `box-shadow: inset 0 0 0 1.5px ${team.bright}`).
    2. **`Renk`** metni (`line-height: 1`).
    3. `12px` aşağı ok (`ChevronDownIcon`, `--text-secondary`, popover açıkken `rotate(180deg)`).
  - **Durumlar**:
    - Hover: `background: var(--bg-interactive-active)`, `border-color: var(--border-strong)`.
    - Açık (`aria-expanded="true"`): `border-color: var(--accent-primary)`, `box-shadow: 0 0 0 2px rgba(0, 180, 68, 0.20)`.
    - Focus-visible: `outline: 2px solid var(--accent-primary); outline-offset: 2px;`.
- **Yetkisiz Kullanıcı Görünümü (`canEdit === false`)**:
  - Salt okunur `14×14px` renk göstergesi (`border-radius: 9999px`, `team.primary` + `inset 0 0 0 1.5px team.bright`, `title="${teamLabel} rengi: ${preset.name}"`), tıklama etkileşimi yok.
- **Popover Gövdesi (4×3 Izgara — 12 Renk)**:
  - `width: 196px`, `--bg-elevated`, `1px solid --border-default`, `radius-md`, `padding: 12px`, `--shadow-popover`, `z-index: var(--z-popover)`.
  - Başlık: `"Takım Rengi"` (`11px`, `--text-muted`, `uppercase`, `letter-spacing: 0.05em`).
  - **4×3 Renk Izgarası**: `grid-template-columns: repeat(4, 32px)`, `gap: 10px`, her öğe `32×32px` tam yuvarlak swatch:
    - **Seçili**: İçte **`#021007` (`--text-on-accent`)** `✓` ikonu + dışta `2px solid --text-primary` halkası.
    - **Boşta**: Hover'da `scale(1.1)` + alt etikette Türkçe renk adı (`Lila`, `Mercan`, `Mavi`, `Kırmızı`, `Altın`, `Turkuaz`, `Pembe`, `Orkide`, `Beyaz`, `Deniz Yeşili`, `İndigo`, `Kehribar`).
    - **Karşı Takımda Kilitli**: `opacity: 0.26`, ortada `13px` yasak/kilit simgesi (`BanIcon`), `disabled`, `cursor: not-allowed`, `title="{Ad} — Diğer takım tarafından seçili"`.

### 5.6 Input, Inline Takım Adı ve Form Kontrolleri
- **Standart Input**: Yükseklik `44px`, arka plan `--bg-primary` (`#09120d`), kenarlık `1px solid --border-default`, `radius-sm`, dolgu `0 12px`.
- **Focus**: `border-color: var(--accent-primary); box-shadow: 0 0 0 3px rgba(0, 180, 68, 0.20);`.
- **Error**: `border-color: var(--status-danger); box-shadow: 0 0 0 3px rgba(248, 113, 113, 0.16);`.
- **Inline Takım Adı Düzenleyici**: `2–18` karakter, kalem ikonu (`✎`), `Enter`/`✓` kaydet, `Escape`/`✕` iptal.

### 5.7 Rozetler (Badges, Performans Kapsülü ve Saha Etiketi)
- **Versiyon Rozeti (`v0.3`)**: `20px` yükseklik, `--accent-tint` / `--accent-text` / `--border-accent`, `--font-mono`.
- **Saha Tipi Rozeti (`FieldTypeBadge` — `v0.3` YENİ)**:
  - `height: 22px`, `padding: 0 8px`, `radius-full`, `background: var(--bg-elevated)`, `border: 1px solid var(--border-subtle)`, `gap: 5px`, `12px`, `600`, `--text-secondary`.
  - Solunda `7px` saha renk noktası (`classic: #00B444`, `futsal: #b46936`, `ice: #38bdf8`) + kısa etiket (**`Çim`** / **`Futsal`** / **`Buz`**, tam ad `title` içinde).
- **Birleşik Yüksek-Hz Performans Kapsülü (`144 FPS | 24 ms` — `v0.3` Güncellendi)**:
  - Maç HUD sağ üstte `--bg-glass`, `backdrop-filter: blur(12px)`, `1px solid --border-subtle`, `radius-full`, `height: 36px`, `padding: 0 12px`, `--font-mono`, `13px`, `600`, `tabular-nums`.
  - Sol (`.perf-metric-fps`): Durum noktası (`6px`) + `XXX FPS`, **`min-width: 72px`** (mobil `64px`) — 2 veya 3 basamaklı (`60 FPS`, `120 FPS`, `144 FPS`, `240 FPS`) değerler arası geçişte ayırıcıyı asla kaydırmaz. Renk: `>=55` `#4ade80`, `40–54` `#fbbf24`, `<40` `#f87171`.
  - Orta ayırıcı: `1px × 14px` `--border-default`.
  - Sağ (`.perf-metric-ping`): Durum noktası (`6px`) + `XX ms`, `min-width: 56px` (mobil `48px`). Renk: `<60` `#4ade80`, `60–120` `#fbbf24`, `>120` `#f87171`.
- **MVP Rozeti (`★ MVP`)**: `height: 20px`, `padding: 0 7px`, `radius-full`, `--status-warning-tint`, `1px solid --status-warning-border`, `--status-warning` (`#fbbf24`), `11px`, `700`.

### 5.8 Modal, Maç Sonu Tablosu, `<kbd>` ve Tostlar
- **Modal**: `sm = 400px` (Şifre girişi, hızlı nick), `md = 500px` (Lobi Oluştur — 3 saha kartı rahat sığar), `lg = 580px` (Maç sonu Gol/Asist/MVP & Hızlı Rövanş).
- **Maç Sonu İstatistik Tablosu**: MVP satırı `rgba(251, 191, 36, 0.09)` + sol `3px` `#fbbf24` şerit + `★ MVP` rozeti, seçili takım renk göstergesi ve `tabular-nums` Gol/Asist sütunları.
- **Klavye Tuşları (`<kbd>`)**: `--bg-elevated`, üst `1px solid rgba(230,248,237,0.16)`, alt `2px solid rgba(0,0,0,0.55)`, `radius-xs`.
- **Tostlar**: Bilgi/Başarı `3000 ms`, Uyarı/Hata `4500 ms`, max `3` görünür.

---

## 6. Odak, Klavye ve Hata Kuralları

1. **Tek Tip Focus Ring**: Tüm etkileşimli öğelerde `:focus-visible` için `2px solid #00B444` (`var(--accent-primary)`) + `2px` dış boşluk kullanılır; fare tıklamasında gizlenir.
2. **Sohbet / Inline Input İzolasyonu**: Maç ekranında herhangi bir `<input>` / `<textarea>` odaklandığında oyun kısayolları (`WASD`, `Ok Tuşları`, `Space`, `Shift`, `B`, `M`, `F`) askıya alınır.
3. **Inline Doğrulama**: Kullanıcı adı (`2–16`), oda adı (`2–32`) ve takım adı (`2–18`) hataları kırmızı çerçeve ve tek cümlelik Türkçe açıklama ile gösterilir.
4. **Sır Güvenliği**: Oda şifreleri yalnızca `type="password"` inputunda tutulur, `localStorage`'a yazılmaz ve URL'e eklenmez.
