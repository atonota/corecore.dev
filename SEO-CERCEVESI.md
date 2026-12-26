# Bulunabilirlik çerçevesi

Bu belge site sahibi ve siteyi geliştiren herkes için yazıldı. Belge arama motoru uyumunu anlatır. Yapay zekâ aramalarına uyum da bu belgededir.

Çerçeve 25 Aralık 2026 Cuma günü kuruldu. Site o gün arama motorlarına açıldı.

## Çerçeve neyi korur?

Çerçeve üç işi korur:

1. Arama motoru her sayfayı bulur.
2. Arama motoru her sayfayı okur.
3. Arama motoru sayfanın neyi anlattığını anlar.

Yapay zekâ yanıt araçları da aynı kurallarla siteyi okur. Bu araçlara örnek olarak sohbet tabanlı arama hizmetleri verilebilir.

## Kurallar kodda nerede durur?

Her kuralın tek bir kaynağı vardır. Sayfalar bu kaynağı kullanır.

- Dizine açma ayarı `src/site.config.mjs` dosyasındadır. Ayarın adı `SEARCH_INDEXING` olur.
- Sayfa başındaki bilgileri `src/components/SeoHead.astro` dosyası yazar.
- Yapısal veriyi `src/lib/seo.mjs` dosyası üretir. Yapısal veri, sayfanın ne anlattığını makineye söyler.
- Tarayıcı botlarının listesi `src/lib/crawlers.mjs` dosyasındadır.
- Site haritasını `src/integrations/sitemap.ts` dosyası yazar.
- Yapay zekâ rehberini `src/pages/llms.txt.ts` dosyası yazar.
- Tam metin dosyasını `src/integrations/llms-full.mjs` dosyası yazar.
- Haber akışını `src/pages/[lang]/feed.xml.ts` dosyası yazar.

## Her sayfada ne olur?

Her sayfa şu bilgileri taşır:

- Sayfanın kendi başlığı vardır. Başlık aynı dilde başka sayfada geçmez.
- Sayfanın kendi açıklaması vardır. Açıklama 70 ile 160 karakter arasındadır. Açıklama aynı dilde başka sayfada geçmez.
- Sayfa kendi asıl adresini gösterir. Bu bilginin adı `canonical` olur.
- Sayfa öteki dillerdeki kopyalarını gösterir. Bu bilginin adı `hreflang` olur. Her kopya ötekilere geri bağlantı verir.
- Her kopya bir de yalnız dil kodunu taşır. Örneğin İngilizce sayfa `en-GB` yanında `en` kodunu da taşır. Böylece ABD, Kanada ve Avustralya'daki aramalar İngilizce sayfayı bulur. İsviçre'deki aramalar da Almanca sayfayı bulur.
- Paylaşım kartı bilgileri vardır. Kartın adresi asıl adresle aynıdır.
- Yapısal veri vardır. Yapısal veri kurumu, siteyi, sayfayı ve sayfa yolunu tanımlar. Kurum her sayfada aynı kimlikle geçer.
- Ürün sayfası bir yazılım ürününü tanımlar.
- Platform sayfası teknik bir makaleyi tanımlar.
- Sık sorulan soru varsa yapısal veri soruları ve yanıtları da taşır.
- Sayfada tek bir ana başlık vardır. Alt başlıklar sırayı atlamaz.
- Güncelleme tarihi sayfada görünür. Aynı tarih yapısal veride de durur.

## Dizine açma kuralı

Dizine açık sayfa şu robot bilgisini taşır:

`index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1`

Bu bilgi arama motoruna dört şey söyler:

- Arama motoru sayfayı listeler.
- Arama motoru bağlantıları izler.
- Özet metin istenen uzunlukta olabilir.
- Büyük görsel önizleme açıktır.

Üç tür sayfa dizine girmez: teşekkür sayfası, yönlendirme sayfası ve bulunamayan sayfa. Bu sayfalar `noindex, follow` bilgisini taşır.

Çerez bandı, açılan tablo penceresi ve alt bilgi notları `data-nosnippet` işaretini taşır. Bu işaret, metnin arama özetine girmesini engeller. Yapay zekâ yanıtları da bu metni kullanmaz.

## Botlar

