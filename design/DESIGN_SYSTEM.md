# breakball — Tasarım Sistemi (Design System) `v0.2`

> **Sürüm**: **`v0.2`** (tek sabit `APP_VERSION` üzerinden yönetilir; logo yanında versiyon rozeti olarak gösterilir).
> **Marka / Wordmark**: **`breakball`** (tümü küçük harf, `Space Grotesk 700`, `letter-spacing: -0.03em`; solunda `#59B300` ana aksiyon yeşili top/nokta ikonu, hemen sağında kompakt `v0.2` versiyon rozeti; sekme başlığı `<title>breakball</title>`).
> **Estetik Yönelim**: `ballball.club` tarzında **Modern Yeşil Gece Stadyumu** — `#59B300` merkezli koyu yeşil-kömür yüzeyler, projektör ışığı derinliği, yüksek kontrastlı çim sahası ve çim yeşiliyle karışmayan 8 seçilebilir takım rengi.
> **Hedef Platform**: Masaüstü odaklı Web (1024px+ optimal, 768px+ uyumlu), HTML5 Canvas 2D + React HUD.
> **Referans Belge**: `docs/PROJECT_SPEC.md`

---

## 1. Tasarım İlkeleri

1. **Saha Önceliği (Zero-Noise Arena)**: Maç sırasında arayüz kenarlara çekilir; göz yalnızca topu, oyuncuları, dash noktalarını ve karakter sınırına oturan rafine vuruş halkasını takip eder.
2. **Anlık Okunabilirlik**: Skor, kronometre, `FPS`, `ms` ping, rövanş sayacı ve istatistik tablosu `tabular-nums` (sabit genişlikli rakam) ile titremeden okunur.
3. **Çimden Keskin Ayrışan Takım Kimliği**: Ana marka/aksiyon rengi `#59B300` ve stadyum çimi yeşil spektrumdadır; 8 seçilebilir takım renginin hiçbiri yeşil tonu içermez. Böylece her kombinasyonda oyuncular, kaleler ve skor tabelası çimden anında ayrışır.
4. **60+ FPS Dostu Görsel Geri Bildirim**: Ağır `shadowBlur` filtreleri yerine hafif yarı saydam katmanlar, önbellekli zemin ve sınırlı düğümlü esnek kale fileleri kullanılır; etkileşimler `80–180 ms` içinde yanıt verir.
5. **Erişilebilirlik (WCAG 2.1 AA/AAA)**: Metin ve etkileşimli bileşenler minimum `4.5:1` (büyük metin/UI grafikler `3:1`) kontrastı sağlar; `#59B300` üzerinde her zaman koyu `#081105` metin (`7.20:1`, AAA) kullanılır, beyaz metin (`2.67:1`, başarısız) asla kullanılmaz.

---

## 2. Renk Sistemi ve Tokenlar (`v0.2`)

### 2.1 Zemin ve Yüzey Katmanları (Yeşil Gece Stadyumu)

`#59B300` (hue ~90°) ile doğal armoni kuran koyu orman/kömür stadyum yüzeyleri:

| Token | Hex / RGBA | Kullanım |
| :--- | :--- | :--- |
| `--bg-canvas-void` | `#070d07` | Maç ekranı dış stadyum boşluğu (letterbox) |
| `--bg-primary` | `#0c130b` | Ana uygulama arka planı |
| `--bg-surface` | `#121b10` | Ana kartlar, oda listesi, lobi panelleri |
| `--bg-elevated` | `#182416` | Modallar, renk seçici popover, aktif kart yüzeyi |
| `--bg-interactive` | `#20301d` | Hover edilmiş liste satırları, ikincil buton |
| `--bg-interactive-active` | `#283b24` | Basılı (active) yüzey durumu |
| `--bg-glass` | `rgba(18, 27, 16, 0.80)` | Maç içi skor tabelası, FPS/Ping rozeti, sohbet |
| `--bg-backdrop` | `rgba(6, 11, 5, 0.78)` | Modal ve maç sonu overlay karartması |

### 2.2 Kenarlıklar (Borders)

