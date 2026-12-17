# breakball — Tasarım Sistemi (Design System)

> **Marka / Wordmark**: **`breakball`** (tümü küçük harf, `Space Grotesk 700`, `letter-spacing: -0.03em`; solunda veya sonunda `#d9f96d` neon lime top/nokta vurgusu; sekme başlığı `<title>breakball</title>`).
> **Estetik Yönelim**: `ballball.club` tarzında **Modern Gece Stadyumu** — koyu kömür/slate yüzeyler, projektör ışığı derinliği, yüksek kontrastlı neon lime ana aksiyonlar ve anında ayrışan iki takım rengi.
> **Hedef Platform**: Masaüstü odaklı Web (1024px+ optimal, 768px+ uyumlu), HTML5 Canvas 2D + React HUD.
> **Referans Belge**: `docs/PROJECT_SPEC.md`

---

## 1. Tasarım İlkeleri

1. **Saha Önceliği (Zero-Noise Arena)**: Maç sırasında arayüz kenarlara çekilir; göz yalnızca topu, oyuncuları, dash noktalarını ve vuruş halkasını takip eder.
2. **Anlık Okunabilirlik**: Skor, kronometre, ping ve oda kodları `tabular-nums` (sabit genişlikli rakam) ile titremeden okunur.
3. **Renk Koduyla Hızlı Ayırt Etme**: Takım A (Lila), Takım B (Mercan), İzleyici (Gri-Slate) ve Birincil Aksiyon (Neon Lime) rolleri uygulama boyunca asla birbirinin yerine kullanılmaz.
4. **Düşük Gecikme Algısı**: Her buton basımı, kopyalama, şut, dash ve gol anı 80–180 ms içinde görsel geri bildirim üretir.
5. **Erişilebilirlik (WCAG 2.1 AA)**: Metin ve etkileşimli bileşenler minimum `4.5:1` (büyük metin/UI grafikler `3:1`) kontrastı sağlar; tüm odaklanabilir öğelerde görünür klavye odak halkası bulunur.

---

## 2. Renk Sistemi ve Tokenlar

### 2.1 Zemin ve Yüzey Katmanları (Gece Stadyumu)

| Token | Hex / RGBA | Kullanım |
| :--- | :--- | :--- |
| `--bg-canvas-void` | `#0a100f` | Maç ekranı dış stadyum boşluğu (letterbox) |
| `--bg-primary` | `#0f1716` | Ana uygulama arka planı |
| `--bg-surface` | `#131b1a` | Ana kartlar, oda listesi, lobi panelleri |
| `--bg-elevated` | `#192422` | Modallar, dropdownlar, aktif kart yüzeyi |
| `--bg-interactive` | `#202e2c` | Hover edilmiş liste satırları, ikincil buton |
| `--bg-interactive-active` | `#273836` | Basılı (active) yüzey durumu |
| `--bg-glass` | `rgba(19, 27, 26, 0.78)` | Maç içi skor tabelası, HUD rozetleri, sohbet |
| `--bg-backdrop` | `rgba(7, 12, 11, 0.76)` | Modal ve maç sonu overlay karartması |

### 2.2 Kenarlıklar (Borders)

| Token | Value | Kullanım |
| :--- | :--- | :--- |
| `--border-subtle` | `rgba(235, 247, 244, 0.08)` | Kart dış sınırları, liste ayırıcıları |
| `--border-default` | `rgba(235, 247, 244, 0.14)` | Input varsayılan kenarlığı, ikincil buton |
| `--border-strong` | `rgba(235, 247, 244, 0.26)` | Input hover, seçili pasif öğe |
| `--border-accent` | `rgba(217, 249, 109, 0.55)` | Odaklanmış/seçili ana aksiyon çerçevesi |

### 2.3 Ana Aksiyon (Neon Lime)

