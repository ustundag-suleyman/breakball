# breakball — Ekranlar ve Kullanıcı Akışları `v0.3`

Bu belge `breakball v0.3` kapsamındaki tüm ekranların düzenini, bileşenlerini, durumlarını (boş, yükleniyor, hata, sınır durumlar) ve uçtan uca kullanıcı yolculuklarını tanımlar.

---

## 1. Uçtan Uca Kullanıcı Akışı (`v0.3`)

```mermaid
flowchart TD
    A[Ana Ekran / · breakball v0.3] -->|localStorage'da nick var| B[Kimlik Hazır]
    A -->|Nick yok veya geçersiz| A1[Kullanıcı Adı Doğrulama + Odak]
    A1 --> B

    INV[Davet Linki /room/:code] -->|Nick yok| INV1[Hızlı Kullanıcı Adı Modalı]
    INV1 --> INV2{Oda Şifreli mi?}
    INV -->|Nick var| INV2

    B -->|Hızlı Maç 1v1 / 2v2 / 3v3| QM{Müsait Açık Oda Var mı?}
    QM -->|Evet: En dolu şifresiz waiting oda| L[Bekleme Lobisi · breakball v0.3]
    QM -->|Hayır: Otomatik classic oda aç| L

    B -->|Lobi Oluştur| M1[Lobi Oluştur Modalı · 3 Saha Tipi]
    M1 -->|Oluşturuldu| L

    B -->|Kodla Katıl / Açık Odadan Seç| INV2
    INV2 -->|Evet| M2[Şifreli Odaya Giriş Modalı]
    M2 -->|Doğru Şifre| L
    M2 -->|Yanlış Şifre| M2
    INV2 -->|Hayır| L
    INV2 -->|Oda Bulunamadı / Dolu| ERR[Hata Bildirimi / Ana Ekran]

    L -->|Takım Değiştir / Katıl / İzle| L
    L -->|Renk Butonu 12 Palet + Takım Adı 2-18 kr| L
    L -->|Host: Format / Süre / Gol / Saha Tipi / Kick| L
    L -->|Host: Maçı Başlat| G[Canlı Maç · 3 Saha + 2 Gözlü Oyuncu + 60-240 Hz]
    L -->|Oyun Devam Ediyorsa Katılım| G

    G -->|Gol · Esnek File + Gol/Asist Kaydı| G1[Gol Kutlama Overlay + Geri Sayım]
    G1 -->|Gol Limitine Ulaşılmadı| G
    G1 -->|Gol Limitine Ulaşıldı| E[Maç Sonu: Gol/Asist/MVP & Hızlı Rövanş]

    G -->|Süre Bitti + Eşitlik| G2[Altın Gol / Uzatma]
    G2 -->|İlk Gol| E
    G -->|Süre Bitti + Fark Var| E

    E -->|Hızlı Rövanş Oylaması: Tüm Oyuncular Onayladı| G
    E -->|Host: Lobiye Dön| L
    E -->|Odadan Çık| A
    L -->|Odadan Çık / Kick| A
```

---

## 2. Ekran 1 — Ana Ekran (Home / Landing — `v0.3`)

### 2.1 Amaç
Kullanıcının hesap açmadan kullanıcı adını belirleyip tek tıkla **Hızlı Maç** başlatması, özel **Lobi Oluştur** akışına geçmesi, 6 karakterli kodla katılması veya canlı açık odaları saha tipleriyle birlikte görüp doğrudan girmesi.

### 2.2 Yerleşim İskeleti (Desktop >= 1024px)