| Token | Value | Kullanım |
| :--- | :--- | :--- |
| `--border-subtle` | `rgba(232, 247, 228, 0.08)` | Kart dış sınırları, liste ayırıcıları, HUD iç bölücü |
| `--border-default` | `rgba(232, 247, 228, 0.14)` | Input varsayılan kenarlığı, ikincil buton |
| `--border-strong` | `rgba(232, 247, 228, 0.26)` | Input hover, seçili pasif öğe |
| `--border-accent` | `rgba(89, 179, 0, 0.62)` | Odaklanmış/seçili ana aksiyon çerçevesi, versiyon rozeti kenarlığı |

### 2.3 Ana Marka ve Aksiyon (`#59B300` — Stadyum Yeşili)

| Token | Hex / RGBA | WCAG 2.1 Doğrulaması | Kullanım |
| :--- | :--- | :--- | :--- |
| `--accent-primary` | `#59B300` | `#081105` metin ile **`7.20:1` (AAA)**; `#121b10` üzerinde **`6.62:1` (AA+)** | Birincil CTA (Lobi Oluştur, Maçı Başlat, Hızlı Rövanş), marka ikonu, odak halkası |
| `--accent-hover` | `#69cc07` | `#081105` metin ile **`9.37:1` (AAA)** | Birincil CTA hover durumu |
| `--accent-active` | `#4b9600` | `#081105` metin ile **`5.18:1` (AA)** | Birincil CTA basılı (active) durumu |
| `--accent-text` | `#7ce01b` | `#121b10` üzerinde **`10.53:1` (AAA)**; `#182416` üzerinde **`9.62:1` (AAA)** | Koyu/tint yüzeyler üzerinde küçük aksiyon metni, `v0.2` rozeti, seçili pasif etiket |
| `--accent-tint` | `rgba(89, 179, 0, 0.16)` | — | `v0.2` rozeti dolgusu, seçili segment/rövanş oy verildi arka planı |
| `--accent-glow` | `rgba(89, 179, 0, 0.32)` | — | Birincil CTA dış ışıltısı, odak gölgesi |
| `--text-on-accent` | `#081105` | `#59B300` üzerinde **`7.20:1` (AAA)** | `#59B300` / `#69cc07` / `#4b9600` üzerindeki tüm metin ve ikonlar |

> **Kontrast Kuralı**: `#59B300` üzerinde saf beyaz (`#FFFFFF`) yalnızca `2.67:1` kontrast üretir ve WCAG 2.1 AA'dan kalır. Bu nedenle dolu `#59B300` buton ve seçili segmentlerde her zaman `--text-on-accent` (`#081105`) kullanılmalıdır.

### 2.4 Seçilebilir 8 Takım Rengi Paleti (`TEAM_COLOR_PRESETS`)

Koyu yeşil stadyum çiminde (`#152814` / `#1a3118`) **minimum `4.5:1` kontrast** sağlayan, çim yeşili (`#59B300`) ve beyaz topla (`#f8fafc`) karışmayan 8 hazır takım rengi.

- **Varsayılan Takım A**: `violet` (**Lila**)
- **Varsayılan Takım B**: `orange` (**Mercan**)
- **Çakışma Kuralı**: İki takım aynı renk ID'sini aynı anda seçemez.