| Token | Hex / RGBA | Kullanım |
| :--- | :--- | :--- |
| `--accent-primary` | `#d9f96d` | Birincil CTA (Lobi Oluştur, Maçı Başlat, Tekrar Oyna), aktif odak halkası, vuruş halkası |
| `--accent-hover` | `#e4fc8c` | Birincil CTA hover |
| `--accent-active` | `#c2e54b` | Birincil CTA basılı durum |
| `--accent-tint` | `rgba(217, 249, 109, 0.14)` | Seçili segment arka planı, aktif rozet dolgusu |
| `--accent-glow` | `rgba(217, 249, 109, 0.28)` | CTA dış ışıltısı, vuruş halkası glow |
| `--text-on-accent` | `#0c1312` | Neon lime üzerindeki metin ve ikonlar |

### 2.4 Takım ve Rol Renkleri

| Rol | Primary | Bright (Vurgu/Halka) | Deep (Gölge/Ağ) | Surface Tint | Border |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Takım A (Lila/Mor)** | `#a78bfa` | `#c4b5fd` | `#6d28d9` | `rgba(167, 139, 250, 0.14)` | `rgba(167, 139, 250, 0.42)` |
| **Takım B (Mercan/Turuncu)** | `#fb923c` | `#fdba74` | `#c2410c` | `rgba(251, 146, 60, 0.14)` | `rgba(251, 146, 60, 0.42)` |
| **İzleyici (Spectator)** | `#94a3b8` | `#cbd5e1` | `#475569` | `rgba(148, 163, 184, 0.12)` | `rgba(148, 163, 184, 0.30)` |

### 2.5 Metin Hiyerarşisi

| Token | Hex | Kontrast (`#131b1a` üzerinde) | Kullanım |
| :--- | :--- | :--- | :--- |
| `--text-primary` | `#f3f7f6` | `16.3:1` (AAA) | Başlıklar, oyuncu adları, skor |
| `--text-secondary` | `#a6b5b2` | `8.2:1` (AAA) | Yardımcı metin, oda meta verisi, etiketler |
| `--text-muted` | `#748783` | `4.6:1` (AA) | Placeholder, zaman damgası, pasif bilgi |
| `--text-disabled` | `#4c5c59` | — | Devre dışı kontrol metni |
| `--text-on-accent` | `#0c1312` | `15.4:1` (`#d9f96d` üzerinde AAA) | Neon lime buton metni |

### 2.6 Anlamsal Durum Renkleri (Semantic)

| Durum | Primary | Surface Tint | Border | Kullanım |
| :--- | :--- | :--- | :--- | :--- |
| **Başarı / İyi Ping** | `#34d399` | `rgba(52, 211, 153, 0.14)` | `rgba(52, 211, 153, 0.38)` | `<60 ms` ping, kopyalandı, bağlantı aktif |
| **Uyarı / Altın Gol / Orta Ping** | `#fbbf24` | `rgba(251, 191, 36, 0.15)` | `rgba(251, 191, 36, 0.45)` | `60–120 ms` ping, Altın Gol rozeti, Host tacı |
| **Hata / Tehlike / Yüksek Ping** | `#f87171` | `rgba(248, 113, 113, 0.15)` | `rgba(248, 113, 113, 0.45)` | Yanlış şifre, kick, `>120 ms` ping, kopma |
| **Bilgi** | `#38bdf8` | `rgba(56, 189, 248, 0.14)` | `rgba(56, 189, 248, 0.38)` | Sistem duyuruları, host devri bildirimi |

### 2.7 Saha / Arena Renkleri

| Token | Value | Kullanım |
| :--- | :--- | :--- |
| `--pitch-turf-a` | `#162724` | Ana çim şeridi |
| `--pitch-turf-b` | `#1a2e2a` | Alternatif çim şeridi |
| `--pitch-border-wall` | `#243b36` | Saha dışı güvenlik/duvar şeridi |
| `--pitch-line` | `rgba(236, 247, 244, 0.34)` | Orta çizgi, daire, dış sınır çizgileri |
| `--pitch-line-strong` | `rgba(236, 247, 244, 0.52)` | Kale çizgisi ve orta santra noktası |
| `--pitch-floodlight` | `rgba(217, 249, 109, 0.05)` | Köşe projektör ışık hüzmesi |
| `--pitch-post` | `#e2ecea` | Kale direkleri (metalik açık gri) |
| `--ball-fill` | `#f8fafc` | Top ana dolgusu |
| `--ball-stroke` | `#1e293b` | Top kontrast dış çerçevesi |

