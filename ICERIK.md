# İçerik nasıl düzenlenir?

Bu belge site sahibi için yazıldı. Belge, sitedeki metinleri nasıl değiştireceğinizi anlatır.

## İçerik nerede durur?

Her sayfa ve her kayıt tek bir dosyadır. Dosyalar `src/content` klasöründedir.

- `pages` klasöründe sabit sayfalar durur. Ana sayfa, şirket, iletişim ve yasal sayfalar buradadır.
- `products` klasöründe ürünler durur.
- `services` klasöründe hizmetler durur.
- `solutions` klasöründe çözümler durur.
- `features` klasöründe platform sayfaları durur. Her sayfa platformun bir yeteneğini anlatır.
- `customer_stories` klasöründe kullanım örnekleri durur. Bir örnek, bir şirket türünün özellikleri nasıl kullandığını anlatır. Örneklerde gerçek olmayan şirket adı yoktur.
- `resources` klasöründe rehberler, makaleler, etkinlikler ve haberler durur.
- `jobs` klasöründe iş ilanları durur.

Menü adları ve sayfa adresleri `src/lib/registry.mjs` dosyasındadır. Arayüz metinleri `src/i18n` klasöründeki üç dosyadadır. Ürün adı, adresler ve şirket bilgileri `src/site.config.mjs` dosyasındadır.

## Bir dosyanın yapısı

Her dosyada üç dil bölümü vardır. Bölümlerin adları `de-DE`, `en-GB` ve `tr-TR` olur. Her bölümde şu alanlar bulunur:

- `status` alanı yayın durumunu belirler. `published` yazarsanız sayfa yayımlanır. `draft` yazarsanız sayfa yayımlanmaz.
- `title` alanı sayfanın başlığını tutar.
- `summary` alanı başlığın altındaki kısa açıklamayı tutar.
- `slug` alanı ayrıntı sayfasının adresini tutar. Bu alanda küçük harf ve tire kullanın. Türkçe harf kullanmayın.
- `texts` alanı sayfa bölümlerinin metinlerini tutar.

Ürün adını dosyaya yazmayın. Onun yerine `{{product}}` yazın. Kimlik ürününün adı için `{{idp}}` yazın. Site bu işaretleri derlerken doldurur.

## Örnek içerik nasıl değiştirilir?

Sitedeki birçok metin örnektir. Örnek metin uydurma şirketler, kişiler ve rakamlar içerir. Bu metinler `demo: true` işaretini taşır.

1. Listeyi üretin: `npm run demo:report`. Liste `DEMO-ICERIK-LISTESI.md` dosyasına yazılır. Listede taslak kayıtlar da vardır. Taslak kayıtlar sitede görünmez.
2. Listedeki dosyayı açın.
3. Örnek metni gerçek bilgiyle değiştirin. Bunu üç dilde de yapın.
4. `demo: true` satırını silin.
5. Siteyi derleyin ve kontrol edin: `npm run build && npm run preview`.

## Fotoğraflar nasıl değiştirilir?

Sitedeki görseller ürün panelinin gerçek ekran görüntüleridir. Stok fotoğraf kullanılmaz. Bu, sahibin 26 Aralık 2026 Cumartesi günkü kararıdır. Ekran görüntüleri panelin örnek veriyle çalışan kipinde alındı. Panel bu yüzden üstte "Örnek veri" uyarısını gösterir.

Fotoğraf dosyaları `src/assets/images` klasöründedir. Her fotoğrafın bilgisi `src/data/images.yaml` dosyasındadır. Bu dosyada her fotoğrafın bir kimliği vardır. Örneğin ana sayfanın fotoğrafının kimliği `hero-team-laptop` olur.

Sayfalar fotoğrafı kimliğiyle çağırır. Bir kaydın kendi fotoğrafı `image:` satırındadır. Ekip, müşteri sözü ve ofis kartlarındaki fotoğraf `photo:` satırındadır.

Bir fotoğrafı değiştirmek için şu adımları izleyin:

