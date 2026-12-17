# Proje: breakball (Tarayıcı Tabanlı 2D Gerçek Zamanlı Çok Oyunculu Futbol Oyunu)

## 1. Proje Özeti ve Referans
**breakball**, tarayıcıda hiçbir eklenti veya kurulum gerektirmeden çalışan, **ballball.club** tarzında tepeden görünüşlü (top-down), hızlı tempolu ve gerçek zamanlı çok oyunculu bir 2D arena futbol oyunudur.
Oyuncular hesap oluşturma zorunluluğu olmadan kullanıcı adıyla giriş yapabilmeli, 1v1 / 2v2 / 3v3 formatlarında şifreli veya açık lobiler kurabilmeli, davet linki ya da oda koduyla arkadaşlarıyla anında maç yapabilmelidir.

---

## 2. Oyun Mekanikleri ve Kontroller
* **Görünüm**: Tepeden görünüşlü (top-down) 2D dikdörtgen saha, köşeleri yuvarlatılmış kale alanları ve gerçekçi duvar/direk sekmesi.
* **Oyuncu ve Top Fiziği**:
  * Oyuncular dairesel diskler olarak temsil edilir; akıcı ivmelenme, sürtünme ve top/oyuncu çarpışma fiziği bulunur.
  * Topun hızı, sekme katsayısı ve yavaşlama (damping) değerleri kontrollü pas ve sert şut hissini verecek şekilde dengelenir.
* **Kontroller**:
  * **Hareket**: `WASD` veya `Ok Tuşları`
  * **Vuruş (Şut / Pas)**: `Boşluk (Space)` veya `Fare Sol Tık` (basılı tutulduğunda oyuncunun etrafında vuruş halkası belirir; top menzile girdiğinde oyuncunun topa göre konumundan ters yönde güçlü vuruş yapılır)
  * **Atılma (Dash)**: `Shift`, `B` veya `Fare Sağ Tık` (oyuncuya kısa süreli hız patlaması verir; en fazla **3 şarj** birikir, her şarj **5 saniyede** bir yenilenir; kalan şarj sayısı oyuncu diskinin altında 3 küçük nokta olarak gösterilir)
  * **Birleşik Aksiyon**: `Fare Orta Tık` (atılma + vuruş birlikte)
* **Maç Kuralları**:
  * Santra başlangıcı, gol sonrası kısa kutlama efekti, 2-3 saniyelik geri sayım ile yeniden başlama.
  * Varsayılan maç süresi **3 dakika**, gol limiti **3 gol** (lobi kuran kişi tarafından değiştirilebilir). Süre bittiğinde eşitlik varsa **Altın Gol (Uzatma)** başlar.
  * Saha boyutu seçilen formata (1v1 küçük, 2v2 orta, 3v3 geniş) göre otomatik ölçeklenir.

---

## 3. Kullanıcı Akışı, Lobi ve Çok Oyunculu Özellikler
1. **Ana Ekran ve Kimlik**:
   * Kullanıcı, giriş ekranında **Kullanıcı Adı (Nickname)** belirler (2-16 karakter, boşluk/özel karakter doğrulamalı; `localStorage` ile hatırlanır).
   * Ana ekranda hızlı yönlendirme butonları yer alır: **Lobi Oluştur**, **Odaya Katıl (Kod Gir)** ve **Açık Odalar Listesi**.
   * Ekranın alt kısmında klavye/fare kontrollerinin kısa ve anlaşılır görsel özeti bulunur.
2. **Lobi Oluşturma (Host Yetkileri)**:
   * **Oda Adı** (zorunlu)
   * **Maç Formatı**: `1v1`, `2v2` veya `3v3` (host tarafından seçilir; takım başına oyuncu kapasitesi buna göre kilitlenir)
   * **Oda Şifresi**: İsteğe bağlı şifre alanı (boş bırakılırsa herkese açık, doldurulursa şifreli oda olur; listede kilit simgesiyle görünür)
   * **Maç Ayarları**: Maç süresi (2 / 3 / 5 dk) ve gol limiti (3 / 5 / Limitsiz)
   * **Paylaşım**: Otomatik üretilen 6 karakterli **Oda Kodu** ve tek tıkla kopyalanabilir **Davet Linki** (`/room/:code`)