---

## 3. Tipografi

### 3.1 Yazı Tipi Aileleri
- **Display & Başlıklar (`--font-display`)**: `'Space Grotesk', 'Inter', system-ui, -apple-system, sans-serif`
  Spor skor tabelası hissi, keskin geometrik rakamlar.
- **Arayüz Gövde (`--font-sans`)**: `'Inter', system-ui, -apple-system, sans-serif`
  Yüksek okunabilirlik, Türkçe karakter (`ç, ğ, ı, İ, ö, ş, ü`) tam desteği.
- **Monospace (`--font-mono`)**: `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace`
  6 karakterli oda kodları (`A7K9P2`), kronometre, ping, tuş başlıkları (`<kbd>`).

### 3.2 Tipografi Ölçeği

| Stil | Font Ailesi | Boyut | Ağırlık | Satır Yüksekliği | Harf Aralığı | Kullanım |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Display Hero** | Display | `48px` (`3rem`) | `700` | `1.05` | `-0.03em` | Gol kutlama (`GOL!`), Maç sonu skoru |
| **Score HUD** | Display | `28px` (`1.75rem`) | `700` | `1.0` | `-0.02em` | Üst orta canlı skor (`tabular-nums`) |
| **Heading 1** | Display | `28px` (`1.75rem`) | `700` | `1.2` | `-0.02em` | Ana marka başlığı, maç sonu kazanan başlığı |
| **Heading 2** | Display | `20px` (`1.25rem`) | `600` | `1.3` | `-0.015em` | Modal başlığı, lobi oda adı |
| **Heading 3** | Sans | `16px` (`1rem`) | `600` | `1.35` | `-0.01em` | Panel başlığı (Açık Odalar, Takım A/B) |
| **Body** | Sans | `14px` (`0.875rem`) | `400` / `500` | `1.5` | `0` | Form etiketleri, oda satırları, sohbet |
| **Body Small** | Sans | `13px` (`0.8125rem`) | `400` / `500` | `1.45` | `0` | Yardımcı açıklama, hata mesajı, kontrol ipuçları |
| **Caption / Badge** | Sans | `12px` (`0.75rem`) | `600` | `1.2` | `0.02em` | Rozetler (`2v2`, `Bekliyor`), üst başlık etiketleri |
| **Code / Room ID** | Mono | `15px` (`0.9375rem`) | `600` | `1.2` | `0.12em` | 6 karakterli oda kodu (`#A7K9P2`) |
| **Timer / Ping** | Mono | `14px` (`0.875rem`) | `600` | `1.0` | `0.02em` | Kronometre (`02:45`), Ping (`24 ms`), `tabular-nums` |

---

## 4. Boşluk, Izgara, Köşe Yarıçapı ve Derinlik

### 4.1 Boşluk Ölçeği (4px Tabanlı)
- `--space-1`: `4px` (ikon-metin dar aralık, mikro rozet içi)
- `--space-2`: `8px` (buton içi ikon aralığı, küçük grup aralığı)
- `--space-3`: `12px` (liste satırı dikey dolgu, form alanı içi)
- `--space-4`: `16px` (standart kart içi dolgu, alanlar arası boşluk)
- `--space-5`: `20px` (modal gövde dolgusu)
- `--space-6`: `24px` (ana panel dolgusu, sütun arası boşluk)
- `--space-8`: `32px` (bölüm arası boşluk)
- `--space-10`: `40px` (ana sayfa üst/alt rahat boşluk)

### 4.2 Köşe Yarıçapı (Border Radius)
- `--radius-xs`: `4px` (`<kbd>` tuş başlıkları, mikro barlar)
- `--radius-sm`: `8px` (inputlar, küçük butonlar, sohbet satırları)
- `--radius-md`: `12px` (birincil butonlar, oda satırları, küçük kartlar)
- `--radius-lg`: `16px` (ana paneller, modallar, takım sütunları)
- `--radius-xl`: `20px` (maç sonu kartı, skor tabelası kapsülü)
- `--radius-full`: `9999px` (rozetler, pill butonlar, oyuncu avatar/durum noktaları)

