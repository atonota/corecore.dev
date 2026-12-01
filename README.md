# corecore.dev

Bu depo, ürünün geliştiriciler ve teknik alıcılar için yazılan sitesidir. Site Astro ile üretilir. Site GitHub Pages üzerinde yayımlanacak.

## Diller

Site üç dilde yayımlanır:

1. Almanca (`/de`). Varsayılan ve kaynak dil budur.
2. İngiliz İngilizcesi (`/en-gb`).
3. Türkçe (`/tr`).

Kök adres ziyaretçiyi Almanca ana sayfaya gönderir. GitHub Pages gerçek bir 301 yönlendirmesi veremez. Bu yüzden kök sayfa `meta refresh` kullanır. Gerçek 301 için ileride bir vekil sunucu veya alan adı sağlayıcısı gerekir. Site, tarayıcı diline veya konuma göre yönlendirme yapmaz.

## Komutlar

1. Bağımlılıkları kurun: `npm ci`
2. Siteyi derleyin: `npm run build`
3. Siteyi yerelde açın: `npm run preview`
4. Testleri çalıştırın: `npx playwright test --project=chromium`
5. Yalancı yerelleştirme testini çalıştırın: `npm run build:pseudo && npm run test:pseudo`
6. Betik testlerini çalıştırın: `npm run test:scripts`
7. Örnek içerik listesini üretin: `npm run demo:report`
8. Yayın kilidini denetleyin: `npm run check:publish`
9. Fotoğraf kaynak listesini üretin: `npm run images:credits`

## İçerik

İçeriğin nasıl düzenleneceği `ICERIK.md` dosyasında yazılı.

Sayfa metinleri üç dilde zengin ve edebi bir dille yazıldı. Bu, site sahibinin 1 Aralık 2026 Salı günkü kararıdır. Türkçe sayfa metinleri de bu üsluptadır. Yalın Türkçe kuralı bu sitenin sayfa metinlerine uygulanmaz. Bu kural `ICERIK.md` gibi site sahibine yazılan belgelerde sürer. `npm run audit:tr` komutu Türkçe metni dışarı çıkarır. Bu çıktı artık yalnız yazım ve dil karışması denetimi için kullanılır.

## Fotoğraflar

Sitede ücretsiz fotoğraf sitelerinden indirilen fotoğraflar var. Fotoğraflar `src/assets/images` klasöründedir. Her fotoğrafın kaynağı `src/data/images.yaml` dosyasındadır. Kaynak listesi `GORSEL-KAYNAKLARI.md` dosyasındadır.

Astro her fotoğrafı derlemede AVIF, WebP ve JPEG biçimlerine çevirir. Her biçimden birkaç genişlik üretir. Tarayıcı ekrana uyan dosyayı seçer. Site başka bir sunucudan fotoğraf istemez.

## Lisans

Kod MIT lisanslıdır. Ayrıntı `LICENSE` dosyasındadır.