1. Yeni fotoğrafı `src/assets/images` klasöründeki doğru alt klasöre koyun. Dosya adında küçük harf, rakam ve tire kullanın. Fotoğrafın uzun kenarı en çok 2400 piksel olsun.
2. `src/data/images.yaml` dosyasında o fotoğrafın kaydını açın.
3. `file` satırına yeni dosyanın adını yazın.
4. Kaynak bilgilerini yazın. Bu bilgiler `page`, `author`, `author_page`, `licence` ve `downloaded` satırlarıdır.
5. Fotoğraf sizinse `licence` satırına `Own photo` yazın. `page` satırına fotoğrafın nereden geldiğini kısaca yazın.
6. `alt` bölümüne fotoğrafın kısa açıklamasını üç dilde yazın. Görme engelli okurlar bu metni dinler.
7. Fotoğraf yayına hazırsa `demo: true` satırını silin. Hazır bir fotoğrafı bırakırsanız aynı kayda `approved: true` yazın. Örnek içerik listesi onaysız hazır fotoğrafı göstermeye devam eder.
8. Kaynak listesini yenileyin: `npm run images:credits`. Liste `GORSEL-KAYNAKLARI.md` dosyasına yazılır.
9. Siteyi derleyin ve kontrol edin: `npm run build && npm run preview`.

Site her fotoğrafı kendisi küçültür. Telefon küçük dosyayı alır. Geniş ekran büyük dosyayı alır. Bunun için ek bir iş yapmanız gerekmez.

### Kişi fotoğrafları neden yayımlanamaz?

Ekip kartlarında ve müşteri sözlerinde bir ad, bir unvan ve bir fotoğraf yan yana durur. Bugün bu fotoğraflar hazır fotoğraflardır. Fotoğraftaki kişi o adın sahibi değildir. Bu kişi o sözü de söylemedi.

Böyle bir fotoğrafı yayımlarsanız ziyaretçi yanılır. Fotoğraftaki kişinin de hakkı zarar görür. Pexels lisansı bunu açıkça yasaklar. Unsplash da bunu yapmamanızı önerir. Bu yüzden kişi fotoğraflarını yalnız Unsplash'ten seçtik. Örnek içerik listesi bu fotoğrafları da gösterir.

Yayından önce şunu yapın:

1. Her kişi fotoğrafını o kişinin gerçek fotoğrafıyla değiştirin.
2. Kişiden fotoğrafın sitede kullanılması için izin alın.
3. Gerçek kişi yoksa o kartı siteden kaldırın.

## Yayın ve arama motorları

Site `https://corecore.dev` adresinde yayımlanır. Adres alan adının köküdür. `main` dalına yapılan her gönderim siteyi günceller. GitHub üzerindeki yayın akışı önce testleri çalıştırır. Testler geçerse site yayımlanır.

Site 25 Aralık 2026 Cuma günü arama motorlarına açıldı. Bunu `src/site.config.mjs` dosyasındaki tek bir ayar belirler. Ayarın adı `SEARCH_INDEXING` olur.

- Ayar `true` ise sayfalar arama sonuçlarına girer. Teşekkür sayfası, yönlendirme sayfaları ve bulunamayan sayfa yine arama sonuçlarına girmez. Yayın akışı her yayından sonra adresleri IndexNow ile Bing ve Yandex'e bildirir.
- Ayar `false` ise her sayfada `noindex, nofollow` etiketi bulunur. Bu etiket, sayfanın arama sonuçlarına girmesini engeller.

`robots.txt` dosyası taramaya her iki durumda da izin verir. Arama motoru etiketi ancak sayfayı okursa görür.

Arama ve yapay zekâ aramalarına uyumun bütün kuralları `SEO-CERCEVESI.md` dosyasındadır.

Yayından önce şu bilgileri de tamamlayın:

1. Örnek içerikleri değiştirin ve `demo: true` satırlarını silin. `npm run demo:report` komutu kalan örnek içeriği listeler.
2. Şirket bilgileri `src/site.config.mjs` dosyasındadır. Şirketin unvanını, adresini, vergi dairesini ve vergi numarasını 26 Aralık 2026 Cumartesi günü siz verdiniz. Eksik bilgileri aynı dosyaya ekleyin. E-posta adresi yasal sayfalarda da görünür. Adres değişirse yeni adrese deneme mesajı gönderin. Eksik bilgiler telefon, MERSİS numarası, ticaret sicil numarası, şirketi temsil eden kişiler ve içerikten sorumlu kişidir. Alt bilgi yalnız unvanı ve adresi gösterir. Vergi ve sicil bilgileri alt bilgide görünmez. Bu, sizin 1 Aralık 2026 Salı günkü kararınızdır.
3. Form açmak isterseniz `contact_channels.form_endpoint` alanına formların gönderileceği adresi yazın. Bu alan boşsa site form yerine e-posta adresini gösterir.
4. Gerekirse `social_links` listesine gerçek profil adreslerini ekleyin.
5. Form adresini yazmadan önce gizlilik bildirimindeki form metnini onaylayın. Bu metin `src/content/pages/privacy.yaml` dosyasındaki `forms` bölümündedir. Eski metin kalırsa derleme durur ve nedenini yazar.

