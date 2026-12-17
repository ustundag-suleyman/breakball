# breakball — Ekranlar ve Kullanıcı Akışları `v0.2`

Bu belge `breakball v0.2` kapsamındaki tüm ekranların düzenini, bileşenlerini, durumlarını (boş, yükleniyor, hata, sınır durumlar) ve uçtan uca kullanıcı yolculuklarını tanımlar.

---

## 1. Uçtan Uca Kullanıcı Akışı (`v0.2`)

```mermaid
flowchart TD
    A[Ana Ekran / · breakball v0.2] -->|localStorage'da nick var| B[Kimlik Hazır]
    A -->|Nick yok veya geçersiz| A1[Kullanıcı Adı Doğrulama]
    A1 --> B

    INV[Davet Linki /room/:code] -->|Nick yok| INV1[Hızlı Kullanıcı Adı Modalı]
    INV1 --> INV2{Oda Şifreli mi?}
    INV -->|Nick var| INV2

    B -->|Lobi Oluştur| M1[Lobi Oluştur Modalı]
    M1 -->|Oluşturuldu| L[Bekleme Lobisi · breakball v0.2]

    B -->|Kodla Katıl / Açık Odadan Seç| INV2
    INV2 -->|Evet| M2[Şifreli Odaya Giriş Modalı]
    M2 -->|Doğru Şifre| L
    M2 -->|Yanlış Şifre| M2
    INV2 -->|Hayır| L
    INV2 -->|Oda Bulunamadı / Dolu| ERR[Hata Bildirimi / Ana Ekran]

    L -->|Takım A / B / İzleyici Seçimi| L
    L -->|Takım Rengi 8 Palet + Takım Adı 2-18 kr| L
    L -->|Host: Ayar Güncelle / Kick / Ata| L
    L -->|Host: Maçı Başlat| G[Canlı Maç & 2D Arena HUD]
    L -->|Oyun Devam Ediyorsa Katılım| G

    G -->|Gol · Esnek File + Gol/Asist Kaydı| G1[Gol Kutlama Overlay + Geri Sayım]
    G1 -->|Gol Limitine Ulaşılmadı| G
    G1 -->|Gol Limitine Ulaşıldı| E[Maç Sonu: Gol/Asist/MVP & Rövanş]

    G -->|Süre Bitti + Eşitlik| G2[Altın Gol / Uzatma]
    G2 -->|İlk Gol| E
    G -->|Süre Bitti + Fark Var| E

    E -->|Hızlı Rövanş Oylaması: Tüm Oyuncular Onayladı| G
    E -->|Host: Lobiye Dön| L
    E -->|Odadan Çık| A
    L -->|Odadan Çık / Kick| A
```

---

## 2. Ekran 1 — Ana Ekran (Home / Landing)

### 2.1 Amaç
Kullanıcının hesap açmadan saniyeler içinde kullanıcı adını belirleyip yeni lobi kurması, 6 karakterli kodla katılması veya canlı açık odalardan birine girmesi.

### 2.2 Yerleşim İskeleti (Desktop >= 1024px)

```text
+----------------------------------------------------------------------------------+
|  ● breakball [v0.2]                         [ ● Bağlı · 18 ms ]   [ 🔊 Ses ]     |
+----------------------------------------------------------------------------------+
|                                                                                  |
|  +-------------------------------+   +----------------------------------------+  |
|  | OYUNCU KİMLİĞİ                |   | AÇIK ODALAR (4)     [Tümü] [Bekliyor]  |  |
|  |                               |   |                                        |  |
|  | Kullanıcı Adı                 |   | +------------------------------------+ |  |
|  | [ Kaptan_99                 ] |   | | Gece Maçı #1    [2v2]  3/4  ● Bekl | |  |
|  | 2–16 karakter, kaydedildi ✓   |   | |                             [Katıl]| |  |
|  |                               |   | +------------------------------------+ |  |
|  | [     + Lobi Oluştur        ] |   | | Derbi Arena 🔒  [3v3]  5/6  ● Bekl | |  |
|  |                               |   | |                             [Katıl]| |  |
|  | ---------- veya ------------- |   | +------------------------------------+ |  |
|  |                               |   | | 1v1 Kapışma     [1v1]  2/2  ● Oyun | |  |
|  | Oda Kodu ile Katıl            |   | |                             [İzle] | |  |
|  | [ A7K9P2          ] [ Katıl ] |   | +------------------------------------+ |  |
|  +-------------------------------+   +----------------------------------------+  |
|                                                                                  |
+----------------------------------------------------------------------------------+
| KONTROLLER: [WASD]/[↑↓←→] Hareket · [Space]/[Sol Tık] Vuruş ·                    |
|             [Shift]/[B]/[Sağ Tık] Atılma (3 şarj/5sn) · [Orta Tık] Atılma+Vuruş  |
+----------------------------------------------------------------------------------+
```