3. **Odaya Katılma ve Bekleme Lobisi**:
   * Açık lobi listesinde oda adı, format (`1v1`, `2v2`, `3v3`), mevcut oyuncu sayısı (ör. `2/4`), şifre durumu ve maç durumu (Bekliyor / Oyunda) canlı güncellenir.
   * Şifreli odaya girerken şifre doğrulama modalı açılır.
   * Lobi içinde oyuncular **Takım A**, **Takım B** veya **İzleyici** sütunları arasında geçiş yapabilir.
   * Host, oyuncuları takımlara atayabilir, maç ayarlarını güncelleyebilir, odadan oyuncu çıkarabilir (kick) ve takımlar hazır olduğunda **Maçı Başlat** butonuna basar.
   * Lobi ve maç içinde basit, spam korumalı metin sohbeti (chat) bulunur.
4. **Bağlantı ve Süreklilik**:
   * Host odadan ayrılırsa host yetkisi otomatik olarak odadaki sıradaki oyuncuya geçer.
   * Oyuncusuz kalan odalar sunucu tarafından otomatik temizlenir.
   * Maç sonunda skor özeti, "Tekrar Oyna" (lobiye dönüş) ve "Odadan Çık" seçenekleri sunulur.

---

## 4. Görsel Tasarım ve Ses
* **Tema**: Modern gece stadyumu estetiği. Koyu kömür/slate arka plan (`#0f1716` / `#131b1a`), canlı neon lime ana aksiyon rengi (`#d9f96d`), yüksek kontrastlı iki takım rengi (ör. Lila/Mor `#a78bfa` ve Mercan/Turuncu `#fb923c`).
* **Saha ve HUD**: Net beyaz/yarı saydam saha çizgileri, hafif projektör ışığı ambiyansı, üst ortada sade skor tabelası ve kronometre, sağ üstte ping göstergesi, ses aç/kapa ve tam ekran butonları.
* **Ses Efektleri**: Harici ağır dosya gerektirmeden Web Audio API ile hafif şut, top sekmesi, direk, gol ve hakem düdüğü sesleri (ayarlardan açılıp kapatılabilir).

---

## 5. Teknik Mimari ve Mühendislik Kuralları
* **Klasör Yapısı (Monorepo)**:
  * `shared/`: Ortak TypeScript tipleri, sabitler, fizik parametreleri ve WebSocket olay sözleşmeleri.
  * `backend/`: Node.js + TypeScript + Express + Socket.IO (veya `ws`) ile gerçek zamanlı oyun ve oda sunucusu.
  * `frontend/`: React + TypeScript + Vite + HTML5 Canvas (2D) istemcisi.
* **Sunucu Otoritesi (Server-Authoritative Physics)**:
  * Tüm hareket, atılma (dash), vuruş, çarpışma ve gol hesaplamaları sunucuda sabit **60 Hz** döngüyle çalışır.
  * İstemci yalnızca kullanıcı girdilerini (yön vektörü, şut, atılma) sunucuya iletir; sunucudan gelen durum paketlerini (snapshot) yumuşatarak (interpolation) Canvas üzerinde 60 FPS çizer.
* **Güvenlik ve Veri Doğrulama**:
  * Oda şifreleri yalnızca sunucuda tutulur ve doğrulanır; istemcilere hiçbir zaman açık şifre gönderilmez.
  * Kullanıcı adları, oda adları ve sohbet mesajları sunucu tarafında uzunluk ve XSS/zararlı karakter kontrolünden geçirilir.
  * Girdi paketleri için hız/rate-limit koruması uygulanır.

---

## 6. Teslimat ve Doğrulama Kriterleri
1. Tek komutla hem `backend` hem `frontend` yerel ortamda sorunsuz ayağa kalkabilmelidir (`README.md` içinde kurulum ve çalıştırma adımları yer almalıdır).
2. Aynı makinede iki veya daha fazla tarayıcı sekmesi açıldığında 1v1, 2v2 ve 3v3 oda kurma, şifreyle/kodla katılma, hareket, dash (3 şarj / 5 sn dolum), şut, gol ve maç bitiş akışları senkron kayması olmadan çalışmalıdır.
3. Sunucu tarafı fizik (çarpışma, gol algılama, dash şarjı) ve oda yönetimi (şifre doğrulama, kapasite sınırı, host devri) için otomatik birim testleri yazılmış ve tamamı geçmiş olmalıdır.
