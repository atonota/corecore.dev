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

## İçerik

İçeriğin nasıl düzenleneceği `ICERIK.md` dosyasında yazılı.

## Lisans

Kod MIT lisanslıdır. Ayrıntı `LICENSE` dosyasındadır.