### 4.3 Gölge ve Katman (Elevation & Z-Index)
- `--shadow-card`: `0 8px 24px rgba(0, 0, 0, 0.32)`
- `--shadow-modal`: `0 24px 64px rgba(0, 0, 0, 0.62)`
- `--shadow-hud`: `0 8px 28px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06)`
- `--shadow-accent`: `0 0 20px rgba(217, 249, 109, 0.22)`
- `--blur-glass`: `blur(12px)`

**Z-Index Katmanları**:
- `--z-canvas`: `0` (2D oyun sahası)
- `--z-hud`: `20` (skor tabelası, ping/ses/tam ekran, maç içi sohbet)
- `--z-overlay`: `30` (gol kutlaması, geri sayım, bağlantı bandı)
- `--z-modal`: `50` (lobi oluştur, şifre giriş, maç sonu, ESC menüsü)
- `--z-toast`: `70` (bildirim tostları)

### 4.4 Hareket (Motion) Tokenları
- `--duration-fast`: `120ms` (buton hover, odak, mikro tıklama)
- `--duration-normal`: `200ms` (modal açılış, tab geçişi, toast)
- `--duration-celebrate`: `360ms` (gol bannerı girişi, geri sayım darbesi)
- `--ease-standard`: `cubic-bezier(0.2, 0, 0, 1)`
- `--ease-pop`: `cubic-bezier(0.16, 1, 0.3, 1)`
- **Azaltılmış Hareket (`prefers-reduced-motion: reduce`)**: Gol kamera sarsıntısı, nabız/scale darbesi ve geçiş süreleri kapatılır; yalnızca anlık opaklık geçişi (`<= 80ms`) korunur.

### 4.5 Ekran Kırılımları (Breakpoints)
- **Geniş Masaüstü (`>= 1280px`)**: Ana ekranda 2 sütun (Sol `380px` kimlik/aksiyon + Sağ esnek Açık Odalar). Lobide 3 sütunlu takım alanı + sağ `320px` sohbet.
- **Standart Masaüstü (`1024px – 1279px`)**: Sol `340px` + Sağ esnek. Lobide sohbet alt geniş çekmece/panel veya `280px` yan panel.
- **Tablet / Dar Pencere (`768px – 1023px`)**: Ana ekran tek sütun yığılır; lobi takım sütunları `Takım A | Takım B` üstte, `İzleyici + Sohbet` altta.
- **Mobil (`< 768px`)**: Arayüz okunabilir kalır; maç ekranında `"En iyi deneyim için klavye ve fare ile masaüstü tarayıcı önerilir"` tek satırlık bilgilendirme rozeti gösterilir.

---

## 5. Çekirdek Bileşen Spesifikasyonu

### 5.1 Butonlar

| Varyant | Arka Plan | Metin | Kenarlık | Kullanım |
| :--- | :--- | :--- | :--- | :--- |
| **Primary** | `--accent-primary` (`#d9f96d`) | `--text-on-accent` (`#0c1312`) | Yok | Lobi Oluştur, Maçı Başlat, Tekrar Oyna, Odaya Gir |
| **Secondary** | `--bg-interactive` (`#202e2c`) | `--text-primary` | `1px solid --border-default` | Kodla Katıl, Davet Linki Kopyala, İptal |
| **Ghost** | `transparent` | `--text-secondary` | Yok | Odadan Çık, modal kapat, yardımcı aksiyonlar |
| **Danger** | `--status-danger-tint` | `--status-danger` (`#f87171`) | `1px solid --status-danger-border` | Oyuncuyu At (Kick), Odadan Ayrıl (onay) |
| **Team A / B** | `--team-a-tint` / `--team-b-tint` | `--team-a-bright` / `--team-b-bright` | `1px solid --team-a/b-border` | Takım A'ya Katıl / Takım B'ye Katıl |
| **Icon Button** | `--bg-glass` veya `--bg-interactive` | `--text-primary` | `1px solid --border-subtle` | Ses, Tam Ekran, Kopyala, Menü (`36x36px` veya `40x40px`) |

