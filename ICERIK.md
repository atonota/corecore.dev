# İçerik nasıl düzenlenir?

Bu belge site sahibi için yazıldı. Belge, sitedeki metinleri nasıl değiştireceğinizi anlatır.

## İçerik nerede durur?

Her sayfa ve her kayıt tek bir dosyadır. Dosyalar `src/content` klasöründedir.

- `pages` klasöründe sabit sayfalar durur. Ana sayfa, şirket, iletişim ve yasal sayfalar buradadır.
- `products` klasöründe ürünler durur.
- `services` klasöründe hizmetler durur.
- `solutions` klasöründe çözümler durur.
- `customer_stories` klasöründe müşteri hikâyeleri durur.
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

1. Listeyi üretin: `npm run demo:report`. Liste `DEMO-ICERIK-LISTESI.md` dosyasına yazılır. Listede taslak kayıtlar da vardır. Taslak kayıtlar sitede görünmez. Yayın kilidi taslak kayıtları da sayar.
2. Listedeki dosyayı açın.
3. Örnek metni gerçek bilgiyle değiştirin. Bunu üç dilde de yapın.
4. `demo: true` satırını silin.
5. Siteyi derleyin ve kontrol edin: `npm run build && npm run preview`.

## Fotoğraflar nasıl değiştirilir?

Sitedeki fotoğraflar ücretsiz fotoğraf sitelerinden indirildi. Hepsi örnek içeriktir. Yayın kilidi her fotoğrafı sayar.

Fotoğraf dosyaları `src/assets/images` klasöründedir. Her fotoğrafın bilgisi `src/data/images.yaml` dosyasındadır. Bu dosyada her fotoğrafın bir kimliği vardır. Örneğin ana sayfanın fotoğrafının kimliği `hero-team-laptop` olur.

Sayfalar fotoğrafı kimliğiyle çağırır. Bir kaydın kendi fotoğrafı `image:` satırındadır. Ekip, müşteri sözü ve ofis kartlarındaki fotoğraf `photo:` satırındadır.

Bir fotoğrafı değiştirmek için şu adımları izleyin:

1. Yeni fotoğrafı `src/assets/images` klasöründeki doğru alt klasöre koyun. Dosya adında küçük harf, rakam ve tire kullanın. Fotoğrafın uzun kenarı en çok 2400 piksel olsun.
2. `src/data/images.yaml` dosyasında o fotoğrafın kaydını açın.
3. `file` satırına yeni dosyanın adını yazın.
4. Kaynak bilgilerini yazın. Bu bilgiler `page`, `author`, `author_page`, `licence` ve `downloaded` satırlarıdır.
5. Fotoğraf sizinse `licence` satırına `Own photo` yazın. `page` satırına fotoğrafın nereden geldiğini kısaca yazın.
6. `alt` bölümüne fotoğrafın kısa açıklamasını üç dilde yazın. Görme engelli okurlar bu metni dinler.
7. Fotoğraf yayına hazırsa `demo: true` satırını silin. Hazır bir fotoğrafı bırakırsanız aynı kayda `approved: true` yazın. Yayın kilidi onaysız hazır fotoğrafı saymaya devam eder.
8. Kaynak listesini yenileyin: `npm run images:credits`. Liste `GORSEL-KAYNAKLARI.md` dosyasına yazılır.
9. Siteyi derleyin ve kontrol edin: `npm run build && npm run preview`.

Site her fotoğrafı kendisi küçültür. Telefon küçük dosyayı alır. Geniş ekran büyük dosyayı alır. Bunun için ek bir iş yapmanız gerekmez.

### Kişi fotoğrafları neden yayımlanamaz?

Ekip kartlarında ve müşteri sözlerinde bir ad, bir unvan ve bir fotoğraf yan yana durur. Bugün bu fotoğraflar hazır fotoğraflardır. Fotoğraftaki kişi o adın sahibi değildir. Bu kişi o sözü de söylemedi.