```text
+------------------------------------------------------------------------------------+
|  breakball. [v0.3]                            [ ● Bağlı · 18 ms ]     [ 🔊 Ses ]   |
+------------------------------------------------------------------------------------+
|                                                                                    |
|  +---------------------------------+   +----------------------------------------+  |
|  | OYUNCU KİMLİĞİ                  |   | AÇIK ODALAR (4)  [Tümü][Bekl][Şifresiz]|  |
|  |                                 |   |                                        |  |
|  | Kullanıcı Adı              9/16 |   | +------------------------------------+ |  |
|  | [ Kaptan_99                   ] |   | | Gece Maçı #1 [🟢Çim] [2v2] 3/4 Bekl| |  |
|  | 2–16 karakter · kaydedildi      |   | |                             [Katıl]| |  |
|  |                                 |   | +------------------------------------+ |  |
|  | +-----------------------------+ |   | | Salon Derbi 🔒 [🟠Futsal] 3v3 5/6  | |  |
|  | | HIZLI MAÇ                   | |   | |                             [Katıl]| |  |
|  | | [ 1v1 ] [ ● 2v2 ] [ 3v3 ]   | |   | +------------------------------------+ |  |
|  | | [     ⚡ Hızlı Maç        ] | |   | | Buz Kapışma  [🔵Buz] [1v1] 2/2 Oyun| |  |
|  | +-----------------------------+ |   | |                             [İzle] | |  |
|  |                                 |   | +------------------------------------+ |  |
|  | [     + Lobi Oluştur          ] |   |                                        |  |
|  |                                 |   |                                        |  |
|  | ----------- veya -------------- |   |                                        |  |
|  |                                 |   |                                        |  |
|  | Oda Kodu ile Katıl              |   |                                        |  |
|  | [ A7K9P2            ] [ Katıl ] |   |                                        |  |
|  +---------------------------------+   +----------------------------------------+  |
|                                                                                    |
+------------------------------------------------------------------------------------+
| KONTROLLER: [WASD]/[↑↓←→] Hareket · [Space]/[Sol Tık] Vuruş ·                      |
|             [Shift]/[B]/[Sağ Tık] Atılma (3 şarj/5sn) · [Orta Tık] Atılma+Vuruş    |
+------------------------------------------------------------------------------------+
```

### 2.3 Bileşen Detayları ve Kurallar (`v0.3`)
- **Üst Bar (`64px` yükseklik)**:
  - Sol: Top ikonu **olmadan** yalın tipografik **`breakball.`** wordmark (`Space Grotesk 700`, sonunda küçük `#00B444` nokta) + hemen sağında kompakt **`v0.3`** sürüm rozeti (`APP_VERSION` tek sabitinden okunur).
  - Sağ: Sunucu bağlantı durumu rozeti (`Bağlı` `#4ade80` / `Bağlanıyor...` `#fbbf24` / `Çevrimdışı` `#f87171`) + global ses aç/kapa ikonu.
- **Sol Panel — Oyuncu Kimliği & Aksiyonlar (`370–390px`, `--bg-surface`, `radius-lg`)**:
  1. **Kullanıcı Adı Inputu**: `localStorage` (`breakball_nickname`) kalıcı, `2–16` karakter doğrulaması.
  2. **Hızlı Maç Bloğu (`.quick-match-box` — `v0.3` YENİ)**:
     - Kapsayıcı: `--bg-elevated`, `1px solid --border-accent`, `radius-md`, `padding: 12px`, `display: flex; flex-direction: column; gap: 10px`.
     - Üst mikro başlık: `"Hızlı Maç"` (`section-eyebrow`) + sağda kısa ipucu (`"Otomatik eşleş"`).
     - **Format Seçici**: Kompakt `SegmentedControl` (`1v1` / `2v2` *(varsayılan)* / `3v3`).
     - **Birincil CTA Butonu**: Tam genişlik `Primary` (`#00B444` arka plan, `#021007` koyu metin `7.05:1` AAA, `lg`, solunda `ZapIcon` / `PlayIcon`): **`Hızlı Maç`**.
  3. **Lobi Oluştur** (`Secondary`, tam genişlik, `md`/`lg`, `+` ikonu): Özel oda ayarları (saha tipi, süre, gol limiti, şifre) için `CreateLobbyModal`'ı açar.
  4. **Oda Kodu ile Katıl**: 6 karakterli monospace input (`placeholder="A7K9P2"`) + `Secondary` **Katıl** butonu. Yapıştırılan `/room/A7K9P2` linkinden 6 karakteri otomatik ayıklar.