## Arama motoru ve paylaşım bilgileri

Her sayfa arama motorları, sosyal ağlar ve yapay zekâ araçları için ek bilgi taşır. Bu bilgiler sayfadaki içerikten kendiliğinden üretilir. Ayrıca bir şey yazmanız gerekmez.

- Sayfa başlığı ve kısa açıklama her dilde ayrıdır.
- Paylaşım görseli, sayfanın kendi fotoğrafından üretilir. Fotoğrafı olmayan sayfa marka görselini kullanır.
- schema.org bilgisi sayfanın türünü anlatır. Örneğin ürün sayfası bir yazılım ürününü anlatır. Müşteri sözlerinden puan ya da yorum bilgisi üretilmez.
- Dublin Core bilgisi sayfanın başlığını, dilini, tarihini ve lisansını anlatır.
- `llms.txt` dosyası yapay zekâ araçları için bütün sayfaları listeler. `llms-full.txt` dosyası bütün sayfaların metnini taşır.
- Site haritası derlemeden sonra üretilir. Harita yalnız gerçekten var olan sayfaları listeler. Kayıtlı bir sayfa eksikse derleme durur.
- Bütün botlar siteyi okuyabilir. Arama motorları ve yapay zekâ arama botları da okuyabilir. Model eğitimi yapan botlar da siteyi okuyabilir. Yapay zekâ sistemleri şirketin kendi metinlerini, görsellerini, logolarını ve kodunu kullanabilir. Başka kaynaklardan gelen fotoğrafların kendi lisansı geçerlidir. Örneğin Unsplash fotoğrafları böyledir. Bunu `robots.txt`, `ai.txt` ve `.well-known/tdmrep.json` dosyaları söyler. Bu, sizin 26 Aralık 2026 Cumartesi günkü kararınızdır. Bu karar 1 Aralık 2026 Salı günkü eski kararın yerine geçer.
- Hiçbir yapay zekâ botuna engel koymayın. Örneğin `robots.txt` dosyasına `Disallow` satırı eklemeyin. Testler bu engeli yakalar.
- Bot listesi `src/lib/crawlers.mjs` dosyasındadır.

Marka görselini ve uygulama simgelerini `public` klasörü tutar. Ürün adı ya da logo değişirse bu görselleri yeniden üretin: `npm run brand:images`.

## Formlar nasıl çalışır?

Form gönderim adresi boşken sitede form görünmez. Site formun yerinde e-posta adresini gösterir. Adres `src/site.config.mjs` dosyasındaki `contact_channels.email` alanındadır. Bu, sizin 27 Aralık 2026 Pazar günkü kararınızdır.

Gönderim adresini yazınca formlar görünür ve bu adrese veri gönderir. Adres mesajı kabul ederse teşekkür sayfası açılır. Mesaj ulaşmazsa ziyaretçi bir uyarı görür. Ziyaretçinin yazdıkları sayfada kalır.

Gönderim adresi iki koşulu sağlamalıdır. Mesajı alınca 200 gibi bir başarı kodu dönmelidir. `https://corecore.dev` adresinden gelen isteğe de izin vermelidir.

Bazı metinlerin iki hâli vardır. İçerik dosyasındaki `mail` bölümü yalnız form yokken görünür. Örneğin `src/content/pages/contact.yaml` dosyasında böyle bir bölüm vardır.

Form testlerini şu komut çalıştırır: `npm run test:form`. Komut siteyi örnek bir form adresiyle `dist-form` klasörüne derler. Testler bu klasörü kullanır.

## Derleme ne üretir?