### 2.3 Bileşen Detayları ve Kurallar
- **Üst Bar (`64px` yükseklik)**:
  - Sol: `#59B300` top ikonu + **`breakball`** wordmark (`Space Grotesk 700`) + hemen sağında kompakt **`v0.2`** versiyon rozeti (`APP_VERSION` tek sabitinden okunur).
  - Sağ: Sunucu bağlantı durumu rozeti (`Bağlı` `#4ade80` / `Bağlanıyor...` `#fbbf24` / `Çevrimdışı` `#f87171`) + global ses aç/kapa ikonu.
- **Sol Panel — Oyuncu Kimliği & Hızlı Aksiyon (`360–380px`, `--bg-surface`, `radius-lg`)**:
  - **Kullanıcı Adı Inputu**: `localStorage` (`breakball_nickname`) kalıcı, `2–16` karakter doğrulaması.
  - **Lobi Oluştur** (`Primary`, `#59B300` arka plan + `#081105` metin, `lg`, tam genişlik): Lobi Oluştur Modalını açar.
  - **Oda Kodu ile Katıl**: 6 karakterli monospace input (`placeholder="A7K9P2"`) + `Secondary` **Katıl** butonu. Yapıştırılan `/room/A7K9P2` linkinden 6 karakteri otomatik ayıklar.
- **Sağ Panel — Açık Odalar Listesi**:
  - Başlıkta canlı oda sayısı (`Açık Odalar · 4`) ve hızlı filtre pilleri (`Tümü`, `Bekliyor`, `Şifresiz`).
  - Satırlarda oda adı, şifre kilidi (`🔒`), kod (`#A7K9P2`), format (`1v1`/`2v2`/`3v3`), kapasite (`2/4`, `tabular-nums`), durum (`Bekliyor`/`Oyunda`) ve **Katıl** / **İzle** aksiyonu.
  - Boş, Yükleniyor (4 shimmer satır) ve Hata (`Tekrar Dene`) durumları tam destekli.
- **Alt Sabit Kontrol Özeti Çubuğu (`56px`, `--bg-surface`)**:
  - 4 kontrol grubu: **Hareket** (`WASD`/`↑↓←→`), **Vuruş** (`Space`/`Sol Tık`), **Atılma (3 şarj · 5 sn)** (`Shift`/`B`/`Sağ Tık`), **Atılma + Vuruş** (`Orta Tık`).

### 2.4 Doğrudan Davet Linki Akışı (`/room/:code`)
- `localStorage`'da geçerli kullanıcı adı varsa doğrudan katılır (şifreliyse Şifreli Odaya Giriş Modalı açılır); yoksa `"Odaya Katıl (#A7K9P2)"` hızlı kullanıcı adı modalı açılır.

---

## 3. Ekran 2 — Lobi Oluştur Modalı

### 3.1 Yerleşim İskeleti (`md` modal, `480px`)

```text
+--------------------------------------------------+
| Lobi Oluştur                                 [X] |
+--------------------------------------------------+
| Oda Adı *                                        |
| [ Gece Stadyumu #1                             ] |
|                                                  |
| Maç Formatı                                      |
| [   1v1   ]  [ ● 2v2 (Önerilen) ]  [   3v3   ]   |
|  Küçük saha       Orta saha         Geniş saha   |
|                                                  |
| Maç Süresi                                       |
| [  2 dk   ]  [ ● 3 dk           ]  [  5 dk   ]   |
|                                                  |
| Gol Limiti                                       |
| [ ● 3 Gol ]  [     5 Gol        ]  [ Limitsiz]   |
|                                                  |
| Oda Şifresi                        (İsteğe bağlı)|
| [ ••••••••                                  👁 ] |
| Boş bırakırsan oda herkese açık listelenir.      |
+--------------------------------------------------+
|                        [ İptal ] [ Lobi Oluştur ]|
+--------------------------------------------------+
```