**Boyutlar**:
- `md` (varsayılan): yükseklik `42px`, yatay dolgu `16px`, `font-size: 14px`, `font-weight: 600`, `radius-md`.
- `sm`: yükseklik `34px`, yatay dolgu `12px`, `font-size: 13px`, `radius-sm`.
- `lg`: yükseklik `48px`, yatay dolgu `22px`, `font-size: 15px`, `font-weight: 700`, `radius-md`.

**Durumlar**:
- **Hover**: Primary `#e4fc8c` + `--shadow-accent`; Secondary `#273836` + `--border-strong`.
- **Active**: `transform: translateY(1px)` (sadece `1px`, keskin dokunma hissi).
- **Focus-Visible**: `outline: 2px solid var(--accent-primary); outline-offset: 2px;`.
- **Disabled**: `opacity: 0.42; cursor: not-allowed; pointer-events: none;`.
- **Loading**: Mevcut genişliği korur, sol tarafta `14px` dönen halka + `"Oluşturuluyor..."` / `"Katılınıyor..."` metni gösterir.

### 5.2 Segmented Control (Format, Süre, Gol Limiti Seçicileri)
- Kapsayıcı: `--bg-primary`, `1px solid --border-default`, `padding: 4px`, `radius-md`, eşit genişlikli seçenekler.
- Seçili öğe: `--accent-tint` arka plan, `1px solid --border-accent`, `--accent-primary` metin (veya yüksek kontrast için solid `--accent-primary` + `#0c1312` metin). **Önerilen**: Solid `--accent-primary` + `#0c1312` metin, tek bakışta aktif ayarı netleştirir.
- Klavye: `role="radiogroup"` ve `role="radio"`, Ok tuşları veya Tab ile erişilebilir.

### 5.3 Input ve Form Kontrolleri
- Yükseklik: `44px`, arka plan `--bg-primary` (`#0f1716`), kenarlık `1px solid --border-default`, `radius-sm`, dolgu `0 12px`.
- Etiket (`<label>`): Input üstünde `6px` boşlukla `13px font-weight: 500 --text-secondary`. İsteğe bağlı alanlarda sağda `(İsteğe bağlı)` `--text-muted` etiketi.
- **Focus**: `border-color: var(--accent-primary); box-shadow: 0 0 0 3px rgba(217, 249, 109, 0.16);`.
- **Error**: `border-color: var(--status-danger); box-shadow: 0 0 0 3px rgba(248, 113, 113, 0.16);`. Input altında `6px` boşlukla kırmızı uyarı ikonu + kısa açıklayıcı hata metni (`role="alert"`).
- **Şifre Alanı**: Sağda `36x36px` Göz (Göster/Gizle) ikonu (`aria-label="Şifreyi göster"` / `"Şifreyi gizle"`).
- **Oda Kodu Inputu**: `font-family: var(--font-mono)`, `text-transform: uppercase`, `letter-spacing: 0.16em`, `maxLength: 6`, yapıştırılan `/room/A7K9P2` linkinden otomatik 6 karakterlik kodu ayıklama kolaylığı (UX dokunuşu).

### 5.4 Modal / Dialog
- Backdrop: `--bg-backdrop` + `backdrop-filter: blur(6px)`.
- Kutu: `--bg-elevated`, `1px solid --border-default`, `radius-lg`, `--shadow-modal`.
- Genişlik: `sm` = `400px` (Şifre girişi, onay), `md` = `480px` (Lobi oluştur), `lg` = `540px` (Maç sonu özet); mobilde `calc(100vw - 32px)`.
- Anatomi:
  - Header (`20px 24px 16px`): Başlık (`H2`) + sağda `32x32px` kapatma (`X`) butonu.
  - Body (`0 24px 20px`): Form alanları `16px` dikey aralıkla.
  - Footer (`16px 24px 20px`): Üstte `1px solid --border-subtle`, sağa yaslı İptal + Birincil CTA.
- Erişilebilirlik: `role="dialog" aria-modal="true"`, açıldığında ilk etkileşimli alana odaklanır, odak hapsi (focus trap), `Escape` ile kapanır (kritik yükleme sırasında hariç).