Derleme her sayfayı tek bir dosya olarak yazar. Örneğin Almanca ana sayfa `de.html` dosyasıdır. Bazı sayfaların aynı adla bir klasörü de vardır. Örneğin `de` klasöründe ürün sayfaları durur. Derleme bu sayfaların bir kopyasını klasöre `index.html` adıyla yazar. Böylece `/de` ve `/de/` adresleri aynı sayfayı açar. Kopyalar site haritasına girmez.

Bulunamayan sayfa için tek bir 404 sayfası vardır. Sayfa üç dilde yazılır. Ziyaretçinin adresi `/en-gb` ile başlıyorsa İngilizce bölüm öne gelir. Adres `/tr` ile başlıyorsa Türkçe bölüm öne gelir.

## Bir çeviri nasıl yayımlanır?

1. Dosyada ilgili dilin bölümünü açın.
2. Başlığı, açıklamayı ve metinleri yazın.
3. `status` alanını `published` yapın.

Bir çeviri taslaksa o dil menüde görünmez. Dil seçicide o dil "Henüz mevcut değil" notuyla görünür. Bugün `src/content/resources/glossary.yaml` kaydının Türkçe bölümü taslaktır.

## Bugün taslak olan içerikler

- `src/content/resources/glossary.yaml` dosyasında Türkçe bölüm taslaktır.
- `src/content/resources/news-draft-release.yaml` dosyasında üç dil de taslaktır. Bu kayıt bir haber örneğidir.

## Impressum

Almanca yayın için Impressum sayfası gerekir. Sayfa `src/content/pages/impressum.yaml` dosyasındadır. Sayfa gerçek şirket bilgisini ve e-posta adresini gösterir. Avukat metni onayladı.

Sahip, avukatın öteki dört yasal metni de onayladığını 29 Aralık 2026 Salı günü bildirdi. Bu metinler kullanım koşulları, veri işleme sözleşmesi, alt veri işleyenler ve erişilebilirlik sayfalarıdır. Dört kayıtta da `legal_draft: false` satırı vardır. Bir metnin anlamı değişirse metni yeniden avukata gösterin.

Sayfa vergi bilgisini de gösterir. Sicil ve temsilci bilgisi sayfada yoktur.

## Çerez onay bandı

Siteyi ilk kez açan ziyaretçi alt kenarda bir onay bandı görür. Bant ekranın yüzde 30 ile 45 arasını kaplar. Bantta üç düğme vardır:

- "Tümünü kabul et" düğmesi bütün kategorilere onay verir.
- "Tümünü reddet" düğmesi bütün kategorileri reddeder. Bu iki düğme aynı büyüklükte ve aynı renktedir. GDPR bunu ister.
- "Ayarlar" düğmesi kategorileri açar. Zorunlu kategori her zaman açıktır. İstatistik ve pazarlama kategorilerini ziyaretçi seçer.

Seçim yalnız ziyaretçinin tarayıcısında saklanır. Saklama adı `corecore-consent` olur. Seçim hiçbir sunucuya gitmez. Ziyaretçi alt bilgideki "Çerez ayarları" bağlantısıyla bandı yeniden açar.

Kod seçimi `window.consent` üzerinden okur. Seçim değişince `consentchange` olayı gelir.

## Ziyaret ölçümü

Sahip 26 Aralık 2026 Cumartesi günü yeni bir karar verdi. Site ziyaretleri üç araçla ölçer: Google Analytics 4, Yandex Metrica ve Microsoft Clarity. Üç aracı da Google Tag Manager yükler. Bu karar eski "site çerez ve ölçüm aracı kullanmaz" kararının yerine geçer.

- Kapsayıcı numarası `GTM-5KW82K7S` olur. Numara gizli değildir. Numara yalnız `src/site.config.mjs` dosyasındaki `GTM_ID` satırında durur.
- Ziyaretçi karar vermeden önce site hiçbir şey yüklemez. Site o zaman çerez de bırakmaz.
- Ziyaretçi reddederse de site hiçbir şey yüklemez ve çerez bırakmaz.
- Ziyaretçi "İstatistik" ya da "Pazarlama" kategorisine onay verirse bant Google Tag Manager'ı yükler. Bant önce Google'ın onay modunda her şeyi "denied" yapar. Sonra ziyaretçinin seçimini bildirir.
- Ziyaretçi onayı geri alırsa bant Google Tag Manager'a hemen "denied" bildirir. Bant sonra ölçüm çerezlerini siler. Sayfa yeniden yüklenmez.
- Yükleyici kod `src/components/ConsentBanner.astro` dosyasındadır. Testler `tests/measurement.spec.ts` dosyasındadır. Testler gerçek ağa çıkmaz.