- **Sağ Panel — Açık Odalar Listesi**:
  - Başlıkta canlı oda sayısı (`Açık Odalar · 4`) ve hızlı filtre pilleri (`Tümü`, `Bekliyor`, `Şifresiz`).
  - **Saha Tipi Rozeti (`v0.3` YENİ)**: Her oda satırında (`room-row-meta`) format rozetinin (`2v2`) yanında kompakt **`FieldTypeBadge`** gösterilir:
    - `classic` → yeşil nokta `#00B444` + **`Çim`** (`title="Saha: Klasik Çim"`)
    - `futsal` → sıcak parke nokta `#b46936` + **`Futsal`** (`title="Saha: Salon Futsal"`)
    - `ice` → buz mavisi nokta `#38bdf8` + **`Buz`** (`title="Saha: Buz Arenası"`)
  - Diğer satır bilgileri: oda adı, şifre kilidi (`🔒`), kod (`#A7K9P2`), host adı, kapasite (`3/4`, `tabular-nums`), durum (`Bekliyor`/`Oyunda`) ve **Katıl** / **İzle** aksiyonu.
  - Boş, Yükleniyor (4 shimmer satır) ve Hata (`Tekrar Dene`) durumları korunur.
- **Alt Sabit Kontrol Özeti Çubuğu (`56px`)**: 4 kontrol grubu değişmeden korunur.

### 2.4 Hızlı Maç Akışı ve Sınır Durumları (`v0.3` YENİ)
1. **Tetikleme**: Kullanıcı `1v1`, `2v2` veya `3v3` seçip **`Hızlı Maç`** butonuna tıklar.
2. **Geçersiz Takma Ad**: Kullanıcı adı eksik/geçersizse istek gönderilmez; input altında inline kırmızı hata belirir (`role="alert"`) ve odak doğrudan `#nickname-input` alanına taşınır.
3. **Çevrimdışı / Bağlanıyor**: `connectionStatus !== 'connected'` ise hata tostu gösterilir (`"Sunucuya bağlanılamadı. Bağlantı kurulduğunda tekrar dene."`) ve eşleşme başlatılmaz.
4. **Yüklenme Durumu (`quickMatching === true`)**:
   - Buton genişliğini koruyarak `14px` spinner + **`Eşleşiyor...`** gösterir.
   - Çift tıklamayı önlemek için Hızlı Maç format seçicisi, Lobi Oluştur ve oda satırı Katıl butonları geçici olarak `disabled` olur.
5. **Eşleştirme Kuralı**:
   - Seçilen `format` ile eşleşen, **şifresiz** (`!hasPassword`), durumu **`waiting`** ve aktif oyuncu kapasitesi müsait (`playerCount < maxPlayers`) açık odalar taranır; **en dolu** (`playerCount` en yüksek) oda seçilip kullanıcı doğrudan odaya alınır (`/room/:code`).
   - Uygun açık oda yoksa aynı formatta **şifresiz**, `fieldType: 'classic'`, `durationSeconds: 180`, `scoreLimit: 3` standart ayarlarıyla otomatik yeni oda kurulur ve kullanıcı **Host** olarak doğrudan Bekleme Lobisine yönlendirilir (kısa bilgi tostu: `"Uygun açık oda bulunamadı, yeni 2v2 lobisi açıldı."`).
   - Yarış durumu (seçilen oda son milisaniyede doldu/kapandı): Sunucu atomik `room:quick_match` olayıyla (veya istemci yedek akışıyla) otomatik yeniden deneyip gerekirse yeni lobi açar; kullanıcı yarı yolda bırakılmaz.

