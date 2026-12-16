import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { Logo } from "@/components/ui/logo";

export const metadata: Metadata = { title: "Gizlilik · Privacy" };

type Section = { h: string; p: string[] };

const TR: Section[] = [
  { h: "Veri sorumlusu", p: ["Bu uygulamayı işleten kuruluş veri sorumlusudur. İletişim bilgileri işletmeci tarafından yayına alınmadan önce bu bölüme eklenmelidir."] },
  {
    h: "Hangi verileri işliyoruz?",
    p: [
      "Hesap: e-posta, görünen ad, şifrenin geri döndürülemez özeti (scrypt). Şifrenin kendisi hiçbir zaman saklanmaz.",
      "Öğrenme verileri: ders ilerlemesi, alıştırma cevapları, hata kalıpları, tekrar kartlarının hafıza durumu, XP ve seri bilgileri. Bunlar yalnızca sana kişiselleştirilmiş öğrenme sunmak için kullanılır.",
      "Rıza kayıtları: hangi izni ne zaman verdiğin ya da geri aldığın (KVKK md. 5 / GDPR md. 7).",
    ],
  },
  {
    h: "Ses ve mikrofon",
    p: [
      "Konuşma alıştırmaları yalnızca mikrofon iznini açarsan çalışır. Varsayılan olarak ses kaydı sunucularımızda saklanmaz; yalnızca tanınan metin ve puan pratik geçmişin için kaydedilir.",
      "Tarayıcı tabanlı konuşma tanıma kullanıldığında ses, tarayıcı sağlayıcın tarafından işlenebilir (ör. Chrome'da Google).",
      "Yapay zekâ öğretmeninin sesli modunda sesin tarayıcında metne çevrilir; öğretmene yazılı mesaj gibi yalnızca bu metin gönderilir, ses gönderilmez. Mesajın sesli modda söylendiği bilgisi de saklanır.",
      "Ses birimi (fonem) düzeyinde telaffuz değerlendirmesi yalnızca işletmeci Microsoft Azure AI Speech'i bağladığında, planın bunu içerdiğinde ve sen ayrıca izin verdiğinde çalışır. Bu durumda laboratuvardaki kısa kayıt (en fazla 15 saniye) puanlanmak için Azure'a bir kez gönderilir; Parla sesi saklamaz veya kaydetmez, yalnızca puanları ve tanınan metni saklar. Bu izni Ayarlar'dan geri alabilirsin.",
      "Premium seslendirme (ElevenLabs) açıksa, sesli okunacak ders veya öğretmen metni ses üretmek için ElevenLabs'e gönderilir; senin sesin gönderilmez.",
    ],
  },
  {
    h: "Yapay zekâ özellikleri",
    p: [
      "Yapay zekâ öğretmeni ve yazı geri bildirimi yalnızca açık rızanla ve işletmeci bir yapay zekâ sağlayıcısı (Anthropic) bağladığında çalışır. Mesajların cevap üretmek için sağlayıcıya gönderilir. İzni istediğin an Ayarlar'dan kapatabilirsin.",
    ],
  },
  {
    h: "Ödemeler ve abonelik",
    p: [
      "Ücretli bir plan seçersen ödeme Stripe tarafından işlenir. Kart bilgilerin bize hiç ulaşmaz; Stripe'a hesabının kimliği ve e-posta adresin iletilir. Biz yalnızca planını, abonelik durumunu ve dönem sonu tarihini saklarız.",
      "Hesabını silersen aktif aboneliğin önce Stripe'ta iptal edilir. Stripe, fatura kayıtlarını kendi yasal saklama yükümlülükleri doğrultusunda tutabilir.",
      "İnsan öğretmen bekleme listesine katılırsan seçtiğin dil ve yazdığın isteğe bağlı hedef saklanır; listeden istediğin an çıkabilirsin.",
    ],
  },
  {
    h: "Hakların",
    p: [
      "Verilerinin bir kopyasını makine tarafından okunabilir (JSON) biçimde indirebilir, hesabını ve tüm verilerini kalıcı olarak silebilirsin. Rızalarını istediğin zaman geri alabilirsin. Bu işlemler Ayarlar → Gizlilik bölümündedir.",
    ],
  },
  { h: "Saklama süresi", p: ["Hesabın aktif olduğu sürece öğrenme verilerin saklanır. Hesabını sildiğinde tüm kişisel verilerin veritabanından kalıcı olarak silinir."] },
];

const EN: Section[] = [
  { h: "Controller", p: ["The organisation operating this app is the data controller. The operator must add contact details here before going live."] },
  {
    h: "What we process",
    p: [
      "Account: email, display name, and an irreversible password hash (scrypt). Your password itself is never stored.",
      "Learning data: lesson progress, exercise answers, mistake patterns, memory state of review cards, XP and streaks — used only to personalise your learning.",
      "Consent records: which permission you granted or withdrew, and when (GDPR Art. 7 / KVKK Art. 5).",
    ],
  },
  {
    h: "Voice and microphone",
    p: [
      "Speaking practice only works if you turn on microphone consent. By default audio is not stored on our servers; only the recognised text and score are saved for your practice history.",
      "When browser speech recognition is used, audio may be processed by your browser vendor (e.g. Google in Chrome).",
      "In the AI tutor's voice mode, your speech is turned into text in your browser; only that text is sent to the tutor, like a typed message, never the audio. Whether a message was spoken is also stored.",
      "Phoneme-level pronunciation assessment only runs when the operator connects Microsoft Azure AI Speech, your plan includes it and you give separate consent. Then a short clip from the lab (up to 15 seconds) is sent once to Azure for scoring; Parla does not store the audio, only the scores and recognised text. You can withdraw this consent in Settings.",
      "If premium voice (ElevenLabs) is on, lesson or tutor text that is read aloud is sent to ElevenLabs to generate audio; your own voice is not sent.",
    ],
  },
  { h: "AI features", p: ["The AI tutor and writing feedback only work with your explicit consent and when the operator connects an AI provider (Anthropic). Your messages are sent to the provider to generate replies. You can turn this off anytime in Settings."] },
  {
    h: "Payments and subscriptions",
    p: [
      "If you choose a paid plan, payment is processed by Stripe. Your card details never reach us; your account ID and email address are shared with Stripe. We store only your plan, subscription status and period end date.",
      "If you delete your account, an active subscription is cancelled at Stripe first. Stripe may keep billing records as required by its own legal retention duties.",
      "If you join the human-tutor waitlist, we store the language you chose and your optional goal; you can leave the list at any time.",
    ],
  },
  { h: "Your rights", p: ["Download a machine-readable (JSON) copy of your data, permanently delete your account and all data, and withdraw consent at any time — all under Settings → Privacy."] },
  { h: "Retention", p: ["Learning data is kept while your account is active. Deleting your account permanently removes your personal data from the database."] },
];

export default async function Privacy() {
  const { locale } = await getI18n();
  const sections = locale === "tr" ? TR : EN;
  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <Logo />
      <h1 className="mt-8 text-3xl font-extrabold">{locale === "tr" ? "Gizlilik ve KVKK aydınlatma metni" : "Privacy notice (GDPR / KVKK)"}</h1>
      <div className="mt-6 space-y-6">
        {sections.map((s) => (
          <section key={s.h}>
            <h2 className="text-lg font-bold">{s.h}</h2>
            {s.p.map((x) => (
              <p key={x.slice(0, 24)} className="mt-2 leading-relaxed text-ink-soft">
                {x}
              </p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