Kapsayıcı yayımlandı. Üç etiket de `analytics_storage` onayını ister. Clarity etiketi yüklenince onay alır. Clarity, `consent_analytics` değeri `false` olan `consent_update` olayında onayı kaybeder. Google Analytics 4 olay verilerini 14 ay saklar. Google Signals ve reklam bağlantıları kapalıdır. Yandex Metrica ziyaret kaydı kapalıdır. `_ym_isad` çerezi 20 saat kalır. Yeni bir araç gelirse önce iki yasal sayfayı güncelleyin. Bu sayfalar çerez politikası ve gizlilik bildirimidir.

Bandın metinleri `src/i18n` klasöründeki dosyalarda `consent` başlığı altındadır. Bandın kodu `src/components/ConsentBanner.astro` dosyasındadır.

## Çerez politikası

Çerez politikası `src/content/pages/cookies.yaml` dosyasındadır. Metin sitenin gerçek davranışını anlatır. Bu, sahibin 26 Aralık 2026 Cumartesi günkü kararıdır.

- Tarayıcı iki kaydı yalnız ziyaretçinin cihazında tutar: `corecore-consent` ve `corecore-theme`.
- Onay yoksa site çerez bırakmaz.
- İstatistik onayından sonra üç aracın çerezleri oluşur. İkinci tablo bu çerezleri sağlayıcı, amaç ve süreyle gösterir.
- Tabloda yalnız gerçekten kullanılan araçların çerezleri durur. Kullanılmayan bir sağlayıcı yazılmaz. Bir test bunu denetler.

Sahip, avukatın bu metni onayladığını 27 Aralık 2026 Pazar günü bildirdi. Metnin anlamı değişirse yeniden avukata gösterin.

Gizlilik bildirimi çerez politikasına bağlantı verir.

## Bölüm türleri

Her sayfa `sections` listesinden oluşur. Bir bölümün türünü `type` satırı belirler. Bölümün metinleri aynı dosyanın `texts` alanındadır. Kullanabileceğiniz türler şunlardır:

- `prose` türü düz metin gösterir.
- `stats` türü büyük rakamlar gösterir.
- `features` türü özellikleri kartlarla gösterir.
- `iconlist` türü simgeli kısa bir liste gösterir.
- `bento` türü farklı boyutlarda kutular gösterir. Bir kutu `size: wide` ile geniş olur. Kutuya `photo` ile fotoğraf eklenir.
- `tabs` türü sekmeler gösterir. Her sekmenin başlığı ve metni vardır.
- `compare` türü bir karşılaştırma tablosu gösterir. Hücre değeri `yes`, `no` ya da `partial` olur. Yazı gereken hücrede `{ text: kimlik }` kullanın.
- `quote` türü büyük bir alıntı gösterir. `pullquote` türü metin içinde vurgulu bir alıntı gösterir.
- `statusboard` türü bir durum panosu gösterir. Durum `operational`, `monitoring` ya da `planned` olur.
- `certs` türü sertifika kartları gösterir. Durum `valid`, `audit` ya da `planned` olur.
- `roles` türü açık pozisyonları tabloyla gösterir. Tablo `jobs` klasöründen kendiliğinden dolar.
- `steps`, `faq`, `milestones`, `team`, `offices`, `pricing`, `table`, `cards`, `logos`, `testimonials` ve `cta` türleri önceden vardı.

Bir bölümün arka planı `band: true` ile renklenir. Uydurma bilgi taşıyan bölüme `demo: true` yazın.

Liste sayfaları kayıtları kendiliğinden gösterir. Çözümler fotoğraflı kutularla görünür. Kutudaki sonuç satırı kaydın `outcome` alanından gelir. Kullanım örneği kartı, örneğin ilk rakamını büyük gösterir. Kaynaklar sayfasında türe göre süzme düğmeleri vardır. Haberler sayfası en yeni haberi büyük gösterir. Diğer haberler tarih sırasıyla altta durur.

## Formlardaki seçim kutuları