| ID | Türkçe Ad | `primary` | `bright` | `deep` | `goalBg` | `goalNet` | `tint` | `border` | Çim Kontrastı (`#152814` / `#1a3118`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`violet`** *(Varsayılan A)* | **Lila** | `#a78bfa` | `#c4b5fd` | `#6d28d9` | `rgba(167, 139, 250, 0.13)` | `rgba(196, 181, 253, 0.30)` | `rgba(167, 139, 250, 0.14)` | `rgba(167, 139, 250, 0.44)` | `5.74:1` / `5.16:1` |
| **`orange`** *(Varsayılan B)* | **Mercan** | `#fb923c` | `#fdba74` | `#c2410c` | `rgba(251, 146, 60, 0.13)` | `rgba(253, 186, 116, 0.30)` | `rgba(251, 146, 60, 0.14)` | `rgba(251, 146, 60, 0.44)` | `6.90:1` / `6.20:1` |
| **`blue`** | **Mavi** | `#60a5fa` | `#93c5fd` | `#1d4ed8` | `rgba(96, 165, 250, 0.13)` | `rgba(147, 197, 253, 0.30)` | `rgba(96, 165, 250, 0.14)` | `rgba(96, 165, 250, 0.44)` | `6.14:1` / `5.52:1` |
| **`crimson`** | **Kırmızı** | `#fb6472` | `#fda4af` | `#be123c` | `rgba(251, 100, 114, 0.13)` | `rgba(253, 164, 175, 0.30)` | `rgba(251, 100, 114, 0.14)` | `rgba(251, 100, 114, 0.44)` | `5.33:1` / `4.79:1` |
| **`gold`** | **Altın** | `#facc15` | `#fde047` | `#a16207` | `rgba(250, 204, 21, 0.13)` | `rgba(253, 224, 71, 0.30)` | `rgba(250, 204, 21, 0.14)` | `rgba(250, 204, 21, 0.44)` | `10.19:1` / `9.16:1` |
| **`cyan`** | **Turkuaz** | `#22d3ee` | `#67e8f9` | `#0e7490` | `rgba(34, 211, 238, 0.13)` | `rgba(103, 232, 249, 0.30)` | `rgba(34, 211, 238, 0.14)` | `rgba(34, 211, 238, 0.44)` | `8.64:1` / `7.77:1` |
| **`pink`** | **Pembe** | `#f472b6` | `#f9a8d4` | `#be185d` | `rgba(244, 114, 182, 0.13)` | `rgba(249, 168, 212, 0.30)` | `rgba(244, 114, 182, 0.14)` | `rgba(244, 114, 182, 0.44)` | `5.89:1` / `5.30:1` |
| **`magenta`** | **Orkide** | `#e879f9` | `#f5d0fe` | `#a21caf` | `rgba(232, 121, 249, 0.13)` | `rgba(245, 208, 254, 0.30)` | `rgba(232, 121, 249, 0.14)` | `rgba(232, 121, 249, 0.44)` | `6.34:1` / `5.70:1` |

**Sabit Rol (İzleyici)**:

| Rol | Primary | Bright | Deep | Surface Tint | Border |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **İzleyici (Spectator)** | `#94a3b8` | `#cbd5e1` | `#475569` | `rgba(148, 163, 184, 0.12)` | `rgba(148, 163, 184, 0.30)` |

### 2.5 Metin Hiyerarşisi

| Token | Hex | Kontrast (`#121b10` üzerinde) | Kullanım |
| :--- | :--- | :--- | :--- |
| `--text-primary` | `#f2f7f0` | `16.25:1` (AAA) | Başlıklar, oyuncu adları, takım adları, skor |
| `--text-secondary` | `#a5b6a1` | `8.24:1` (AAA) | Yardımcı metin, oda meta verisi, tablo başlıkları |
| `--text-muted` | `#7d9179` | `5.21:1` (AA) *(elevated `#182416`: `4.76:1` AA)* | Placeholder, zaman damgası, pasif bilgi |
| `--text-disabled` | `#4e5e4b` | — | Devre dışı kontrol metni |
| `--text-on-accent` | `#081105` | `7.20:1` (`#59B300` üzerinde AAA) | Ana aksiyon buton metni |

### 2.6 Anlamsal Durum Renkleri (Semantic)

| Durum | Primary | Surface Tint | Border | Kullanım |
| :--- | :--- | :--- | :--- | :--- |
| **Başarı / İyi Ping / İyi FPS** | `#4ade80` | `rgba(74, 222, 128, 0.14)` | `rgba(74, 222, 128, 0.38)` | `>=55 FPS`, `<60 ms` ping, kopyalandı, bağlantı aktif |
| **Uyarı / Altın Gol / MVP / Orta Performans** | `#fbbf24` | `rgba(251, 191, 36, 0.14)` | `rgba(251, 191, 36, 0.45)` | `40–54 FPS`, `60–120 ms` ping, Altın Gol rozeti, Host tacı, **★ MVP** rozeti |
| **Hata / Tehlike / Düşük Performans** | `#f87171` | `rgba(248, 113, 113, 0.15)` | `rgba(248, 113, 113, 0.45)` | `<40 FPS`, `>120 ms` ping, yanlış şifre, kick, kopma |
| **Bilgi** | `#38bdf8` | `rgba(56, 189, 248, 0.14)` | `rgba(56, 189, 248, 0.38)` | Sistem duyuruları, host devri bildirimi |

### 2.7 Saha / Arena Renkleri (`#59B300` Uyumlu Gece Çimi)

| Token | Value | Kullanım |
| :--- | :--- | :--- |
| `--pitch-turf-a` | `#152814` | Ana koyu stadyum çim şeridi |
| `--pitch-turf-b` | `#1a3118` | Alternatif stadyum çim şeridi |
| `--pitch-wall` | `#101d0f` | Saha dışı güvenlik duvarı zemini |
| `--pitch-border-wall` | `#264223` | Saha dışı güvenlik duvarı dış çizgisi |
| `--pitch-line` | `rgba(238, 249, 235, 0.34)` | Orta çizgi, daire, dış sınır çizgileri |
| `--pitch-line-strong` | `rgba(238, 249, 235, 0.56)` | Kale çizgisi ve orta santra noktası |
| `--pitch-floodlight` | `rgba(89, 179, 0, 0.08)` | 4 köşe stadyum projektör ışık hüzmesi |
| `--pitch-post` | `#e4eee2` | Kale direkleri (metalik açık gri-beyaz) |
| `--ball-fill` | `#f8fafc` | Top ana dolgusu |
| `--ball-stroke` | `#182416` | Top kontrast dış çerçevesi |

---

## 3. Tipografi

### 3.1 Yazı Tipi Aileleri
- **Display & Başlıklar (`--font-display`)**: `'Space Grotesk', 'Inter', system-ui, -apple-system, sans-serif`
  Spor skor tabelası hissi, keskin geometrik rakamlar.
- **Arayüz Gövde (`--font-sans`)**: `'Inter', system-ui, -apple-system, sans-serif`
  Yüksek okunabilirlik, Türkçe karakter (`ç, ğ, ı, İ, ö, ş, ü`) tam desteği.
- **Monospace (`--font-mono`)**: `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace`
  Versiyon rozeti (`v0.2`), 6 karakterli oda kodları (`A7K9P2`), kronometre, `FPS` ve `ms` göstergeleri, tuş başlıkları (`<kbd>`).

### 3.2 Tipografi Ölçeği

| Stil | Font Ailesi | Boyut | Ağırlık | Satır Yüksekliği | Harf Aralığı | Kullanım |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Display Hero** | Display | `48px` (`3rem`) | `700` | `1.05` | `-0.03em` | Gol kutlama (`GOL!`), Maç sonu skoru |
| **Score HUD** | Display | `28px` (`1.75rem`) | `700` | `1.0` | `-0.02em` | Üst orta canlı skor (`tabular-nums`) |
| **Heading 1** | Display | `28px` (`1.75rem`) | `700` | `1.2` | `-0.02em` | Ana marka başlığı, maç sonu kazanan başlığı |
| **Heading 2** | Display | `20px` (`1.25rem`) | `600` | `1.3` | `-0.015em` | Modal başlığı, lobi oda adı |
| **Heading 3** | Sans | `16px` (`1rem`) | `600` | `1.35` | `-0.01em` | Panel başlığı (Açık Odalar, düzenlenebilir takım adları) |
| **Body** | Sans | `14px` (`0.875rem`) | `400` / `500` | `1.5` | `0` | Form etiketleri, oda satırları, sohbet, maç sonu tablo satırları |
| **Body Small** | Sans | `13px` (`0.8125rem`) | `400` / `500` | `1.45` | `0` | Yardımcı açıklama, hata mesajı, kontrol ipuçları |
| **Caption / Badge** | Sans | `12px` (`0.75rem`) | `600` | `1.2` | `0.02em` | Rozetler (`2v2`, `Bekliyor`, `★ MVP`), tablo başlıkları |
| **Version Badge** | Mono | `11px` (`0.6875rem`) | `600` | `1.0` | `0.02em` | Logo yanı sürüm etiketi (`v0.2`) |
| **Code / Room ID** | Mono | `15px` (`0.9375rem`) | `600` | `1.2` | `0.12em` | 6 karakterli oda kodu (`#A7K9P2`) |
| **Timer / FPS / Ping** | Mono | `13px–14px` | `600` | `1.0` | `0.02em` | Kronometre (`02:45`), `60 FPS`, `24 ms` (`tabular-nums`) |

---

## 4. Boşluk, Izgara, Köşe Yarıçapı ve Derinlik

### 4.1 Boşluk Ölçeği (4px Tabanlı)
- `--space-1`: `4px` (ikon-metin dar aralık, mikro rozet içi)
- `--space-2`: `8px` (buton içi ikon aralığı, swatch ızgara aralığı)
- `--space-3`: `12px` (liste satırı dikey dolgu, form alanı içi)
- `--space-4`: `16px` (standart kart içi dolgu, alanlar arası boşluk)
- `--space-5`: `20px` (modal gövde dolgusu)
- `--space-6`: `24px` (ana panel dolgusu, sütun arası boşluk)
- `--space-8`: `32px` (bölüm arası boşluk)
- `--space-10`: `40px` (ana sayfa üst/alt rahat boşluk)

### 4.2 Köşe Yarıçapı (Border Radius)
- `--radius-xs`: `4px` (`<kbd>` tuş başlıkları, mikro barlar)
- `--radius-sm`: `8px` (inputlar, küçük butonlar, inline takım adı inputu, sohbet satırları)
- `--radius-md`: `12px` (birincil butonlar, oda satırları, renk seçici popover, istatistik tablosu)
- `--radius-lg`: `16px` (ana paneller, modallar, takım sütunları)
- `--radius-xl`: `20px` (maç sonu kartı, skor tabelası kapsülü)
- `--radius-full`: `9999px` (versiyon rozeti, pill butonlar, renk swatch daireleri, oyuncu noktaları)

### 4.3 Gölge ve Katman (Elevation & Z-Index)
- `--shadow-card`: `0 8px 24px rgba(0, 0, 0, 0.34)`
- `--shadow-popover`: `0 14px 36px rgba(0, 0, 0, 0.54)`
- `--shadow-modal`: `0 24px 64px rgba(0, 0, 0, 0.64)`
- `--shadow-hud`: `0 8px 28px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(232, 247, 228, 0.06)`
- `--shadow-accent`: `0 0 20px rgba(89, 179, 0, 0.28)`
- `--blur-glass`: `blur(12px)`

**Z-Index Katmanları**:
- `--z-canvas`: `0` (2D oyun sahası)
- `--z-hud`: `20` (skor tabelası, FPS/ping/ses/tam ekran, maç içi sohbet)
- `--z-overlay`: `30` (gol kutlaması, geri sayım, bağlantı bandı)
- `--z-popover`: `40` (lobi takım renk seçici popover, kick onay popover'ı)
- `--z-modal`: `50` (lobi oluştur, şifre giriş, maç sonu, ESC menüsü)
- `--z-toast`: `70` (bildirim tostları)

### 4.4 Hareket (Motion) Tokenları
- `--duration-fast`: `120ms` (buton hover, odak, mikro tıklama, renk swatch seçimi)
- `--duration-normal`: `200ms` (modal/popover açılış, tab geçişi, toast)
- `--duration-celebrate`: `360ms` (gol bannerı girişi, geri sayım darbesi)
- `--ease-standard`: `cubic-bezier(0.2, 0, 0, 1)`
- `--ease-pop`: `cubic-bezier(0.16, 1, 0.3, 1)`
- **Azaltılmış Hareket (`prefers-reduced-motion: reduce`)**: Gol parlaması, esnek file salınımı, nabız/scale darbesi ve geçiş süreleri kapatılır; yalnızca anlık opaklık geçişi (`<= 80ms`) korunur.

### 4.5 Ekran Kırılımları (Breakpoints)
- **Geniş Masaüstü (`>= 1280px`)**: Ana ekranda 2 sütun (Sol `380px` kimlik/aksiyon + Sağ esnek Açık Odalar). Lobide 3 sütunlu takım alanı + sağ `320px` sohbet.
- **Standart Masaüstü (`1024px – 1279px`)**: Sol `340px` + Sağ esnek. Lobide sohbet `280px` yan panel veya alt panel.
- **Tablet / Dar Pencere (`768px – 1023px`)**: Ana ekran tek sütun yığılır; lobi takım sütunları `Takım A | Takım B` üstte, `İzleyici + Sohbet` altta.
- **Mobil (`< 768px`)**: Arayüz okunabilir kalır; maç ekranında `"En iyi deneyim için klavye ve fare ile masaüstü tarayıcı önerilir"` tek satırlık bilgilendirme rozeti gösterilir.

---

## 5. Çekirdek Bileşen Spesifikasyonu

### 5.1 Marka Wordmark + Versiyon Rozeti (`BrandMark`)
- Yatay flex (`align-items: center`, `gap: 8px`):
  1. `10×10px` dairesel `#59B300` top/vurgu ikonu (hafif `box-shadow: 0 0 10px var(--accent-glow)`).
  2. **`breakball`** metni (`--font-display`, `700`, `letter-spacing: -0.03em`, `--text-primary`; Ana sayfada `24px`, Lobi üst çubuğunda kompakt `18px`).
  3. **Versiyon Rozeti (`v0.2`)**: `height: 20px`, `padding: 0 7px`, `radius-full`, `background: var(--accent-tint)`, `color: var(--accent-text)` (`#7ce01b`), `border: 1px solid var(--border-accent)`, `--font-mono`, `11px`, `600`, `user-select: none`. Değer tek sabit `APP_VERSION` üzerinden okunur.

### 5.2 Butonlar

| Varyant | Arka Plan | Metin | Kenarlık | Kullanım |
| :--- | :--- | :--- | :--- | :--- |
| **Primary** | `--accent-primary` (`#59B300`) | `--text-on-accent` (`#081105`) | Yok | Lobi Oluştur, Maçı Başlat, Hızlı Rövanş, Odaya Gir |
| **Primary Voted (Rövanş Onaylı)** | `--accent-tint` (`rgba(89, 179, 0, 0.16)`) | `--accent-text` (`#7ce01b`) | `1px solid --border-accent` | Hızlı Rövanş oy verildi durumu (`✓ Rövanş İstendi (1/2)`) |
| **Secondary** | `--bg-interactive` (`#20301d`) | `--text-primary` | `1px solid --border-default` | Kodla Katıl, Davet Linki Kopyala, Lobiye Dön, İptal |
| **Ghost** | `transparent` | `--text-secondary` | Yok | Odadan Çık, modal kapat, yardımcı aksiyonlar |
| **Danger** | `--status-danger-tint` | `--status-danger` (`#f87171`) | `1px solid --status-danger-border` | Oyuncuyu At (Kick), Odadan Ayrıl (onay) |
| **Dynamic Team** | Seçili takım `tint` | Seçili takım `bright` | `1px solid` seçili takım `border` | Takıma Katıl butonları (seçilen renge göre canlı güncellenir) |
| **Icon Button** | `--bg-glass` veya `--bg-interactive` | `--text-primary` | `1px solid --border-subtle` | Ses, Tam Ekran, Kopyala, Menü, Düzenle (`32–40px`) |

**Boyutlar**:
- `md` (varsayılan): yükseklik `42px`, yatay dolgu `16px`, `font-size: 14px`, `font-weight: 600`, `radius-md`.
- `sm`: yükseklik `34px`, yatay dolgu `12px`, `font-size: 13px`, `radius-sm`.
- `lg`: yükseklik `48px`, yatay dolgu `22px`, `font-size: 15px`, `font-weight: 700`, `radius-md`.

**Durumlar**:
- **Hover**: Primary `#69cc07` + `--shadow-accent`; Secondary `#283b24` + `--border-strong`.
- **Active**: Primary `#4b9600` + `transform: translateY(1px)`.
- **Focus-Visible**: `outline: 2px solid var(--accent-primary); outline-offset: 2px;`.
- **Disabled**: `opacity: 0.42; cursor: not-allowed; pointer-events: none;`.
- **Loading**: Mevcut genişliği korur, sol tarafta `14px` dönen halka + `"Oluşturuluyor..."` / `"Katılınıyor..."` metni gösterir.

### 5.3 Segmented Control (Format, Süre, Gol Limiti Seçicileri)
- Kapsayıcı: `--bg-primary`, `1px solid --border-default`, `padding: 4px`, `radius-md`, eşit genişlikli seçenekler.
- Seçili öğe: Solid `--accent-primary` (`#59B300`) + `--text-on-accent` (`#081105`) metin (`7.20:1` AAA).
- Klavye: `role="radiogroup"` ve `role="radio"`, Ok tuşları veya Tab ile erişilebilir.

### 5.4 Input, Inline Takım Adı ve Form Kontrolleri
- **Standart Input**: Yükseklik `44px`, arka plan `--bg-primary` (`#0c130b`), kenarlık `1px solid --border-default`, `radius-sm`, dolgu `0 12px`.
- **Inline Takım Adı Düzenleyici (Lobi)**:
  - Okuma modu: Takım adı (`Heading 3`, `truncate`) + sağda `26×26px` zarif kalem (`✎`) ikon butonu (`opacity: 0.65`, hover `1.0` + `--bg-interactive`).
  - Düzenleme modu: `height: 32px`, `--bg-primary`, `1px solid --accent-primary`, `radius-sm`, `maxLength: 18`, yanında `28×28px` Onayla (`✓`, `--accent-text`) ve İptal (`✕`, `--text-secondary`) butonları.
  - Doğrulama: `2–18` karakter (baştaki/sondaki boşluk kırpılır). Geçersizse kırmızı çerçeve ve altında `11px` tek satır hata (`"Takım adı 2–18 karakter olmalıdır."`).
- **Focus**: `border-color: var(--accent-primary); box-shadow: 0 0 0 3px rgba(89, 179, 0, 0.20);`.
- **Error**: `border-color: var(--status-danger); box-shadow: 0 0 0 3px rgba(248, 113, 113, 0.16);`. Input altında `6px` boşlukla kırmızı uyarı ikonu + kısa açıklayıcı hata metni (`role="alert"`).
- **Şifre Alanı**: Sağda `36×36px` Göz (Göster/Gizle) ikonu.
- **Oda Kodu Inputu**: `font-family: var(--font-mono)`, `text-transform: uppercase`, `letter-spacing: 0.16em`, `maxLength: 6`, yapıştırılan `/room/A7K9P2` linkinden otomatik 6 karakterlik kodu ayıklar.

### 5.5 Takım Renk Seçici (Team Color Swatch Popover)
- **Tetikleyici (Trigger)**: Takım sütunu başlığının en solunda `24×24px` dairesel renk butonu (`background: team.primary`, iç `2px` `team.bright` vurgu, hover'da `scale(1.08)` + `2px solid --border-strong`, `aria-haspopup="listbox"`).
- **Popover Gövdesi**: `width: 192px`, `--bg-elevated`, `1px solid --border-default`, `radius-md`, `padding: 12px`, `--shadow-popover`, `z-index: var(--z-popover)`.
  - Üst mikro başlık: `"Takım Rengi"` (`11px`, `--text-muted`, `uppercase`, `letter-spacing: 0.05em`).
  - **4×2 Renk Izgarası**: `gap: 10px`, her öğe `32×32px` tam yuvarlak swatch butonu:
    - **Seçili**: Beyaz/koyu iç onay ikonu (`✓`) + dış `2px solid --text-primary` halkası.
    - **Boşta**: Hover'da `scale(1.1)` + tooltip'te Türkçe renk adı.
    - **Karşı Takımda Kilitli**: `opacity: 0.28`, ortada ince `12px` kilit/çapraz çizgi ikonu, `disabled`, `cursor: not-allowed`, `title="Diğer takım tarafından seçili"`.
  - Alt etiket: Aktif/hover edilen rengin Türkçe adı (`"Lila"`, `"Mercan"`, `"Mavi"` vb.).
- **Kapanma**: Renk seçilince, dışarı tıklanınca veya `Escape` tuşuna basılınca kapanır.

### 5.6 Modal / Dialog
- Backdrop: `--bg-backdrop` + `backdrop-filter: blur(6px)`.
- Kutu: `--bg-elevated`, `1px solid --border-default`, `radius-lg`, `--shadow-modal`.
- Genişlik: `sm` = `400px` (Şifre girişi, onay), `md` = `480px` (Lobi oluştur), `lg` = `580px` (Maç sonu Gol/Asist/MVP & Hızlı Rövanş kartı); mobilde `calc(100vw - 32px)`.
- Erişilebilirlik: `role="dialog" aria-modal="true"`, odak hapsi (focus trap), `Escape` ile kapanır.

### 5.7 Rozetler (Badges, Metrics & Pills)
- **Versiyon Rozeti (`v0.2`)**: `20px` yükseklik, `--accent-tint` / `--accent-text` / `--border-accent`, `--font-mono`.
- **Birleşik Performans Kapsülü (`60 FPS | 24 ms`)**:
  - Maç HUD sağ üstte `--bg-glass`, `backdrop-filter: blur(12px)`, `1px solid --border-subtle`, `radius-full`, `height: 36px`, `padding: 0 12px`, `--font-mono`, `13px`, `600`, `tabular-nums`.
  - Sol: Durum noktası (`6px`) + `XX FPS` (`min-width: 56px`). Renk: `>=55` `#4ade80`, `40–54` `#fbbf24`, `<40` `#f87171`.
  - Orta ayırıcı: `1px × 14px` `--border-default`.
  - Sağ: Durum noktası (`6px`) + `XX ms` (`min-width: 48px`). Renk: `<60` `#4ade80`, `60–120` `#fbbf24`, `>120` `#f87171`.
- **MVP Rozeti (`★ MVP`)**: `height: 20px`, `padding: 0 7px`, `radius-full`, `--status-warning-tint`, `1px solid --status-warning-border`, `--status-warning` (`#fbbf24`), `11px`, `700`.
- **Format / Durum / Host / Altın Gol Rozetleri**: Standart `22–26px` pill bileşenler; renkleri `2.6` anlamsal tablodan okunur.

### 5.8 Maç Sonu İstatistik Tablosu (Gol / Asist / MVP)
- Kapsayıcı: `--bg-primary`, `1px solid --border-subtle`, `radius-md`, `overflow: hidden`.
- Başlık satırı: `height: 34px`, `--bg-surface`, `11px`, `600`, `uppercase`, `letter-spacing: 0.04em`, `--text-muted`.
- Satırlar: `min-height: 42px`, `padding: 8px 12px`, `1px solid --border-subtle` alt çizgi.
  - **MVP Satırı**: `background: rgba(251, 191, 36, 0.09)`, sol kenar `inset 3px 0 0 #fbbf24`, oyuncu adının hemen yanında `★ MVP` rozeti.
  - **Takım Göstergesi**: Her oyuncunun solunda seçili takım renginde `10px` daire + takım adı etiketi (`truncate`).
  - **Sayısal Sütunlar (`Gol`, `Asist`)**: `width: 58px`, ortalanmış, `--font-mono`, `14px`, `600`, `tabular-nums` (`0` değerleri `--text-muted`, `>0` değerleri `--text-primary`).

### 5.9 Açık Odalar Listesi, `<kbd>` ve Tostlar
- **Açık Odalar Satırı**: `min-height: 60px`, `padding: 12px 16px`, `radius-md`, hover `--bg-interactive` + `--border-strong`. Boş / Yükleniyor (4 shimmer satır) / Hata (`Tekrar Dene`) durumları zorunlu.
- **Klavye Tuş Başlıkları (`<kbd>`)**: `--bg-elevated`, üst `1px solid rgba(232,247,228,0.16)`, alt `2px solid rgba(0,0,0,0.55)`, `radius-xs`, `min-width: 24px`, `height: 24px`, `--font-mono 11px 600`.
- **Tostlar**: Bilgi/Başarı `3000 ms`, Uyarı/Hata `4500 ms`, max `3` görünür, `aria-live="polite"` / `"assertive"`.

---

## 6. Odak, Klavye ve Hata Kuralları

1. **Tek Tip Focus Ring**: Tüm etkileşimli öğelerde `:focus-visible` için `2px solid #59B300` (`var(--accent-primary)`) + `2px` dış boşluk kullanılır; fare tıklamasında (`:focus:not(:focus-visible)`) gizlenir.
2. **Sohbet / Inline Input İzolasyonu**: Maç ekranında herhangi bir `<input>` / `<textarea>` odaklandığında `WASD`, `Ok Tuşları`, `Space`, `Shift`, `B`, `M`, `F` oyun kısayolları askıya alınır.
3. **Inline Doğrulama**: Kullanıcı adı (`2–16`), oda adı (`2–32`) ve takım adı (`2–18`) hataları kırmızı çerçeve ve tek cümlelik Türkçe açıklama ile gösterilir.
4. **Sır Güvenliği**: Oda şifreleri yalnızca `type="password"` inputunda tutulur, `localStorage`'a yazılmaz ve URL'e eklenmez.