### 3.2 Varsayılanlar ve Doğrulama
- **Oda Adı**: Zorunlu (`2–32` karakter).
- **Maç Formatı**: `1v1` / `2v2` (varsayılan) / `3v3`. Seçili segment `#59B300` arka plan + `#081105` koyu metin.
- **Maç Süresi**: `2 dk` (`120`) / `3 dk` (`180`, varsayılan) / `5 dk` (`300`).
- **Gol Limiti**: `3` (varsayılan) / `5` / `Limitsiz` (`0`).
- **Oda Şifresi**: İsteğe bağlı (`0` veya `1–32` karakter).
- Yeni oluşturulan odada varsayılan takımlar: **Takım A** (`violet` — Lila) ve **Takım B** (`orange` — Mercan).

---

## 4. Ekran 3 — Şifreli Odaya Giriş Modalı ve Katılım Hataları

### 4.1 Yerleşim İskeleti (`sm` modal, `400px`)

```text
+------------------------------------------+
| 🔒 Şifreli Odaya Katıl               [X] |
+------------------------------------------+
| Derbi Arena         [3v3]  #A7K9P2       |
|                                          |
| Oda Şifresi                              |
| [ ••••••••••                        👁 ] |
| ! Şifre hatalı, lütfen tekrar dene.      |
+------------------------------------------+
|                 [ İptal ] [ Odaya Gir ]  |
+------------------------------------------+
```

### 4.2 Hata Durumları Matrisi

| Hata Kodu / Senaryo | Görünüm | Kullanıcı Mesajı ve Kurtarma |
| :--- | :--- | :--- |
| **Yanlış Şifre (`INVALID_PASSWORD`)** | Modal açık kalır, input kırmızı kenarlık + `240ms` hafif sallanma, metin seçilir | `"Şifre hatalı, lütfen tekrar dene."` |
| **Oda Bulunamadı (`ROOM_NOT_FOUND`)** | Modal kapanır, uyarı tostu + oda listesi yenilenir | `"Bu oda artık mevcut değil veya kapandı."` |
| **Oda / Takım Dolu (`ROOM_FULL` / `TEAM_FULL`)** | Inline uyarı veya izleyici seçeneği | `"Oda/takım kapasitesi dolu. Yer açıldığında veya izleyici olarak katılabilirsin."` |
| **Geçersiz Kod** | Ana ekrandaki kod inputu altında inline hata | `"Oda kodu 6 karakter olmalıdır."` |
| **Çok Fazla Deneme (`RATE_LIMITED`)** | Modal içinde uyarı bandı, buton kısa süre disabled | `"Çok fazla deneme yaptın. Birkaç saniye sonra tekrar dene."` |

---

## 5. Ekran 4 — Bekleme Lobisi (`v0.2`: Versiyon Rozeti + Takım Rengi + Takım Adı)

### 5.1 Yerleşim İskeleti (Desktop >= 1280px)

```text
+----------------------------------------------------------------------------------+
| [← Çık]  ● breakball [v0.2] | Derbi Arena 🔒 [2v2]  [#A7K9P2] [🔗 Davet Kopyala] |
+----------------------------------------------------------------------------------+
| +--------------------+  +----------------+  +--------------------+  +----------+ |
| | 🟣 Şimşekler ✎ 2/2 |  | İZLEYİCİLER (1)|  | 🟠 Kartallar ✎ 1/2 |  | SOHBET   | |
| |--------------------|  |----------------|  |--------------------|  |----------| |
| | 👑 Kaptan_99 (Sen) |  | • İzleyici_01  |  | • Mert_TR          |  | Sistem:  | |
| |       [→ B][İzl]   |  |   [← A][B →][✕]|  |      [← A][İzl][✕] |  | Şimşekler| |
| | • Zeynep           |  |                |  |                    |  | rengi    | |
| |    [→ B][İzl][✕]   |  |                |  | +----------------+ |  | değişti. | |
| |                    |  |                |  | |   Boş Slot     | |  |          | |
| |   +-------------+  |  |                |  | +----------------+ |  | Kaptan:  | |
| |   | TAKIM RENGİ |  |  |                |  |                    |  | Hazır    | |
| |   | ✓🟣 ⊘🟠 🔵 🔴|  |  |                |  |                    |  | mıyız?   | |
| |   |  🟡 🩵 🩷 💜 |  |  |                |  |                    |  |----------| |
| |   | Lila        |  |  |                |  |                    |  | [Mesaj..]| |
| |   +-------------+  |  |                |  |                    |  |          | |
| | [ Takım Dolu ]     |  | [ İzleyici Ol ]|  | [Katıl · Kartallar]|  |          | |
| +--------------------+  +----------------+  +--------------------+  +----------+ |
+----------------------------------------------------------------------------------+
| MAÇ AYARLARI (Host): Format [1v1|●2v2|3v3]  Süre [2|●3|5dk]  Gol [●3|5|∞]        |
|                                                           [ ▶ Maçı Başlat ]      |
+----------------------------------------------------------------------------------+
```