### 2.5 Doğrudan Davet Linki Akışı (`/room/:code`)
- `localStorage`'da geçerli kullanıcı adı varsa doğrudan katılır (şifreliyse Şifreli Odaya Giriş Modalı açılır); yoksa `"Odaya Katıl (#A7K9P2)"` hızlı kullanıcı adı modalı açılır.

---

## 3. Ekran 2 — Lobi Oluştur Modalı (`v0.3`: 3 Saha Tipi Seçimi)

### 3.1 Yerleşim İskeleti (`md` modal, `500px`)

```text
+------------------------------------------------------+
| Lobi Oluştur                                     [X] |
+------------------------------------------------------+
| Oda Adı *                                       16/32|
| [ Gece Stadyumu #1                                 ] |
|                                                      |
| Maç Formatı                                          |
| [   1v1   ]  [ ● 2v2 (Önerilen) ]  [   3v3   ]       |
|  Orta saha · 2v2 (4 oyuncu)                          |
|                                                      |
| Saha Tipi (Görsel Tema)                              |
| +--------------+ +--------------+ +--------------+   |
| | [██|██|██] ✓ | | [▓▓|▓▓|▓▓]   | | [▒▒|▒▒|▒▒]   |   |
| | Klasik Çim   | | Salon Futsal | | Buz Arenası  |   |
| | Gece Çimi    | | Kapalı Parke | | Koyu Buz     |   |
| +--------------+ +--------------+ +--------------+   |
| Tüm sahalarda oyun fiziği standarttır.               |
|                                                      |
| Maç Süresi                      Gol Limiti           |
| [ 2dk | ●3dk | 5dk ]            [ ●3 | 5 | ∞ ]       |
|                                                      |
| Oda Şifresi                            (İsteğe bağlı)|
| [ ••••••••                                      👁 ] |
| Boş bırakırsan oda herkese açık listelenir.          |
+------------------------------------------------------+
|                           [ İptal ] [ Lobi Oluştur ] |
+------------------------------------------------------+
```

### 3.2 Varsayılanlar ve Doğrulama (`v0.3`)
- **Oda Adı**: Zorunlu (`2–32` karakter).
- **Maç Formatı**: `1v1` / `2v2` *(varsayılan)* / `3v3`.
- **Saha Tipi (`fieldType`)** *(v0.3 YENİ)*:
  - 3 görsel mini-önizlemeli radyo kart (`role="radiogroup"`):
    1. **`classic` — Klasik Çim** *(Varsayılan)*: Koyu zümrüt şeritler (`#102a1b` / `#143322`), alt etiket `"Gece Çimi"`.
    2. **`futsal` — Salon Futsal**: Koyu sıcak parke şeritler (`#2b1e14` / `#322318`), alt etiket `"Kapalı Parke"`.
    3. **`ice` — Buz Arenası**: Koyu gece buz şeritler (`#102338` / `#152c45`), alt etiket `"Koyu Buz"`.
  - Alt mikro bilgi: `"Tüm sahalarda oyun fiziği standarttır."`
- **Maç Süresi**: `2 dk` (`120`) / `3 dk` (`180`, varsayılan) / `5 dk` (`300`).
- **Gol Limiti**: `3` *(varsayılan)* / `5` / `Limitsiz` (`0`). *(Masaüstünde Süre + Gol Limiti yan yana 2 sütunlu kompakt satırda yer alarak modal yüksekliğini ekrana rahat sığdırır.)*
- **Oda Şifresi**: İsteğe bağlı (`0` veya `1–32` karakter).
- Yeni oluşturulan odada varsayılan takımlar: **Takım A** (`violet` — Lila) ve **Takım B** (`orange` — Mercan).

---

## 4. Ekran 3 — Şifreli Odaya Giriş Modalı ve Katılım Hataları

### 4.1 Yerleşim İskeleti (`sm` modal, `400px`)
Mevcut düzen korunur (`Oda Adı`, format rozeti, `#KOD`, şifre alanı + göster/gizle göz ikonu, `#00B444` **Odaya Gir** butonu).

### 4.2 Hata Durumları Matrisi