Bütün botlar siteyi okur. Arama motorları ve yapay zekâ arama botları siteyi okur. Model eğitimi yapan botlar da siteyi okur. Yapay zekâ sistemleri şirketin kendi metinlerini, görsellerini, logolarını ve kodunu kullanabilir. Başka kaynaklardan gelen fotoğrafların kendi lisansı geçerlidir. Örneğin Unsplash fotoğrafları böyledir. Bu, sahibin 26 Aralık 2026 Cumartesi günkü kararıdır. Bu karar 1 Aralık 2026 Salı günkü eski kararın yerine geçer.

Hiçbir yapay zekâ botuna engel koymayın. `robots.txt` dosyasına `Disallow` satırı eklemeyin. `ai.txt` dosyası izin verir. `tdmrep.json` dosyasında hak saklaması yoktur. Sayfalarda `noai` ve `tdm-reservation` etiketi yoktur. Testler bu kuralları denetler.

Bir bot eklemek için şu adımları izleyin:

1. `src/lib/crawlers.mjs` dosyasını açın.
2. Botun adını doğru listeye yazın.
3. Testleri çalıştırın.

Barındırma tarafında bir güvenlik duvarı varsa botları engellemediğini denetleyin. Engel varsa site kodu doğru olsa da yapay zekâ aramalarında görünmez.

## Site içi bağlantılar

Her dizine açık sayfaya en az bir başka sayfadan gerçek bir bağlantı gider. Bağlantısız sayfaya "yetim sayfa" denir. Yetim sayfa olmaz.

- Menü, alt bilgi ve site haritası sayfası ana sayfalara bağlanır.
- Sayfa yolu bağlantıları her sayfanın üstündedir.
- Her platform sayfası platform listesine bağlanır.
- Her platform sayfası ilgili platform sayfalarına bağlanır. Her platform sayfasına en az üç başka sayfadan bağlantı gider.
- Metin içi bağlantılar `/~features/<kimlik>` ya da `/~page/<kimlik>` biçimiyle yazılır. Hedef yoksa derleme durur.

## Yapay zekâ araçları için dosyalar

Site üç dosya yayımlar:

1. `llms.txt` dosyası bütün sayfaları listeler. Platform sayfaları listenin başındadır. Dosya ürünün bugünkü durumunu da söyler.
2. `llms-full.txt` dosyası bütün sayfaların metnini taşır.
3. Her dilin bir haber akışı vardır. Örneğin Türkçe akış `/tr/feed.xml` adresindedir. Akış rehberleri, haberleri ve platform sayfalarını taşır.

Site haritası `sitemap.xml` adresindedir. Haritadaki her adres gerçek değişiklik tarihini taşır. Tarih, kaydın dosyasındaki son değişiklikten gelir. Derleme tarihi kullanılmaz.

Yayından sonra yayın akışı adresleri IndexNow ile bildirir. IndexNow, değişen adresleri arama motorlarına hemen haber veren bir yöntemdir.

## Metin kuralları

- Her bölümün ilk paragrafı konuyu tek başına anlatır. Paragraf "bu sistem" gibi bir zamirle başlamaz.
- Karşılaştırma ve teknik değerler gerçek tabloda durur. Telefonda tablo satırları listeye döner. Bir satıra dokununca alttan bir pencere açılır. Pencere ekranın yüzde 80'ini kaplar.
- Uydurma müşteri, kişi, rakam ve tarih yazılmaz. Her teknik bilgi ürün deposunda doğrulanır.
- Fiyat, ürün sahibi onaylayınca yayımlanır.

## Kurallar nasıl korunur?

Testler her kuralı denetler. Bir kural bozulursa test düşer. Yayın akışı testler geçmeden siteyi yayımlamaz.

1. Siteyi derleyin: `npm run build`
2. Çerçeve testlerini çalıştırın: `npx playwright test tests/seo-framework.spec.ts tests/seo.spec.ts tests/indexing.spec.ts --project=chromium`
3. Betik testlerini çalıştırın: `npm run test:scripts`

Çerçeve testleri `tests/seo-framework.spec.ts` dosyasındadır. Dosyadaki her test bir kuralı korur.

## Bilerek yapılmayanlar

- Sayfalarda anahtar kelime etiketi yoktur. Arama motorları bu etiketi okumaz.
- Sayfalama için `rel="next"` ve `rel="prev"` yoktur. Google bunları artık kullanmaz.
- Dublin Core etiketleri durur. Genel aramada etkileri azdır. Site haritası değişiklik tarihini bu etiketlerden okur.
- Sık sorulan soru verisi durur. Google bu veriyi 2026'dan beri zengin sonuç olarak göstermiyor. Yapay zekâ yanıt araçları bu veriyi yine okuyabilir.