### 5.2 Üst Lobi Başlığı (`v0.2`)
- **Odadan Çık (`← Çık`)**: Tek tıkla ana ekrana döner.
- **Kompakt Marka + Sürüm**: `● breakball` (`18px`) + **`[v0.2]`** versiyon rozeti + ince dikey ayırıcı (`1px × 20px` `--border-default`).
- **Oda Bilgisi**: Oda adı + şifreliyse kilit ikonu (`🔒`) + format rozeti (`2v2`).
- **Paylaşım**: 6 karakterli oda kodu kapsülü (`#A7K9P2`, tıkla-kopyala) + **Davet Linkini Kopyala** (`2000 ms` boyunca `"Kopyalandı ✓"`).

### 5.3 Takım Rengi Seçimi Akışı (`v0.2`)
- **Konum**: Takım A ve Takım B sütun başlıklarının en solunda `24×24px` dairesel renk swatch tetikleyicisi.
- **Yetki**:
  - **Host**: Her iki takımın rengini de değiştirebilir.
  - **Host olmayan oyuncular**: Sunucu politikasına göre kendi bulundukları takımın rengini düzenleyebilir (ya da yalnızca Host yetkili kılınmışsa salt okunur renk noktası olarak görünür; `canEditTeam` yetki bayrağı ile yönetilir).
  - **İzleyiciler**: Her zaman salt okunur renk noktası görür.
- **Swatch Popover Etkileşimi**:
  1. Renk noktasına tıklandığında başlığın hemen altında `4×2` düzeninde **8 hazır renk** açılır (`violet`, `orange`, `blue`, `crimson`, `gold`, `cyan`, `pink`, `magenta`).
  2. Mevcut seçili renk `✓` işareti ve beyaz dış halka ile belirtilir.
  3. **Çakışma Koruması**: Karşı takımın seçtiği renk `opacity: 0.28`, çapraz/kilit simgesi (`⊘`) ve `disabled` durumdadır (`title="Diğer takım tarafından seçili"`). Tıklanamaz ve sunucu tarafında da reddedilir.
  4. Geçerli bir renge tıklandığında popover kapanır; sütun üst şeridi (`3px`), oyuncu mini diskleri, Katıl butonu ve tüm bağlı oyuncuların ekranı anında güncellenir.

### 5.4 Takım İsmi Düzenleme Akışı (`v0.2`)
- **Okuma Hali**: Sütun başlığında renk noktasının yanında takım adı (varsayılan `"Takım A"` / `"Takım B"`, uzun adlar `text-overflow: ellipsis` ile kırpılır, `title` tam adı gösterir) + yetkili kullanıcılar için yanında zarif kalem (`✎`) ikonu.
- **Düzenleme Hali**: Takım adına veya `✎` ikonuna tıklandığında metin satır içi (inline) `<input>` alanına dönüşür (`maxLength: 18`), yanında `✓` (Kaydet) ve `✕` (İptal) butonları belirir.
- **Doğrulama ve Kısayollar**:
  - `2–18` karakter (baştaki/sondaki boşluklar kırpılır).
  - `Enter` veya `✓`: Kaydeder ve sunucuya gönderir.
  - `Escape` veya `✕`: Değişikliği iptal edip önceki ada döner.
  - Geçersiz girişte (ör. 1 karakter veya boş) kırmızı çerçeve + `"Takım adı 2–18 karakter olmalıdır."` mikro uyarısı görünür.