| Hata Kodu / Senaryo | Görünüm | Kullanıcı Mesajı ve Kurtarma |
| :--- | :--- | :--- |
| **Yanlış Şifre (`INVALID_PASSWORD`)** | Modal açık kalır, kırmızı kenarlık + `240ms` sallanma, metin seçilir | `"Şifre hatalı, lütfen tekrar dene."` |
| **Oda Bulunamadı (`ROOM_NOT_FOUND`)** | Modal kapanır, uyarı tostu + oda listesi yenilenir | `"Bu oda artık mevcut değil veya kapandı."` |
| **Oda / Takım Dolu (`ROOM_FULL` / `TEAM_FULL`)** | Inline uyarı veya izleyici seçeneği | `"Oda/takım kapasitesi dolu. Yer açıldığında veya izleyici olarak katılabilirsin."` |
| **Geçersiz Kod** | Ana ekrandaki kod inputu altında inline hata | `"Oda kodu 6 karakter olmalıdır."` |
| **Çok Fazla Deneme (`RATE_LIMITED`)** | Modal içinde uyarı bandı, buton kısa süre disabled | `"Çok fazla deneme yaptın. Birkaç saniye sonra tekrar dene."` |

---

## 5. Ekran 4 — Bekleme Lobisi (`v0.3`)

### 5.1 Yerleşim İskeleti (Desktop >= 1280px)

```text
+------------------------------------------------------------------------------------+
| [← Çık] breakball. [v0.3] | Derbi Arena 🔒 [2v2]    [#A7K9P2] [🔗 Davet Kopyala]  |
+------------------------------------------------------------------------------------+
| +----------------------+ +----------------+ +----------------------+ +-----------+ |
| | [🟣 Renk ▾] Şimşekler✎| | İZLEYİCİLER (1)| | [🟠 Renk ▾] Kartallar✎| | SOHBET    | |
| |                  2/2 | |----------------| |                  1/2 | |-----------| |
| |----------------------| | • İzleyici_01  | |----------------------| | Sistem:   | |
| | 👑 Kaptan_99 (Sen)   | |   [→ A][→ B][✕]| | • Mert_TR            | | Saha Buz  | |
| | [Takım Değiştir][İzle]| |                | | [Takım Değiştir]     | | Arenası   | |
| | • Zeynep             | |                | |   [İzle] [✕]         | | seçildi.  | |
| | [Takım Değiştir]     | |                | | +------------------+ | |           | |
| |   [İzle] [✕]         | |                | | |    Boş Slot      | | | Kaptan:   | |
| |   +---------------+  | |                | | +------------------+ | | Hazır     | |
| |   | TAKIM RENGİ   |  | |                | |                      | | mıyız?    | |
| |   | ✓🟣 ⊘🟠 🔵 🔴 |  | |                | |                      | |-----------| |
| |   |  🟡 🩵 🩷 💜  |  | |                | |                      | | [Mesaj..] | |
| |   |  ⚪ 🟢 🟦 🟧  |  | |                | |                      | |           | |
| |   | Lila          |  | |                | |                      | |           | |
| |   +---------------+  | |                | |                      | |           | |
| | [ Bu Takımdasın ]    | | [ İzleyici Ol ]| | [ Takım Değiştir ]   | |           | |
| +----------------------+ +----------------+ +----------------------+ +-----------+ |
+------------------------------------------------------------------------------------+
| AYARLAR (Host): Format [1v1|●2v2|3v3] Süre [2|●3|5dk] Gol [●3|5|∞]                 |
|                 Saha [●Çim|Futsal|Buz]                         [ ▶ Maçı Başlat ]   |
+------------------------------------------------------------------------------------+
```

