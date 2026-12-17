# breakball — Ekranlar ve Kullanıcı Akışları

Bu belge tüm ekranların düzenini, bileşenlerini, durumlarını (boş, yükleniyor, hata, sınır durumlar) ve uçtan uca kullanıcı yolculuklarını tanımlar.

---

## 1. Uçtan Uca Kullanıcı Akışı

```mermaid
flowchart TD
    A[Ana Ekran /] -->|localStorage'da nick var| B[Kimlik Hazır]
    A -->|Nick yok veya geçersiz| A1[Kullanıcı Adı Doğrulama]
    A1 --> B

    INV[Davet Linki /room/:code] -->|Nick yok| INV1[Hızlı Kullanıcı Adı Modalı]
    INV1 --> INV2{Oda Şifreli mi?}
    INV -->|Nick var| INV2

    B -->|Lobi Oluştur| M1[Lobi Oluştur Modalı]
    M1 -->|Oluşturuldu| L[Bekleme Lobisi]

    B -->|Kodla Katıl / Açık Odadan Seç| INV2
    INV2 -->|Evet| M2[Şifreli Odaya Giriş Modalı]
    M2 -->|Doğru Şifre| L
    M2 -->|Yanlış Şifre| M2
    INV2 -->|Hayır| L
    INV2 -->|Oda Bulunamadı / Dolu| ERR[Hata Bildirimi / Ana Ekran]

    L -->|Takım A / B / İzleyici Seçimi| L
    L -->|Host: Ayar Güncelle / Kick / Ata| L
    L -->|Host: Maçı Başlat| G[Canlı Maç & 2D Arena HUD]
    L -->|Oyun Devam Ediyorsa Katılım| G

    G -->|Gol| G1[Gol Kutlama Overlay + 2-3 sn Geri Sayım]
    G1 -->|Gol Limitine Ulaşılmadı| G
    G1 -->|Gol Limitine Ulaşıldı| E[Maç Sonu Özet Ekranı]

    G -->|Süre Bitti + Eşitlik| G2[Altın Gol / Uzatma]
    G2 -->|İlk Gol| E
    G -->|Süre Bitti + Fark Var| E

    E -->|Tekrar Oyna| L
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
|  ● breakball                              [ ● Bağlı · 18 ms ]   [ 🔊 Ses ]       |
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
  - Sol: Geometrik top/saha ikonu + **`breakball`** wordmark (küçük harf, `Space Grotesk 700`, `letter-spacing: -0.03em`, neon lime vurgu noktası).
  - Sağ: Sunucu bağlantı durumu rozeti (`Bağlı` yeşil nokta / `Bağlanıyor...` amber / `Çevrimdışı` kırmızı) + global ses aç/kapa ikonu.
- **Sol Panel — Oyuncu Kimliği & Hızlı Aksiyon (`360–380px` sabit genişlik, `--bg-surface`, `radius-lg`)**:
  - **Kullanıcı Adı Inputu**:
    - `localStorage` (`breakball_nickname`) üzerinden otomatik doldurulur.
    - Doğrulama: Baştaki/sondaki boşluk kırpılır; uzunluk `2–16` karakter; izin verilenler: harf (Türkçe dahil), rakam, `_`, `-` ve kelimeler arası tek boşluk (Backend `shared/` kuralıyla birebir hizalanır).
    - Geçersizse Lobi Oluştur / Katıl tıklandığında input odaklanır, kırmızı hata mesajı görünür.
  - **Lobi Oluştur** (`Primary`, `lg`, tam genişlik): Lobi Oluştur Modalını açar.
  - **Oda Kodu ile Katıl**: 6 karakterli monospace input (`placeholder="A7K9P2"`) + sağında `Secondary` **Katıl** butonu. Kullanıcı tam davet linki (`.../room/A7K9P2`) yapıştırırsa son 6 karakter otomatik ayıklanır.
- **Sağ Panel — Açık Odalar Listesi (esnek genişlik, max yükseklikte dahili kaydırma)**:
  - Başlıkta canlı oda sayısı rozeti (`Açık Odalar · 4`) ve hızlı filtre pilleri (`Tümü`, `Bekliyor`, `Şifresiz`).
  - Her satır:
    - Sol: Oda adı (`font-weight: 600`), şifreliyse yanında kilit ikonu (`🔒`), altında ufak oda kodu (`#A7K9P2`).
    - Orta: Format rozeti (`1v1` / `2v2` / `3v3`), oyuncu kapasitesi (`2/4`, `tabular-nums`), durum rozeti (`Bekliyor` yeşil / `Oyunda` amber).
    - Sağ: Aksiyon butonu — yer varsa **Katıl**, maç devam ediyorsa veya takım slotları doluysa **İzle** (veya Backend politikasına göre **Katıl**).
  - **Durumlar**: Boş liste (CTA'lı empty state), ilk bağlantı yükleme iskeleti (4 shimmer satır), sunucu erişim hatası (`Tekrar Dene`).
- **Alt Sabit Kontrol Özeti Çubuğu (`56px`, `--bg-surface`, üstte `1px solid --border-subtle`)**:
  - 4 net kontrol grubu, `<kbd>` tuş başlıkları + sade fare ikonu ile:
    1. **Hareket**: `W` `A` `S` `D` / `↑` `↓` `←` `→`
    2. **Vuruş (Basılı Tut)**: `Space` / `Sol Tık`
    3. **Atılma (3 şarj · 5 sn)**: `Shift` / `B` / `Sağ Tık`
    4. **Atılma + Vuruş**: `Orta Tık`

### 2.4 Doğrudan Davet Linki Akışı (`/room/:code`)
- Kullanıcı doğrudan `/room/A7K9P2` adresini açtığında:
  - `localStorage`'da geçerli kullanıcı adı **varsa**: Doğrudan odaya katılım isteği gönderilir (şifreliyse Şifreli Odaya Giriş Modalı açılır).
  - Kullanıcı adı **yoksa**: Küçük bir `"Odaya Katıl (#A7K9P2)"` kartında yalnızca Kullanıcı Adı sorulur ve **Devam Et** ile aynı akış sürer.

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

### 3.2 Varsayılanlar ve Doğrulama (`shared/VALIDATION` ile hizalı)
- **Oda Adı**: Zorunlu (`2–32` karakter). Boş bırakılıp gönderilirse inline hata: `"Oda adı en az 2 karakter olmalıdır."`
- **Maç Formatı**: `1v1` / `2v2` (varsayılan) / `3v3`. Seçili seçeneğin altında 1 satırlık kapasite/saha ipucu (`"Takım başına 2 oyuncu · Orta boyutlu saha"`).
- **Maç Süresi**: `2 dk` (`120`) / `3 dk` (`180`, varsayılan) / `5 dk` (`300`).
- **Gol Limiti**: `3` (varsayılan) / `5` / `Limitsiz` (`0`).
- **Oda Şifresi**: İsteğe bağlı (`0` veya `1–32` karakter), göster/gizle butonu.
- **Gönderim**: Tıklandığında buton `"Oluşturuluyor..."` durumuna geçer, çift tıklama engellenir. Başarıda doğrudan Bekleme Lobisine (`/room/:code`) yönlendirilir.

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
| **Yanlış Şifre (`INVALID_PASSWORD`)** | Modal açık kalır, input kırmızı kenarlık + `240ms` hafif yatay sallanma (`reduced-motion` hariç), metin seçilir | `"Şifre hatalı, lütfen tekrar dene."` |
| **Oda Bulunamadı (`ROOM_NOT_FOUND`)** | Modal kapanır, kırmızı/uyarı tost + oda listesi yenilenir | `"Bu oda artık mevcut değil veya kapandı."` |
| **Oda / Takım Dolu (`ROOM_FULL` / `TEAM_FULL`)** | Inline uyarı veya izleyici seçeneği | `"Oda/takım kapasitesi dolu. Yer açıldığında veya izleyici olarak katılabilirsin."` |
| **Geçersiz Kod** | Ana ekrandaki kod inputu altında inline hata | `"Oda kodu 6 karakter olmalıdır."` |
| **Çok Fazla Deneme (`RATE_LIMITED`)** | Modal içinde uyarı bandı, buton kısa süre disabled | `"Çok fazla deneme yaptın. Birkaç saniye sonra tekrar dene."` |

---

## 5. Ekran 4 — Bekleme Lobisi (Waiting Lobby)

### 5.1 Yerleşim İskeleti (Desktop >= 1280px)

```text
+----------------------------------------------------------------------------------+
| [← Çık]  Derbi Arena 🔒  [2v2]    Kod: [#A7K9P2]  [🔗 Davet Linkini Kopyala]     |
+----------------------------------------------------------------------------------+
| +--------------------+  +----------------+  +--------------------+  +----------+ |
| | TAKIM A (Lila) 2/2 |  | İZLEYİCİLER (1)|  | TAKIM B (Mercan)1/2|  | SOHBET   | |
| |--------------------|  |----------------|  |--------------------|  |----------| |
| | 👑 Kaptan_99 (Sen) |  | • İzleyici_01  |  | • Mert_TR          |  | Sistem:  | |
| |       [→ B][İzl]   |  |   [← A][B →][✕]|  |      [← A][İzl][✕] |  | Mert     | |
| | • Zeynep           |  |                |  |                    |  | katıldı. | |
| |    [→ B][İzl][✕]   |  |                |  | +----------------+ |  |          | |
| |                    |  |                |  | |   Boş Slot     | |  | Kaptan:  | |
| |                    |  |                |  | +----------------+ |  | Hazır    | |
| |                    |  |                |  |                    |  | mıyız?   | |
| |                    |  |                |  |                    |  |----------| |
| | [ Takım A Dolu ]   |  | [ İzleyici Ol ]|  | [Takım B'ye Katıl] |  | [Mesaj..]| |
| +--------------------+  +----------------+  +--------------------+  +----------+ |
+----------------------------------------------------------------------------------+
| MAÇ AYARLARI (Host): Format [1v1|●2v2|3v3]  Süre [2|●3|5dk]  Gol [●3|5|∞]        |
|                                                           [ ▶ Maçı Başlat ]      |
+----------------------------------------------------------------------------------+
```

### 5.2 Bileşen ve Etkileşim Kuralları
- **Üst Lobi Başlığı**:
  - **Odadan Çık**: Tek tıkla ana ekrana döner (maç başlamadığı için onay modalı gerekmez).
  - **Oda Adı + Kilit ikonu + Format Rozeti (`2v2`)**.
  - **6 Karakterli Oda Kodu Kapsülü** (`#A7K9P2`): Tıklandığında kodu panoya kopyalar.
  - **Davet Linkini Kopyala**: Tam URL'yi (`${origin}/room/${code}`) kopyalar, buton `2000 ms` boyunca yeşil tonlu `"Kopyalandı ✓"` metnine dönüşür.
- **3 Sütunlu Kadro Alanı**:
  - **Takım A (Sol — Lila `#a78bfa`)**: Üst kenarda `3px` lila vurgu şeridi, `mevcut/kapasite` sayacı (`1/2`), dolmayan yerler için kesikli çerçeveli `"Boş Slot"` yer tutucusu. Altında **Takım A'ya Katıl** butonu (kullanıcı zaten bu takımdaysa gizli/pasif, takım doluysa `"Takım A Dolu"` disabled).
  - **İzleyiciler (Orta — Slate `#94a3b8`)**: İzleyici listesi + altında **İzleyici Ol** butonu.
  - **Takım B (Sağ — Mercan `#fb923c`)**: Takım A'nın simetriği, mercan vurgu şeridi ve **Takım B'ye Katıl** butonu.
  - **Oyuncu Kartı**:
    - Sol: Takım renginde dairesel mini disk (`12px`) + kullanıcı adı + `(Sen)` etiketi + Host ise altın taç (`👑`).
    - Sağ (yalnızca Host görür, kendi satırında Kick yok):
      - Kompakt ikon/pill aksiyonlar: **Takıma Ata** (`A` / `B` / `İzleyici`) ve **Odadan At (`✕` Danger)**.
      - Kick tıklandığında yanlışlıkla atmayı önlemek için küçük satır içi onay (`Emin misin? [At] [Vazgeç]`) veya doğrudan kısa bildirim. **Önerilen**: Tek tık + 1 adımlı küçük popover onay (`"{nick} odadan atılsın mı?"`).
- **Alt Ayarlar ve Başlat Çubuğu**:
  - **Host görünümü**: Format (`1v1`/`2v2`/`3v3`), Süre (`2`/`3`/`5 dk`), Gol Limiti (`3`/`5`/`Limitsiz`) canlı güncellenebilir. Format küçültüldüğünde fazla oyuncular sunucu tarafından izleyiciye taşınır ve sohbette sistem mesajı görünür.
  - **Host olmayan görünüm**: Aynı ayarlar salt okunur rozet olarak gösterilir; sağda `"Host'un maçı başlatması bekleniyor..."` statüsü.
  - **Maçı Başlat Butonu (`Primary`, `lg`)**:
    - Aktif olma şartı: Hem Takım A'da hem Takım B'de **en az 1 oyuncu** bulunması.
    - Şart sağlanmıyorsa buton `disabled` + yanında/tooltip'inde net sebep: `"Her iki takımda en az 1 oyuncu gerekli"`.
- **Host Devri (Edge Case)**:
  - Host ayrıldığında yeni Host olan oyuncuya bilgi tostu (`"Artık odanın hostu sensin 👑"`) ve sohbette sistem mesajı (`"Host yetkisi {nick} oyuncusuna geçti"`) gösterilir; ayarlar ve **Maçı Başlat** anında açılır.
- **Lobi Sohbeti**:
  - Sağ sütun (`300–320px`, dar ekranda alt blok).
  - Sistem mesajları italik `--text-muted` (`"Zeynep Takım A'ya geçti"`).
  - Oyuncu mesajları: takım rengi noktası + kalın kullanıcı adı + mesaj metni (HTML escape / plain text).
  - Alt giriş: max `200` karakter, Enter ile gönder. Spam koruması tetiklenirse input altında `2 sn` `"Çok hızlı mesaj gönderiyorsun, biraz bekle."` uyarısı.

---

## 6. Ekran 5 — Canlı Maç Ekranı & 2D Arena HUD

### 6.1 Yerleşim İskeleti (Tam Ekran `100vw × 100vh`)

```text
+----------------------------------------------------------------------------------+
|                          +----------------------------+          [● 24ms][🔊][⛶] |
|                          | [Lila] 2  02:14  1 [Mercan]|          [☰]             |
|                          |        Hedef: 3 Gol        |                          |
|                          +----------------------------+                          |
|                                                                                  |
|        +================================================================+        |
|        |                               |                                |        |
|     +--|          ● Kaptan             |                                |--+     |
|     |  |            ••○                |           ○ Top                |  |     |
|     |  |                            (  +  )                             |  |     |
|     |  |                               |                  ● Mert        |  |     |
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

### 6.2 HUD Bileşenleri
1. **Üst Orta Skor Tabelası (Floating Glass Capsule)**:
   - Konum: `top: 16px`, yatayda ortalanmış, `--bg-glass` + `backdrop-filter: blur(12px)`, `radius-xl`, `--shadow-hud`.
   - Sol blok: `4px` dikey Takım A (`#a78bfa`) şeridi + `"TAKIM A"` (kısa etiket) + büyük `Score HUD` rakamı (`28px`).
   - Orta blok:
     - Normal süre: `MM:SS` (`tabular-nums`, `--font-mono`). Son `10` saniyede renk `--status-warning` olur.
     - **Altın Gol (Uzatma)**: Kronometre alanı altın vurgu (`--status-warning`) ile `+MM:SS` sayar ve kapsülün hemen altında parlayan **`★ ALTIN GOL — İLK GOL KAZANIR`** rozeti belirir.
   - Sağ blok: Büyük `Score HUD` rakamı + `"TAKIM B"` + `4px` dikey Takım B (`#fb923c`) şeridi.
   - Alt mikro satır: `Hedef: 3 Gol` (veya `Limitsiz`).
2. **Sağ Üst Yardımcı Kontroller (`top: 16px; right: 16px`)**:
   - **Ping Rozeti**: Canlı `ms` göstergesi (`<60 ms` `#34d399`, `60–120 ms` `#fbbf24`, `>120 ms` `#f87171`), `tabular-nums`.
   - **Ses Aç/Kapa (`36×36px`)**: Web Audio API seslerini anında susturur/açar, `localStorage` ile hatırlanır (`M` kısayolu).
   - **Tam Ekran (`36×36px`)**: Browser Fullscreen API toggle (`F` kısayolu).
   - **Menü (`36×36px` veya `Esc`)**: Hafif glass modal açar — maç arkada akmaya devam eder:
     - Kontrol özeti hatırlatması
     - Ses seviyesi/aç-kapa
     - **Lobiye Dön** (yalnızca Host için maçı sonlandırıp lobiye dönme veya bireysel çıkış)
     - **Odadan Çık** (Danger — ana ekrana döner)
3. **Sol Alt Maç İçi Sohbet (`bottom: 16px; left: 16px`, `max-width: 320px`)**:
   - **Pasif (Oyun) Hali**: Arka plan şeffaf/çok hafif gölge, `pointer-events: none` (fare şut/dash tıklamalarını engellemez). Son 5 mesaj gösterilir, 7 saniye sonra opaklık `0.35`'e düşer.
   - **Aktif (Yazma) Hali**: `Enter` veya `T` tuşuyla açılır; `--bg-glass` çerçeve ve input odaklanır. Yazarken tüm oyun klavye girdileri durdurulur. `Enter` mesajı yollar ve kapatır; `Esc` iptal eder ve kapatır.
4. **2D Arena Canvas Elemanları (Detaylı çizim ölçüleri `HANDOFF_FRONTEND.md` içinde)**:
   - Köşeleri yuvarlatılmış kaleler, metalik direkler, gece stadyumu projektör ambiyansı.
   - Dairesel oyuncu diskleri:
     - Takım rengi gövde + yerel oyuncu için ince neon lime kimlik halkası.
     - Disk üstünde okunabilir kullanıcı adı etiketi.
     - Diskin hemen altında **3 adet dash şarj noktası** (dolu = parlak, yenilenen = 5 sn içinde aşamalı dolan, boş = sönük).
     - `Space` / `Sol Tık` basılı tutulurken oyuncunun etrafında net **vuruş halkası (kick ring)**; şut anında kısa patlama halkası.
5. **Gol Kutlama Overlay'i ve Santra Geri Sayımı**:
   - **Gol Anı (`~1.5 sn`)**:
     - Ekranın üst-orta / merkez alanında golü atan takımın renginde parlayan geniş banner:
       - Büyük başlık: **`GOL!`** (kendi kalesine ise **`KENDİ KALESİNE!`**)
       - Alt satır: **`{OyuncuAdı} · Takım A`** ve güncellenen skor (`2 — 1`)
     - Canvas kenarlarında kısa takım rengi projektör parlaması.
   - **Santra Geri Sayımı (`2–3 sn`, sunucu geri sayım süresine bağlı)**:
     - Oyuncular santra pozisyonuna yerleşirken merkezde yüksek kontrastlı **`3` → `2` → `1` → `BAŞLA!`** büyük sayacı (`Space Grotesk 72px`, kısa pop animasyonu).
6. **Bağlantı Kesintisi / İzleyici Durumları**:
   - **İzleyici Modu**: Sağ altta ince glass rozet (`👁 İzleyici Modu`) — klavye/fare oyun girdisi gönderilmez.
   - **Bağlantı Koptu**: Üst orta skor tabelasının altında amber/kırmızı şerit: `"Bağlantı koptu, yeniden bağlanılıyor..."`. Geri geldiğinde otomatik kaybolur.

---

## 7. Ekran 6 — Maç Sonu Özet Ekranı (Post-Match Summary)

### 7.1 Yerleşim İskeleti (`lg` glass modal, `520px`, arka planda bulanık saha)

```text
+------------------------------------------------------+
|                ★ ALTIN GOLLE ZAFER ★  (varsa)        |
|                   TAKIM A KAZANDI                    |
|                                                      |
|                  [Lila] 3  —  2 [Mercan]             |
|                     Maç Süresi: 03:18                |
|                                                      |
|  +----------------------+  +----------------------+  |
|  | TAKIM A (Lila)       |  | TAKIM B (Mercan)     |  |
|  | • Kaptan_99  ⚽ 2    |  | • Mert_TR    ⚽ 1    |  |
|  | • Zeynep     ⚽ 1    |  | • Deniz      ⚽ 1    |  |
|  +----------------------+  +----------------------+  |
|                                                      |
|     [   Odadan Çık   ]      [  ↻ Tekrar Oyna  ]      |
|       (Host bekliyor notu — host değilse)            |
+------------------------------------------------------+
```

### 7.2 Davranış Kuralları
- **Kazanan Vurgusu**:
  - Takım A kazandıysa üst kenarda Lila (`#a78bfa`) ışıltı + `"TAKIM A KAZANDI"`.
  - Takım B kazandıysa üst kenarda Mercan (`#fb923c`) ışıltı + `"TAKIM B KAZANDI"`.
  - Altın Gol ile bittiyse üstte altın rozet: `"★ ALTIN GOLLE ZAFER"`.
- **İstatistik Esnekliği**: Backend oyuncu bazlı gol sayısını gönderiyorsa satır yanında `⚽ N` gösterilir; göndermiyorsa yalnızca temiz takım kadrosu listelenir.
- **Aksiyonlar**:
  - **Tekrar Oyna** (`Primary`, Neon Lime): Bekleme lobisine dönüşü tetikler (`PROJECT_SPEC.md` doğrultusunda; yalnızca Host tetikliyorsa diğer oyunculara `"Host'un yeni maçı başlatması bekleniyor..."` bilgisi veya bireysel lobiye dönüş butonu sunulur — `shared/` olay sözleşmesine göre bağlanır).
  - **Odadan Çık** (`Secondary` / `Ghost`): Odadan çıkar ve Ana Ekrana döner.

---

## 8. Mikro Metin ve Dil Rehberi (Türkçe)

- Tüm arayüz metinleri sade, kısa, güncel ve tutarlı Türkçe kullanılır; emir kipleri samimi ve doğrudan olur (`"Lobi Oluştur"`, `"Odaya Katıl"`, `"Davet Linkini Kopyala"`, `"Tekrar Oyna"`).
- Hata mesajları daima **ne olduğunu + kullanıcının ne yapacağını** 1 cümlede söyler.
- Teknik terimler (WebSocket, rate-limit, disconnect) yerine anlaşılır karşılıklar kullanılır (`"Bağlantı koptu, yeniden bağlanılıyor..."`, `"Çok hızlı mesaj gönderiyorsun, biraz bekle."`).