- **Tutarlı Kullanım**: Kaydedilen özel takım adları ve renkleri **Lobi sütunu**, **Katıl butonu** (`"Katıl · {TakımAdı}"` — Türkçe ek uyumu hatası olmadan), **Maç içi skor tabelası**, **Gol kutlama bannerı**, **Saha kaleleri/oyuncuları** ve **Maç sonu özeti + MVP tablosunda** birebir kullanılır.

### 5.5 Kadro, Host Kontrolleri ve Lobi Sohbeti
- **Oyuncu Kartı**: Seçili takım renginde `12px` mini disk + kullanıcı adı + `(Sen)` etiketi + Host için altın taç (`👑`). Host diğer satırlarda hızlı **Takıma Ata** (`A`/`B`/`İzl`) ve popover onaylı **Kick (`✕`)** görür.
- **Alt Ayarlar & Maçı Başlat**: Host format (`1v1`/`2v2`/`3v3`), süre (`2`/`3`/`5 dk`) ve gol limitini (`3`/`5`/`Limitsiz`) canlı günceller. **Maçı Başlat** (`Primary`, `#59B300`, `lg`) her iki takımda en az 1 oyuncu olduğunda aktif olur.
- **Lobi Sohbeti**: Sağ sütun (`300–320px`), takım renkli noktalı oyuncu mesajları + italik sistem bildirimleri (takım adı/renk değişikliği, katılım, host devri), `200` karakter sınırı ve spam koruması.

---

## 6. Ekran 5 — Canlı Maç Ekranı & 2D Arena HUD (`v0.2`)

### 6.1 Yerleşim İskeleti (Tam Ekran `100vw × 100vh`)

```text
+----------------------------------------------------------------------------------+
|                       +---------------------------------+  [● 60 FPS | ● 24 ms]  |
|                       | [🟣 Şimşekler] 2  02:14  1 [Kartallar 🟠]   [🔊][⛶][☰]  |
|                       |           Hedef: 3 Gol          |                        |
|                       +---------------------------------+                        |
|                                                                                  |
|        +================================================================+        |
|        |                               |                                |        |
|     +--|          ● Kaptan             |                                |--+     |
|     |~~|            ••○                |           ○ Top                |~~|     |
|     |~~|          (sıkı halka)      (  +  )                             |~~|     |
|     |~~|                               |                  ● Mert        |~~|     |
|     +--|                               |                    •••         |--+     |
|        |                               |                                |        |
|        +================================================================+        |
|                                                                                  |
|  +---------------------------+                                                   |
|  | ● Kaptan: Güzel pas!      |                       [İzleyici Modu] (varsa)     |
|  | [Enter ile sohbet yaz...] |                                                   |
|  +---------------------------+                                                   |
+----------------------------------------------------------------------------------+
```

### 6.2 HUD Bileşenleri (`v0.2` Güncellemeleri)
1. **Üst Orta Skor Tabelası (Floating Glass Capsule)**:
   - Konum: `top: 16px`, yatayda ortalanmış, `--bg-glass` + `blur(12px)`, `radius-xl`.
   - **Sol Blok**: `4px` dikey **Takım A seçili rengi** şeridi + **Takım A özel adı** (`max-width: 120px`, `ellipsis`) + büyük `Score HUD` rakamı (`28px`).
   - **Orta Blok**: `MM:SS` kronometre (`tabular-nums`, son `10 sn` amber `#fbbf24`); uzatmada `+MM:SS` ve altında **`★ ALTIN GOL — İLK GOL KAZANIR`** rozeti.
   - **Sağ Blok**: Büyük `Score HUD` rakamı + **Takım B özel adı** (`max-width: 120px`, `ellipsis`) + `4px` dikey **Takım B seçili rengi** şeridi.
   - Alt mikro satır: `Hedef: 3 Gol` (veya `Limitsiz`).
2. **Sağ Üst Yardımcı Kontroller (`top: 16px; right: 16px`)**:
   - **Birleşik Canlı FPS + Ping Kapsülü (`v0.2`)**:
     - Görünüm: `[ ● 60 FPS | ● 24 ms ]` — tek kompakt glass kapsül (`height: 36px`), `tabular-nums`, sabit genişlikli metrik bölmeleri (sayı değişirken kayma yapmaz).
     - **FPS Renk Eşikleri**: `>= 55` yeşil (`#4ade80`), `40–54` sarı (`#fbbf24`), `< 40` kırmızı (`#f87171`).
     - **Ping Renk Eşikleri**: `< 60 ms` yeşil (`#4ade80`), `60–120 ms` sarı (`#fbbf24`), `> 120 ms` kırmızı (`#f87171`).
   - **Ses Aç/Kapa (`36×36px`, `M`)**, **Tam Ekran (`36×36px`, `F`)**, **Menü (`36×36px`, `Esc`)**.