### 5.2 Üst Lobi Başlığı (`v0.3`)
- **Odadan Çık (`← Çık`)**: Tek tıkla ana ekrana döner.
- **Yalın Kompakt Marka + Sürüm**: Top ikonu olmadan **`breakball.`** (`18px`) + **`[v0.3]`** versiyon rozeti + dikey ayırıcı (`1px × 20px`).
- **Oda Bilgisi & Paylaşım**: Oda adı + şifre kilidi (`🔒`) + format rozeti (`2v2`) + `#KOD` kopyala + **Davet Linkini Kopyala**.

### 5.3 Belirgin Takım Rengi Seçici Akışı (`v0.3` Yenilendi)
- **Yetkili Tetikleyici (`canEdit === true`)**: Takım sütunu başlığının solunda küçük nokta yerine belirgin **`[ ● Renk ▾ ]`** kapsül butonu (`.color-picker-btn`) bulunur: `14px` canlı renk noktası + **`Renk`** metni + aşağı ok ikonu.
- **Yetkisiz Görünüm (`canEdit === false`)**: Salt okunur `14×14px` renk noktası gösterilir.
- **4×3 Renk Popover'ı (12 Renk)**:
  1. Tıklandığında başlığın altında `4×3` ızgarada **12 renk** açılır: `Lila`, `Mercan`, `Mavi`, `Kırmızı`, `Altın`, `Turkuaz`, `Pembe`, `Orkide`, `Beyaz`, `Deniz Yeşili`, `İndigo`, `Kehribar`.
  2. Mevcut seçili renk içte `#021007` **`✓`** ikonu ve beyaz dış halka ile işaretlenir.
  3. Karşı takımın seçtiği renk `opacity: 0.26`, `BanIcon` (`⊘`), `disabled` (`title="{Ad} — Diğer takım tarafından seçili"`).
  4. Seçim yapıldığında popover kapanır; tüm oyuncuların lobisi, skor tabelası ve Canvas kaleleri anında güncellenir.

### 5.4 Lobi Buton ve Aksiyon Metni Kuralları (`v0.3` Netleştirildi)
1. **Host Satır İçi Aksiyonları (`.host-actions` / `.mini-action-btn`)**:
   - **Aktif takımdaki oyuncu (`player.role === 'A'` veya `'B'`)**:
     - Rakip takıma taşıma butonu metni: **`Takım Değiştir`** (eski `→ B` / `→ A` yerine; hedef takım doluysa `disabled`, `title="${hedefTakımAdı} takımına geçir"`).
     - İzleyiciye alma butonu metni: **`İzle`** (eski kısaltılmış `İzl` kaldırıldı; `title="İzleyiciye al"`).
     - Kendisi dışındaki oyuncular için: **`✕`** (Kick onayı açar).
   - **İzleyici satırındaki oyuncu (`player.role === 'spectator'`)**:
     - **`→ A`** (`title="${teamAName} takımına ata"`) ve **`→ B`** (`title="${teamBName} takımına ata"`) + **`✕`** korunur.
   - **Taşma Koruması**: `.host-actions` kapsayıcısı `display: flex; flex-wrap: wrap; gap: 5px;` kullanır; `.mini-action-btn` `height: 24px; padding: 0 8px; white-space: nowrap; font-size: 11px;` ile metin kırpılmadan veya kart dışına taşmadan düzgün yerleşir.
2. **Takım Sütunu Alt Butonu (`.team-col-foot`)**:
   - Kullanıcı **aynı takımdaysa** (`myPlayer.role === team`): **`Bu Takımdasın`** (`disabled`)
   - Hedef takım **doluysa** (`team.length >= teamCapacity`): **`Takım Dolu`** (`disabled`)
   - Kullanıcı **karşı takımdaysa** (`A`'dayken `B` sütununda veya `B`'deyken `A` sütununda) ve hedef takım dolu değilse: **`Takım Değiştir`** (`enabled`, `title="Takım Değiştir · ${teamName}"`)
   - Kullanıcı **izleyicideyse** (veya rolsüzse) ve hedef takım dolu değilse: **`Katıl · ${teamName}`** (`enabled`, `title="Katıl · ${teamName}"`)