Formlarda konu seçimi açılır bir kutudur. Kutu klavyeyle de çalışır. JavaScript kapalıysa aynı seçim düğmelerle yapılır. Seçenekleri `src/lib/forms.mjs` dosyası belirler. Seçeneklerin adları `src/i18n` dosyalarındadır.

## Renkler

Sitenin ana rengi turkuaz yeşildir. Renk kodu `#1DB992` olur. Bu renk düğmelerin dolgusunda kullanılır. Düğme yazısı koyu renktir. Bağlantılar ve küçük yazılar daha koyu bir yeşil kullanır. Bu renk kodu `#0B7258` olur. Böylece yazılar okunaklı kalır.

Bütün renkler `src/styles/tokens.css` dosyasındadır. Bileşenler renkleri yalnız bu dosyadan alır.

## AtonotA

AtonotA, ürüne ve kimlik ürününe yatırım yapan holdingdir. Yatırım hikâyesi yatırımcı ilişkileri sayfasındadır. Şirket sayfası ve kurumsal yönetim sayfası da AtonotA'yı anlatır. Haberler arasında bir yatırım duyurusu vardır. Bu sayfalardaki rakamlar, tarihler ve alıntılar örnektir. Hepsi `demo: true` taşır. Yayından önce gerçek bilgilerle değiştirin.

## İş ilanları

İş ilanları `src/content/jobs` klasöründedir. Her ilanın adı üç parçadan oluşur: seviye, teknoloji alanı ve görev. Örneğin "Kıdemli Python Backend Geliştirici" böyle bir addır. Altyapı ürünlerinin adlarını hiçbir yere yazmayın. Beklentiler bölümünde yalnız kategori ve dil adları kullanın. Örneğin "ERP sistemleri" ya da "Python" yazın.

Her ilanda `level` satırı vardır. Bu satır `junior`, `mid`, `senior` ya da `lead` olur. Kariyer sayfasındaki tablo seviyeyi ayrı bir sütunda gösterir. Ziyaretçi tabloyu seviyeye göre süzebilir. Süzme JavaScript olmadan da çalışır.

Bir ilanın adresini değiştirirseniz eski adresi `old_slugs` satırına yazın. Site eski adreste küçük bir yönlendirme sayfası üretir. Bu sayfa ziyaretçiyi yeni adrese gönderir.

## Onay kutusu ve form ölçüleri

Formlardaki onay kutusu sitenin kendi tasarımıdır. Kutunun boyu, köşesi ve kutuyla yazı arasındaki boşluk ortak ölçülerden gelir. Bu ölçüler `src/styles/global.css` dosyasının başındadır. Adları `--control-box`, `--r-control`, `--gap-control`, `--r-card` ve `--pad-card` olur. Bütün form alanları aynı köşe ölçüsünü kullanır. Bütün kartlar da aynı köşe ve iç boşluk ölçüsünü kullanır.

## Soru başlıkları

Okurun kendi yaptığı işi soran başlık birinci tekil kişiyle yazılır. Örneğin "Nasıl katkı sağlarım?" doğrudur. "Nasıl katkı verirsiniz?" yanlıştır. Okurun şirkete sorduğu soru "siz" diye yazılır. Örneğin "Hangi dillerde çalışıyorsunuz?" doğrudur. Metnin gövdesi okura "siz" diye seslenir.

## Fotoğraflı geniş bantlar

Fotoğraflı bant, sayfanın bir ucundan öbür ucuna uzanan bir bölümdür. Bantta bir fotoğraf, koyu bir katman, bir başlık, kısa bir metin ve bir düğme vardır. Düğme okuru bir sonraki adıma götürür. Örneğin iletişim, tanıtım, ürünler ya da kariyer sayfasına götürür.

Sayfayı kaydırınca fotoğraf ekranda durur. Bant fotoğrafın üstünden kayar. Bant, sabit bir resme açılan bir pencere gibi görünür. Ziyaretçi hareketi azaltmayı seçtiyse fotoğraf durur ve yalnız bandın içinde görünür. JavaScript kapalıysa da fotoğraf bandın içinde durur.

Bantların bütün ayarları `src/data/photo-bands.yaml` dosyasındadır. Dosyada dört bölüm vardır:

