# Parla'yı iPhone'unda kullanmak: ücretsiz kişisel kurulum

Bu rehber Parla'yı **yalnızca senin kullanacağın**, **tamamen ücretsiz** bir uygulama olarak internete koymak ve iPhone'una eklemek içindir.

## Ne alıyorsun?

Kurulum varsayılan olarak **ücretsiz kişisel mod**da çalışır:

- **Uygulamanın sahibi sensin:** ilk açılan hesap uygulamanın sahibi olur, ardından yeni kayıt kapanır. Adresi biri bulsa bile hesap açamaz.
- **Her şey açık ve sınırsız:** bütün seviyeler ve bütün ücretsiz özellikler açık. Ödeme yok, plan yok, günlük ya da dakikalık sınır yok.
- **Ücretli hiçbir şey görünmez:** yapay zekâ öğretmeni, yapay zekâ ile rol yapma, yazma geri bildirimi, premium ses, bulut telaffuz puanlaması ve plan/ödeme sayfası gizlidir. Kodları duruyor ama anahtar girilmedikçe görünmezler.

Ücretsiz olarak öğrenmek için kullanacakların:

- Seviye tespiti, ders yolu ve her derste alıştırmalar
- Türkçe dil bilgisi açıklamaları
- Akıllı tekrar: unutmak üzere olduğun kelime ve yapıları zamanında geri getirir
- Okuma ve dinleme kütüphanesi
- Akademiler
- Konuşma ve telaffuz laboratuvarı: iPhone'un kendi sesi ve konuşma tanıması
- İlerleme, başarımlar ve bildirimler

## Ne gerekiyor?

| Ne | Ne işe yarar | Ücret |
|---|---|---|
| **GitHub** | Kodun kalıcı olarak saklandığı yer | Ücretsiz |
| **Vercel** (Hobby) | Uygulamayı internette çalıştırır, sana bir adres verir | Kişisel kullanım için ücretsiz |
| **Neon** (Vercel'in içinden) | İlerlemeni saklayan veritabanı | Ücretsiz planı tek kişiye fazlasıyla yeter |

Kredi kartı ya da API anahtarı gerekmiyor. Kurulum ekranlarında **hiçbir ayar yazman gerekmiyor**.

## 1. Kodu GitHub'a koymak

1. github.com adresinde ücretsiz bir hesap aç (yoksa).
2. **https://claude.ai/connect-github** adresinden Claude'a GitHub erişimi ver.
3. GitHub'da **boş ve gizli (Private)** bir depo oluştur, adı `parla` olsun. README ya da başka bir dosya ekleme.
4. Deponun adını Claude'a yaz (örneğin `kullaniciadin/parla`). Kodu oraya Claude yükler.

## 2. Vercel'de yayınlamak

1. **vercel.com** adresinde **Continue with GitHub** ile kayıt ol. Plan sorulursa **Hobby**'yi seç.
2. **Add New… → Project**'e dokun, `parla` deposunu **Import** et ve **Deploy**'a bas.
   - **İlk yayının hata vermesi normal:** henüz veritabanı yok. Hata kaydında "DATABASE_URL is not set" yazar.
3. Projenin **Storage** sekmesinde **Create Database → Neon**'u seç.
   - Bölge olarak **Frankfurt (eu-central-1)**'i seç.
   - Veritabanını projeye **Connect** ile bağla. Bağlantı ayarı projeye kendiliğinden eklenir.
4. **Deployments** sekmesinde son yayının menüsünden **Redeploy**'a bas. Bu sefer uygulama açılır.
5. Vercel sana `https://parla-xxxx.vercel.app` gibi bir adres verir.

## 3. iPhone'a kurmak

1. Adresi **Safari**'de aç. Doğrudan kayıt ekranı gelir.
2. **Hemen hesabını aç.** İlk hesap uygulamanın sahibi olur.
3. Safari şifreyi kaydetmeyi önerince kabul et. E-posta bağlı olmadığı için "şifremi unuttum" ile şifre sıfırlanamıyor.
4. Alttaki **Paylaş** düğmesine (yukarı ok olan kare) dokun, **Ana Ekrana Ekle → Ekle**'yi seç.
5. Bundan sonra ana ekrandaki **Parla** simgesinden aç.
6. Konuşma alıştırmalarında mikrofon izni istenince **İzin ver**'e dokun.

## Bilmen gerekenler

- **İnternet gerekir:** uygulama çevrimdışı çalışmaz.
- **Konuşma tanıma:** bunu iPhone'un kendisi (Apple) yapar. Ana ekran simgesinden açınca mikrofon çalışmazsa aynı adresi Safari'de açıp dene.
- **İçerik:** İngilizce Pre-A1'den C2'ye kadar tam bir yol. İspanyolca, Almanca, Fransızca, Rusça, Arapça ve Çince şimdilik başlangıç seviyesinde (A1–A2).
- **Henüz denenmedi:** uygulama gerçek bir Vercel ya da Neon hesabında henüz denenmedi. Testler bu makinede, gerçek bir PostgreSQL 16 sunucusunda ve iPhone boyutunda bir ekranda yapıldı. Bir sorun çıkarsa ekran görüntüsünü ya da Vercel'deki hata kaydını Claude'a göster.
- **Verilerin:** Ayarlar → **Verilerimi indir** ile istediğin zaman ilerlemenin bir kopyasını alabilirsin.
- **Sonradan yapay zekâ:** ileride istersen Vercel'e `ANTHROPIC_API_KEY` ekleyerek yapay zekâ öğretmenini açabilirsin. Bu ücretlidir ve tamamen isteğe bağlıdır.