3. **Takım Adı Düzenleme (`2–18` karakter)**: Mevcut inline kalem (`✎`), `Enter`/`✓`, `Escape`/`✕` akışı korunur.

### 5.5 Alt Ayarlar Çubuğu: Saha Tipi Kontrolü (`v0.3` YENİ)
- **Host Görünümü**: `LobbySettingsFooter` içinde `Format`, `Süre`, `Gol` seçicilerinin yanında kompakt **`Saha`** `SegmentedControl` yer alır:
  - Seçenekler: **`Çim`** (`classic`, `title="Klasik Çim"`), **`Futsal`** (`futsal`, `title="Salon Futsal"`), **`Buz`** (`ice`, `title="Buz Arenası"`).
  - Değişiklik sunucuya canlı gönderilir, tüm lobi üyelerine anında yansır ve sohbete sistem mesajı düşer (ör. `"Saha tipi Buz Arenası olarak güncellendi."`).
- **Host Olmayan Oyuncu / İzleyici Görünümü**: Format, Süre ve Hedef rozetlerinin yanında salt okunur **`FieldTypeBadge`** görünür (ör. `[ 🔵 Saha: Buz Arenası ]`).
- **Maçı Başlat**: Solid `#00B444` + `#021007` metin, her iki takımda en az 1 oyuncu varken aktif.

---

## 6. Ekran 5 — Canlı Maç Ekranı & 2D Arena HUD (`v0.3`)

### 6.1 Yerleşim İskeleti (Tam Ekran `100vw × 100vh`)

```text
+------------------------------------------------------------------------------------+
|                       +---------------------------------+  [● 144 FPS | ● 24 ms]   |
|                       | [🟣 Şimşekler] 2  02:14  1 [Kartallar 🟠]    [🔊][⛶][☰]   |
|                       |           Hedef: 3 Gol          |                          |
|                       +---------------------------------+                          |
|                                                                                    |
|        +==================================================================+        |
|        |                                 |                                |        |
|     +--|          ●(oo) Kaptan           |                                |--+     |
|     |~~|            ••○                  |           ○ Top                |~~|     |
|     |~~|     (( belirgin halka ))     (  +  )                             |~~|     |
|     |~~|                                 |                 ●(oo) Mert     |~~|     |
|     +--|                                 |                    •••         |--+     |
|        |                                 |                                |        |
|        +==================================================================+        |
|                                                                                    |
|  +---------------------------+                                                     |
|  | ● Kaptan: Güzel pas!      |                         [İzleyici Modu] (varsa)     |
|  | [Enter ile sohbet yaz...] |                                                     |
|  +---------------------------+                                                     |
+------------------------------------------------------------------------------------+
```