1. `bands` bölümü bantları ve üç dildeki metinlerini tutar. Her bandın bir fotoğrafı ve bir yerleşimi vardır.
2. `cta` bölümü, sayfanın kendi çağrı bölümüne bir fotoğraf verir. Bu bölümün metni sayfanın kendi dosyasında kalır.
3. `pages` bölümü sayfalara ek bant koyar. `after` satırı bandın hangi bölümden sonra geleceğini söyler.
4. `details` bölümü ayrıntı sayfalarına bir bant koyar. Örneğin her ürün sayfası bir bant alır.

Yerleşim `start`, `end`, `center` ya da `split` olur. `start` yazarsanız metin solda durur. `end` yazarsanız metin sağda durur. `center` yazarsanız metin ortada durur. `split` yazarsanız metnin yanında büyük bir rakam durur.

Bir fotoğraf aynı sayfada iki kez görünmez. Fotoğraf sayfada zaten varsa site `alt_photos` listesindeki sıradaki fotoğrafı seçer. Boş fotoğraf kalmazsa derleme durur ve nedenini yazar.

Uydurma rakam taşıyan bant `demo: true` satırını taşır. Örnek içerik listesi bu bantları da gösterir.

Bugün bantlar şu sayfalarda durur:

- Ana sayfada üç bant var. Tanıtım bandı "Neden" bölümünden sonra gelir. Güven bandı müşteri sözlerinden sonra gelir. İletişim bandı sayfanın sonundadır.
- Ürünler sayfasında müşteri hikâyeleri bandı karşılaştırmadan sonra gelir. İletişim bandı sayfanın sonundadır.
- Hizmetler sayfasında rehberler bandı "Neler dahil" bölümünden sonra gelir. İletişim bandı sayfanın sonundadır.
- Çözümler sayfasında müşteri hikâyeleri bandı rakamlardan sonra gelir. İletişim bandı sayfanın sonundadır.
- Müşteri hikâyeleri sayfasında ürünler bandı rakamlardan sonra gelir. İletişim bandı sayfanın sonundadır.
- Kaynaklar sayfasında tanıtım bandı listeden sonra gelir.
- Haberler sayfasında ekip bandı listeden sonra gelir. Basın bandı sayfanın sonundadır.
- Hakkımızda sayfasında kariyer bandı rakamlardan sonra gelir. İletişim bandı sayfanın sonundadır.
- Kariyer sayfasında ekip bandı yan haklardan sonra gelir.
- İş ortaklığı sayfasında müşteri hikâyeleri bandı ortaklık türlerinden sonra gelir. İletişim bandı sayfanın sonundadır.
- Tedarikçiler sayfasında güven bandı koşullardan sonra gelir. İletişim bandı sayfanın sonundadır.
- Güven merkezinde destek bandı rapordan sonra gelir. Görüşme bandı iş sürekliliğinden sonra gelir.
- Destek sayfasında rehberler bandı destek düzeylerinden sonra gelir.
- Sorumluluklarımız sayfasında kariyer bandı rakamlardan sonra gelir.
- Kurumsal yönetim sayfasında yatırımcı bandı politikalardan sonra gelir.
- Yatırımcı ilişkileri sayfasında üç bant var. Ekip bandı fonlardan sonra gelir. Güven bandı zaman çizelgesinden sonra gelir. İletişim bandı sayfanın sonundadır.
- Her ayrıntı sayfası bir bant alır. Ürün, hizmet, çözüm, müşteri hikâyesi, rehber, haber ve iş ilanı sayfaları buna dahildir.

Yasal sayfalarda, iletişim sayfasında, site haritasında ve teşekkür sayfasında bant yoktur. Bu sayfalarda okurun işi bellidir. Bant bu işi böler.

## Hareket ve kaydırma

Sitedeki hareketler kısa ve sakindir. Bütün hareketler aynı eğriyi ve aynı ortak süreleri kullanır. Ziyaretçi hareketi azaltmayı seçtiyse hareketler durur. Sayfanın içeriği yine tam görünür.

- Kart, sayfa başı ve ana sayfa fotoğrafları kaydırırken çerçevelerinin içinde yavaşça yukarı kayar. Çerçeve yerinde durur.
- Bölüm başlıkları, kartlar ve rakamlar ekrana ilk girdiklerinde hafifçe yükselir ve belirir. İlk ekrandaki içerik hiç gizlenmez.
- Kartın üstüne gelince kart biraz yükselir. Kartın fotoğrafı da biraz büyür. İmleç çekilince kart eski yerine döner.
- Düğmeye basınca düğme biraz aşağı iner. Düğmedeki ok imleç gelince öne kayar.
- Sayfa kayınca üst bilgi çubuğunun gölgesi koyulaşır.