3. **Sol Alt Maç İçi Sohbet (`bottom: 16px; left: 16px`, `max-width: 320px`)**:
   - Pasifken `pointer-events: none`, son 5 mesaj (7 sn sonra opaklık `0.35`). `Enter`/`T` ile açılır, yazarken oyun girdileri durdurulur. Oyuncu mesaj noktaları takımın güncel özel rengini taşır.
4. **2D Arena Canvas Elemanları (`v0.2` Yenilikleri)**:
   - **Yeşil Gece Stadyumu Çimi**: `#152814` / `#1a3118` şeritler ve `#59B300` tonlu hafif köşe projektör ambiyansı.
   - **Esnek Kale Fileleri**: Sol kale Takım A renginde, sağ kale Takım B renginde çizilir. Top fileye çarptığında veya gol olduğunda temas noktası etrafındaki ağ düğümleri dışa doğru esneyip dalgalanır ve `bounce_net` kumaş/ip hışırtı sesi çalar.
   - **Yenilenmiş Vuruş Halkası (Space / Sol Tık)**: Büyük `kickRange` halkası yerine karakterin dış sınırının hemen etrafında (`playerRadius + 2..4px`) yumuşak, yarı saydam, `shadowBlur` kullanmayan 60+ FPS dostu ince vurgu halkası; vuruş anında karakterden dışa kısa ve zarif bir şut dalgası yayılır.
   - **Oyuncu Diski & 3 Dash Noktası**: Seçili takım renginde disk, yerel oyuncu için `#59B300`/`#7ce01b` kimlik vurgusu, üstte isim, altta 3 adet 5 saniyelik kademeli dolan dash şarj noktası.
5. **Gol Kutlama Overlay'i ve Santra Geri Sayımı**:
   - Gol atan takımın güncel özel renginde banner: **`GOL!`** (veya **`KENDİ KALESİNE!`**), altında **`{GolcüAdı} · {TakımAdı}`** (asist varsa ikinci mikro satır: `Asist: {AsistçiAdı}`) ve güncellenen skor (`2 — 1`).
   - Ardından santra geri sayımı: **`3` → `2` → `1` → `BAŞLA!`**.
6. **İzleyici Modu & Bağlantı Kesintisi**: Sağ altta `👁 İzleyici Modu` rozeti; bağlantı koparsa üst ortada `"Bağlantı koptu, yeniden bağlanılıyor..."` bandı.

---

## 7. Ekran 6 — Maç Sonu Özeti: Gol / Asist / MVP & Hızlı Rövanş (`v0.2`)

### 7.1 Yerleşim İskeleti (`lg` glass modal, `580px`, arka planda bulanık saha)

```text
+------------------------------------------------------------------+
|                  ★ ALTIN GOLLE ZAFER ★  (varsa)                  |
|                      ŞİMŞEKLER KAZANDI                           |
|                                                                  |
|            [🟣 Şimşekler]  3  —  2  [Kartallar 🟠]               |
|                       Maç Süresi: 03:18                          |
|                                                                  |
|  MAÇ İSTATİSTİKLERİ                                              |
|  +------------------------------------------------------------+  |
|  | OYUNCU                     TAKIM             GOL    ASİST  |  |
|  |------------------------------------------------------------|  |
|  |▍🟣 Kaptan_99  [★ MVP]      Şimşekler          2       1    |  |
|  | 🟣 Zeynep                  Şimşekler          1       1    |  |
|  | 🟠 Mert_TR                 Kartallar          2       0    |  |
|  | 🟠 Deniz                   Kartallar          0       1    |  |
|  +------------------------------------------------------------+  |
|                                                                  |
|  [  ↻ Hızlı Rövanş (1/4)  ]  ← Oy verilince: [✓ Rövanş İstendi (2/4)]
|     Tüm aktif oyuncular onayladığında maç anında yeniden başlar  |
|                                                                  |
|            [ ← Lobiye Dön (Host) ]     [ Odadan Çık ]            |
+------------------------------------------------------------------+
```

