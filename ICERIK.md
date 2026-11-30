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

## Yayından önce yapılacaklar

`npm run check:publish` komutu yayın kilididir. Komut şu durumlarda hata verir:

- Sitede `demo: true` işaretli bir içerik kaldıysa.
- İletişim formunun gönderim adresi boşsa.
- Şirketin yasal bilgileri boşsa.

GitHub üzerindeki yayın akışı bu komutu çalıştırır. Komut hata verirse site yayımlanmaz.

Kilidi açmak için şu adımları izleyin:

1. Bütün örnek içerikleri değiştirin ve `demo: true` satırlarını silin.
2. `src/site.config.mjs` dosyasında `legal_company_name`, `registered_address` ve `registration_number` alanlarına gerçek bilgileri yazın. Bugün bu alanlarda "Muster" ile başlayan örnek değerler var. Sonra aynı bölümdeki `demo: true` satırını silin. Alt bilgideki telif satırı şirket adından ve yıldan oluşur.
3. Aynı dosyada `contact_channels.form_endpoint` alanına formların gönderileceği adresi yazın.
4. Gerekirse `social_links` listesine gerçek profil adreslerini ekleyin.
5. Form adresi dolunca gizlilik bildirimindeki "Formlar" bölümünü güncelleyin. Bugün bu bölüm formların veri göndermediğini söylüyor.
6. `npm run check:publish` komutunu çalıştırın. Komut hata vermemelidir.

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