### Logo

Üst bilgideki ve alt bilgideki logo hareketlidir. Logo sayfa açılınca bir kez oynar. Hareket bir saniyeden kısa sürer. İmleç logonun üstüne gelince logo yeniden oynar. Klavyeyle logo bağlantısına gelince de yeniden oynar.

Logonun bütün çizimi `src/components/Logo.astro` dosyasındadır. Resmî hareketli logo gelince yalnız bu dosya değişir. Sayfalara dokunmanız gerekmez.

### Açılan parçaların arkası

Üst menü, açılır liste, telefon menüsü ve çerez ayarları açılınca sayfanın geri kalanı hafifçe bulanıklaşır. Sayfa biraz da kararır. Bulanık alana dokunursanız açılan parça kapanır. Escape tuşu da açılan parçayı kapatır.

### Yapışkan yan sütunlar

Bazı sayfalarda yan sütun ekranda kalır. Metin kayarken yan sütun yerinden ayrılmaz. Bu davranış yalnız geniş ve yeterince yüksek ekranlarda çalışır. Telefonda sütunlar alt alta durur ve hiçbir şey yapışmaz.

Bugün şu yerlerde yapışkan bir parça vardır:

1. Rehber ve haber sayfalarında fotoğraf ve "Bu sayfada" listesi yan sütunda kalır. Örneğin "Geliştiriciler için ilk adımlar" sayfasında dizüstü bilgisayar fotoğrafı metin boyunca görünür.
2. İş ilanlarında "Bu sayfada" listesi ve "Başvur" düğmesi yan sütunda kalır.
3. Yasal sayfalarda "Bu sayfada" listesi yan sütunda kalır. Örneğin gizlilik bildirimi ve çerez politikası böyledir. Yasal metni en az iki bölümlü olan her sayfa bu listeyi alır.
4. Ürün sayfalarında her yetenek grubunun başlığı ve özeti, uzun yetenek listesinin yanında kalır.
5. Mimari sayfasında çizim, açıklama metni kayarken yanında kalır.

"Bu sayfada" listesi okunan bölümü koyu yazıyla gösterir. Uzun okuma sayfalarında üst bilginin altında ince bir ilerleme çizgisi vardır. Çizgi sayfanın ne kadarının okunduğunu gösterir. Ekran okuyucu bu çizgiyi okumaz.

Şu yerlerde yapışkan parça kullanmadık:

- Fiyat bölümünde planlar yan yana durur. Uzun bir özellik listesi yoktur. Bu yüzden plan özetinin yapışması gerekmez.
- İletişim formunun yanında ayrı bir sütun yoktur. Form tek sütundur.
- Kart listeleri ve fotoğraflı bantlar tam genişliktedir. Bunlarda yan sütun yoktur.

## Beyaz etiket: altyapı adları sitede geçmez

Sitede kullandığımız yazılımların ve sağlayıcıların adları geçmez. Bu kural sahibin kararıdır. Saldırganlar bir sitenin hangi yazılımla çalıştığını arama motorlarında arar. Biz bu bilgiyi vermeyiz.

Ad yerine işin türünü yazın. Örneğin şu sözleri kullanın:

- "uygulama çatısı" ya da "Anwendungs-Framework" ya da "application framework".
- "ERP" ve "İK yönetimi".
- "kiracı ve site yönetimi".
- "Almanya'daki veri merkezleri (AB)".
- "kimlik ve erişim yönetimi".

Açık standartların adları kalır. Örneğin OIDC, OAuth 2.0, SAML ve TOTP yazılabilir. Programlama dilleri de yazılabilir. Örneğin Python ve TypeScript yazılabilir.

Bir denetim bu kuralı korur. Komut `npm run check:white-label` olur. Denetim `src` klasörünü ve derlenmiş siteyi tarar. Yasak bir ad bulursa derleme durur. Yasak adlar depoda açık yazılmaz. Depoda yalnız adların özeti (SHA-256) durur. Listeye yeni bir ad eklemek için `node scripts/white-label.mjs hash <ad>` komutunu çalıştırın. Çıkan özeti `scripts/white-label-hashes.json` dosyasına ekleyin.