Böyle bir fotoğrafı yayımlarsanız ziyaretçi yanılır. Fotoğraftaki kişinin de hakkı zarar görür. Pexels lisansı bunu açıkça yasaklar. Unsplash da bunu yapmamanızı önerir. Bu yüzden kişi fotoğraflarını yalnız Unsplash'ten seçtik. Yayın kilidi de bu fotoğrafları durdurur.

Yayından önce şunu yapın:

1. Her kişi fotoğrafını o kişinin gerçek fotoğrafıyla değiştirin.
2. Kişiden fotoğrafın sitede kullanılması için izin alın.
3. Gerçek kişi yoksa o kartı siteden kaldırın.

## Yayından önce yapılacaklar

`npm run check:publish` komutu yayın kilididir. Komut şu durumlarda hata verir:

- Sitede `demo: true` işaretli bir içerik kaldıysa. Fotoğraflar da bu içeriğe dahildir.
- İletişim formunun gönderim adresi boşsa.
- Şirketin yasal bilgileri boşsa.

Bu sıkı kilit, örnek içerik kalmayınca geçerli olur. Örnek içerik kaldıkça yayın akışı aşağıdaki örnek içerik modunu denetler.

Kilidi açmak için şu adımları izleyin:

1. Bütün örnek içerikleri değiştirin ve `demo: true` satırlarını silin.
2. `src/site.config.mjs` dosyasında `legal_company_name`, `registered_address` ve `registration_number` alanlarına gerçek bilgileri yazın. Bugün bu alanlarda "Muster" ile başlayan örnek değerler var. Sonra aynı bölümdeki `demo: true` satırını silin. Alt bilgideki telif satırı şirket adından ve yıldan oluşur.
3. Aynı dosyada `contact_channels.form_endpoint` alanına formların gönderileceği adresi yazın.
4. Gerekirse `social_links` listesine gerçek profil adreslerini ekleyin.
5. Form adresi dolunca gizlilik bildirimindeki "Formlar" bölümünü güncelleyin. Bugün bu bölüm formların veri göndermediğini söylüyor.
6. `npm run check:publish` komutunu çalıştırın. Komut hata vermemelidir.

## Örnek içerikle yayın

Site sahibi 1 Aralık 2026 Salı günü sitelerin hemen yayımlanmasına karar verdi. Sitede hâlâ örnek içerik var. Bu yüzden site şimdilik örnek içerik modunda yayımlanır.

Site `https://corecore.dev` adresinde yayımlanır. Adres alan adının köküdür.

Örnek içerik modunda site şunları yapar:

- Her sayfanın en üstünde ince bir şerit görünür. Şerit, sitenin yapım aşamasında olduğunu söyler. Şerit sayfanın dilinde yazılır.
- Her sayfada `noindex` etiketi bulunur. Bu etiket, sayfanın arama sonuçlarına girmesini engeller.
- `robots.txt` dosyası arama motorlarının siteyi taramasını yasaklar.
- Formlar hiçbir veri göndermez.

Bu mod kendiliğinden açılır ve kapanır. Tek bir `demo: true` işareti kalsa bile mod açık kalır. Bütün örnek içerikleri değiştirdiğinizde şerit ve `noindex` etiketi kendiliğinden kalkar. Sonra sıkı yayın kilidi geçerli olur.

GitHub üzerindeki yayın akışı şu komutu çalıştırır: `npm run check:publish -- --demo-public`. Komut derlenen her sayfada şeridi ve `noindex` etiketini arar. Biri eksikse site yayımlanmaz. Örnek içerik kalmadıysa komut sıkı kilidi uygular.

Şeridin metni `src/i18n` klasöründeki üç dosyada `demo` bölümündedir.

## Formlar nasıl çalışır?

Form gönderim adresi boşken formlar örnek modda çalışır. Bu modda form hiçbir veri göndermez. Ziyaretçi formu gönderince yalnız teşekkür sayfası açılır.

Gönderim adresini yazınca formlar bu adrese veri gönderir.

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

Almanca yayın için Impressum sayfası gerekir. Sayfa `src/content/pages/impressum.yaml` dosyasındadır. Sayfadaki şirket bilgileri bugün yer tutucudur. Gerçek şirket bilgilerini yayından önce yazın.