### 5.5 Rozetler (Badges & Pills)
- Yükseklik `22px–26px`, yatay dolgu `8px–10px`, `radius-full`, `font-size: 12px`, `font-weight: 600`.
- **Format Rozeti** (`1v1`, `2v2`, `3v3`): `--bg-interactive`, `--text-primary`, `1px solid --border-default`, `font-mono`.
- **Oda Durumu**:
  - `Bekliyor`: Yeşil nokta (`6px`) + `--status-success-tint` + `--status-success` metin.
  - `Oyunda`: Mercan/Amber nokta + `--status-warning-tint` + `--status-warning` metin.
- **Kilitli Oda**: `14px` kilit ikonu, `--text-secondary` (veya hoverda `--status-warning`), `title="Şifreli oda"`.
- **Host Tacı**: `--status-warning` (`#fbbf24`) taç ikonu + `"Host"` mikro etiketi.
- **Altın Gol Rozeti**: `--status-warning-tint`, `1px solid --status-warning-border`, `--status-warning` metin, hafif nabız animasyonu.

### 5.6 Açık Odalar Listesi (Room List)
- Her satır: `min-height: 60px`, `padding: 12px 16px`, `--bg-primary` veya transparan üzerinde `1px solid --border-subtle` alt çizgi / ayrı kart satırı (`radius-md`, `gap: 8px`).
- Hover durumu: `--bg-interactive`, kenarlık `--border-strong`.
- **Boş Durum**: Ortalanmış sade saha/top ikonu (`32px`, `--text-muted`), `"Şu an açık oda yok"` başlığı, `"İlk lobiyi oluştur ve arkadaşlarını davet et."` açıklaması + ikincil **Lobi Oluştur** butonu.
- **Yükleniyor Durumu**: 4 adet `60px` yüksekliğinde düşük kontrastlı iskelet (shimmer) satır.
- **Hata / Bağlantı Yok Durumu**: Uyarı ikonu + `"Sunucuya bağlanılamadı. Yeniden deneniyor..."` + **Tekrar Dene** butonu.

### 5.7 Klavye Tuş Başlıkları (`<kbd>`)
- Arka plan: `--bg-elevated`, üst kenar `1px solid rgba(255,255,255,0.16)`, alt kenar `2px solid rgba(0,0,0,0.55)` (hafif fiziksel tuş derinliği), `radius-xs`, `min-width: 24px`, `height: 24px`, `padding: 0 6px`, `font-mono 11px 600`, `--text-primary`.

### 5.8 Bildirim Tostları (Toasts)
- Konum: Sağ alt (ana ekran/lobi) veya üst orta-altı (maç ekranında skor tabelasının `12px` altında, oyunu kapatmayacak şekilde).
- Süre: Bilgi/Başarı `3000 ms`, Uyarı/Hata `4500 ms`.
- Maksimum eşzamanlı görünür tost: `3`. `aria-live="polite"` (hata için `assertive`).

---

## 6. Odak, Klavye ve Hata Kuralları

1. **Tek Tip Focus Ring**: Tüm buton, input, kart ve ikon butonlarında `:focus-visible` için `2px solid #d9f96d` + `2px` dış boşluk kullanılır; fare tıklamasında (`:focus:not(:focus-visible)`) halka gizlenir.
2. **Sohbet / Oyun Girdi İzolasyonu**: Maç ekranında herhangi bir `<input>` veya `<textarea>` odaklandığında (ör. maç içi sohbet) `WASD`, `Ok Tuşları`, `Space`, `Shift`, `B`, `M`, `F` oyun kısayolları tamamen askıya alınır.
3. **Inline Doğrulama**: Kullanıcı adı ve oda adı hataları kullanıcı formu göndermeye çalıştığında veya alanı terk ettiğinde (`blur`) anında kırmızı çerçeve ve açık Türkçe yönlendirme ile gösterilir (ör. `"Kullanıcı adı 2–16 karakter olmalıdır."`, `"Yalnızca harf, rakam, alt çizgi (_) ve tire (-) kullanılabilir."`).
4. **Sır Güvenliği**: Oda şifreleri yalnızca `type="password"` inputunda tutulur, `localStorage`'a yazılmaz ve URL'e eklenmez.