### 6.2 HUD ve 2D Arena Yenilikleri (`v0.3`)
1. **Üst Orta Skor Tabelası**: Özel takım adları ve 12 renkten seçili takım renkleri, `MM:SS` kronometre, Altın Gol rozeti.
2. **Sağ Üst Yüksek-Hz FPS + Ping Kapsülü (`[ ● 144 FPS | ● 24 ms ]`)**:
   - Client render döngüsünde 60 FPS sınırı yoktur; sayaç tarayıcının gerçek `requestAnimationFrame` hızını (monitör VSync'ine göre `60`, `90`, `120`, `144`, `240 FPS`) ölçer ve `500 ms` aralıkla günceller.
   - `.perf-metric-fps` `min-width: 72px` (`tabular-nums`) ile 2 ve 3 basamaklı değerler arasında kayma yapmaz.
   - Renk eşikleri: FPS `>= 55` `#4ade80`, `40–54` `#fbbf24`, `< 40` `#f87171`; Ping `< 60 ms` `#4ade80`, `60–120 ms` `#fbbf24`, `> 120 ms` `#f87171`.
3. **3 Farklı Saha Görünümü (`classic` / `futsal` / `ice`)**:
   - Oda ayarındaki `fieldType` değerine göre Canvas statik katmanı ilgili tema paletini ve dokusunu çizer (**Klasik Çim**, **Salon Futsal** koyu parke, **Buz Arenası** koyu gece buz). Tüm sahalarda fizik birebir standarttır.
4. **+%5 Büyük Karakter (`playerRadius: 21`) & 2 Minik İfadeli Göz (`v0.3` YENİ)**:
   - Karakter yarıçapı `20 → 21` (+%5), vuruş erişimi `44 → 45` olur (kenar payı korunur).
   - Eski tek beyaz yön noktası kaldırılır; yerine karakterin bakış yönünü (`facingX`, `facingY`) takip eden **2 minik, canlı göz** (beyaz sklera + ince koyu çerçeve + bakış yönüne hizalı koyu gözbebeği + mikro parıltı) çizilir. Space basılıyken gözbebekleri hafifçe öne odaklanarak "şuta hazır" ifadesi verir.
5. **Daha Belirgin Space Vuruş Halkası (`v0.3` Güncellendi)**:
   - Karakter dış sınırına yakın kompakt form (`playerRadius + 1.8..4.5px`) korunur; opaklık, çizgi kalınlığı ve 3 katmanlı parlaklık (yumuşak dış hale + güçlü ana halka + yerel oyuncuda ince beyaz iç kıvılcım kenarı) belirgin biçimde artırılarak 3 saha tipinin hepsinde anında seçilir hale getirilir (`shadowBlur` kullanılmaz).
   - Şut anında (`kickTriggered`) daha tok bir genişleyen dalga (`alpha 0.78 → 0`, `165 ms`) çıkar.
6. **Esnek Kale Fileleri & Sesler**: v0.2 yay-kütle file salınımı, `bounce_net` ve yumuşak ıslık `dash` sesleri tüm 3 saha temasında korunur.

---

## 7. Ekran 6 — Maç Sonu Özeti: Gol / Asist / MVP & Hızlı Rövanş

Mevcut `v0.2` düzeni `#00B444` yeni ana vurgu paleti ve 12 takım rengiyle birebir korunur:
- **Kazanan Başlığı & Skor**: Özel takım adı + seçili takım rengi (`12` paletten), varsa `★ ALTIN GOLLE ZAFER ★`.
- **Gol / Asist / MVP Tablosu**: Altın `★ MVP` satır vurgusu, seçili takım renk göstergesi ve `tabular-nums` sütunlar.
- **Tek Tıkla Hızlı Rövanş Oylaması**:
  - Oy verilmemiş: Solid `#00B444` + `#021007` metin **`↻ Hızlı Rövanş (0/4)`**.
  - Oy verilmiş: `--accent-tint` + `--border-accent` + `#34e073` metin **`✓ Rövanş İstendi (1/4)`** + canlı onay ilerleme çubuğu.
  - Herkes onaylayınca aynı saha tipi, takımlar, renkler ve ayarlarla anında yeni maç başlar.
- **Alt Satır**: Host için **`← Lobiye Dön`** (`Secondary`) + herkes için **`Odadan Çık`** (`Ghost`).

---

## 8. Mikro Metin ve Dil Rehberi (Türkçe — `v0.3`)

- Kısa, doğrudan ve doğal Türkçe kullanılır; kısaltma (`İzl`) yerine tam anlaşılır eylem fiilleri (**`İzle`**, **`Takım Değiştir`**, **`Renk`**, **`Hızlı Maç`**) tercih edilir.
- Saha tipi etiketleri kartlarda tam ad (**`Klasik Çim`**, **`Salon Futsal`**, **`Buz Arenası`**), dar rozet/segmented alanlarında kısa ad (**`Çim`**, **`Futsal`**, **`Buz`**) ve `title` özniteliğinde tam ad ile gösterilir.
- Özel takım adlarıyla dinamik üretilen butonlarda Türkçe ek uyum hatası önlenir (`"Katıl · Şimşekler"`, karşı takımdaysa doğrudan `"Takım Değiştir"`).