### 7.2 İstatistik Tablosu (Gol / Asist / MVP) Kuralları
- **Sütunlar**: `Oyuncu` (takım rengi `10px` noktası + kullanıcı adı + MVP ise altın `★ MVP` rozeti) | `Takım` (özel takım adı, `ellipsis`) | `Gol` (`tabular-nums`) | `Asist` (`tabular-nums`).
- **MVP Vurgusu**: Sunucu tarafından belirlenen MVP oyuncusunun satırı en üstte (veya belirgin altın vurguyla) yer alır: hafif altın arka plan (`rgba(251, 191, 36, 0.09)`), sol kenarda `3px` `#fbbf24` şerit ve adın hemen yanında **`★ MVP`** rozeti.
- **Eşitlik / Sıfır İstatistik**: Hiç gol/asist yoksa tüm değerler `0` (`--text-muted`) görünür; sunucu `mvpPlayerId: null` döndürürse MVP rozeti gizlenir.
- **Tutarlı Renk ve İsim**: Kazanan başlığı (`"{TakımAdı} KAZANDI"`), kart üst parıltı şeridi (`3px`), skor satırı ve tablo noktaları daima lobide seçilen özel takım adı ve rengini kullanır.

### 7.3 Tek Tıkla Hızlı Rövanş Oylaması Akışı (`v0.2`)
- **Birincil Aksiyon — Hızlı Rövanş Butonu (`lg`, tam genişlik veya geniş ana CTA)**:
  - **Oy Verilmemiş Hali**: Solid `#59B300` (`Primary`) + `#081105` koyu metin: **`↻ Hızlı Rövanş (0/4)`** (payda = aktif oyuncu sayısı; `1v1` için `2`, `2v2` için `4`, `3v3` için `6` veya odadaki aktif takım oyuncusu sayısı).
  - **Oy Verilmiş Hali**: Tek tıkla anında **`Primary Voted`** durumuna geçer (`--accent-tint` arka plan, `1px solid --border-accent`, `#7ce01b` metin): **`✓ Rövanş İstendi (1/4)`**. Altında ince ilerleme çubuğu (onay oranı `voted / total`) ve `"Diğer oyuncuların onayı bekleniyor..."` mikro metni görünür.
  - **Herkes Onayladığında (`voted === total`)**: Kısa `300 ms` **`✓ Rövanş Başlıyor!`** parıltısının ardından bekleme lobisine uğramadan aynı takımlar, renkler ve ayarlarla **anında yeni maç santra geri sayımına** geçilir.
  - **Oyuncu Ayrılması (Edge Case)**: Oylama sırasında bir oyuncu odadan ayrılırsa payda canlı güncellenir; bir takım boş kalırsa Hızlı Rövanş devre dışı kalır ve `"Rövanş için her iki takımda en az 1 oyuncu gerekli"` bilgisi gösterilir.
  - **İzleyici Görünümü**: İzleyiciler oy kullanamaz; buton yerine salt okunur durum kapsülü görürler (`"Hızlı Rövanş Oylaması: 1/4"`).
- **İkincil Aksiyonlar (Alt Satır)**:
  - **Lobiye Dön** (`Secondary`): Yalnızca **Host** görür; tüm oyuncuları kadro/ayar değişikliği için Bekleme Lobisine döndürür.
  - **Odadan Çık** (`Ghost`, hover'da kırmızı vurgu): Herkes görür; odadan ayrılıp Ana Ekrana döner.

---

## 8. Mikro Metin ve Dil Rehberi (Türkçe)

- Tüm arayüz metinleri kısa, doğrudan ve doğal Türkçe kullanılır (`"Lobi Oluştur"`, `"Hızlı Rövanş"`, `"Lobiye Dön"`, `"Takım Rengi"`).
- Özel takım adlarıyla dinamik üretilen metinlerde Türkçe ünlü uyumu/ek hatası riskini önlemek için ek eklemek yerine nötr kalıplar kullanılır (ör. `"Şimşekler'e Katıl"` yerine **`"Katıl · Şimşekler"`**, `"Şimşekler KAZANDI"`).
- Hata mesajları daima **ne olduğunu + ne yapılacağını** tek cümlede belirtir.
