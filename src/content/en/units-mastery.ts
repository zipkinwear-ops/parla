/**
 * English C1–C2 mastery units: academic style, negotiation, concise style and
 * collocational precision. IPA is General American; US spelling with UK
 * variants accepted.
 */
import { sentenceMaker, vocabMaker } from "../helpers";
import type { UnitInput } from "../types";

const v = vocabMaker("en");
const [u30, u31, u32, u33] = ["u30", "u31", "u32", "u33"].map((u) => sentenceMaker("en", u));

export const masteryUnits: UnitInput[] = [
  // ───────────────────────────── C1 ─────────────────────────────
  {
    id: "en.c1.u30",
    level: "c1",
    icon: "📑",
    title: { tr: "Akademik üslup", en: "Academic style" },
    goal: { tr: "İsimleştirme ile yoğun ve nesnel yazmak", en: "Write densely and objectively with nominalisation" },
    canDo: [
      { tr: "Gündelik bir cümleyi akademik üsluba çevirebilirim.", en: "I can turn an everyday sentence into academic style." },
      { tr: "Sebep-sonuç ilişkisini isim öbekleriyle anlatabilirim.", en: "I can express cause and effect with noun phrases." },
    ],
    grammar: ["en.g.nominalisation"],
    vocab: [
      v("analysis", "analysis", "/əˈnæləsɪs/", "noun", "analiz, çözümleme", "a detailed examination of something", "A careful analysis of the data revealed a trend.", "Verilerin dikkatli bir analizi bir eğilim ortaya koydu."),
      v("implementation", "implementation", "/ˌɪmpləmenˈteɪʃən/", "noun", "uygulama, hayata geçirme", "the process of putting a plan into effect", "The implementation of the policy took two years.", "Politikanın uygulanması iki yıl sürdü."),
      v("substantial", "substantial", "/səbˈstænʃəl/", "adj", "kayda değer, büyük", "large in size, value or importance", "There was a substantial increase in costs.", "Maliyetlerde kayda değer bir artış oldu."),
      v("decline", "decline", "/dɪˈklaɪn/", "noun", "düşüş, azalma", "a gradual decrease", "The decline in sales worried investors.", "Satışlardaki düşüş yatırımcıları endişelendirdi."),
      v("reliance", "reliance", "/rɪˈlaɪəns/", "noun", "bağımlılık, güvenme", "the state of depending on something", "Our reliance on fossil fuels must end.", "Fosil yakıtlara bağımlılığımız sona ermeli."),
      v("framework", "framework", "/ˈfreɪmwɜːrk/", "noun", "çerçeve", "a basic structure of ideas or rules", "The study uses a clear theoretical framework.", "Çalışma net bir kuramsal çerçeve kullanıyor."),
      v("consequently", "consequently", "/ˈkɑːnsəkwentli/", "adv", "dolayısıyla, bu nedenle", "as a result", "Funding was cut; consequently, the project stopped.", "Fon kesildi; dolayısıyla proje durdu."),
      v("hence", "hence", "/hens/", "adv", "bu yüzden (resmî)", "for this reason", "The sample was small, hence the cautious conclusion.", "Örneklem küçüktü; temkinli sonuç bu yüzden."),
      v("derive", "derive", "/dɪˈraɪv/", "verb", "elde etmek, türetmek", "to get something from a source", "These conclusions are derived from interviews.", "Bu sonuçlar görüşmelerden elde edildi."),
      v("assumption", "assumption", "/əˈsʌmpʃən/", "noun", "varsayım", "something accepted as true without proof", "The model rests on several assumptions.", "Model birkaç varsayıma dayanıyor."),
      v("undermine", "undermine", "/ˌʌndərˈmaɪn/", "verb", "baltalamak, zayıflatmak", "to gradually make something weaker", "Inconsistent data can undermine the argument.", "Tutarsız veriler argümanı zayıflatabilir."),
      v("comprehensive", "comprehensive", "/ˌkɑːmprɪˈhensɪv/", "adj", "kapsamlı", "including everything that is necessary", "We need a comprehensive review.", "Kapsamlı bir incelemeye ihtiyacımız var."),
    ],
    sentences: [
      u30(1, "The rapid growth of cities has led to a decline in air quality.", "Şehirlerin hızlı büyümesi hava kalitesinde düşüşe yol açtı.", "register"),
      u30(2, "The implementation of the new system took longer than expected.", "Yeni sistemin uygulanması beklenenden uzun sürdü.", "register"),
      u30(3, "There has been a substantial increase in remote work.", "Uzaktan çalışmada kayda değer bir artış oldu.", "register"),
      u30(4, "Our reliance on imports makes the economy vulnerable.", "İthalata bağımlılığımız ekonomiyi kırılgan kılıyor.", "register"),
      u30(5, "These findings are derived from a survey of two thousand adults.", "Bu bulgular iki bin yetişkinle yapılan bir ankete dayanıyor.", "register"),
      u30(6, "Consequently, the original assumption was rejected.", "Dolayısıyla ilk varsayım reddedildi.", "register"),
      u30(7, "The failure of the talks resulted in a strike.", "Görüşmelerin başarısız olması greve yol açtı.", "register"),
      u30(8, "A lack of funding could undermine the whole project.", "Fon eksikliği bütün projeyi baltalayabilir.", "register"),
    ],
  },
  {
    id: "en.c1.u31",
    level: "c1",
    icon: "🤝",
    title: { tr: "Diplomasi ve pazarlık", en: "Diplomacy & negotiation" },
    goal: { tr: "Kibarca pazarlık etmek; geçmiş hakkında tahmin ve pişmanlık", en: "Negotiate tactfully; speculate and reflect on the past" },
    canDo: [
      { tr: "Bir pazarlıkta nazikçe itiraz edip orta yol önerebilirim.", en: "I can object politely and propose a compromise." },
      { tr: "Geçmişte olanlar hakkında tahmin yürütebilir, pişmanlığımı ifade edebilirim.", en: "I can speculate about the past and express regret." },
    ],
    grammar: ["en.g.past-modals"],
    vocab: [
      v("compromise", "compromise", "/ˈkɑːmprəmaɪz/", "noun", "uzlaşma, orta yol", "an agreement in which each side gives up something", "We reached a compromise after hours of talks.", "Saatlerce süren görüşmelerden sonra bir uzlaşmaya vardık."),
      v("leverage", "leverage", "/ˈlevərɪdʒ/", "noun", "koz, pazarlık gücü", "power to influence a situation", "A strong alternative offer gives you leverage.", "Güçlü bir alternatif teklif sana pazarlık gücü verir."),
      v("concession", "concession", "/kənˈseʃən/", "noun", "taviz", "something you agree to give up to reach agreement", "Both sides made concessions.", "İki taraf da taviz verdi."),
      v("counteroffer", "counteroffer", "/ˈkaʊntərˌɔːfər/", "noun", "karşı teklif", "an offer made in reply to another offer", "They rejected our counteroffer.", "Karşı teklifimizi reddettiler.", { alt: ["counter-offer"] }),
      v("tactful", "tactful", "/ˈtæktfəl/", "adj", "nazik, incitmeden konuşan", "careful not to upset or offend people", "She gave a tactful reply.", "Kırıcı olmayan bir yanıt verdi."),
      v("stalemate", "stalemate", "/ˈsteɪlmeɪt/", "noun", "çıkmaz", "a situation in which no progress is possible", "The talks ended in stalemate.", "Görüşmeler çıkmazla sonuçlandı."),
      v("mutually", "mutually", "/ˈmjuːtʃuəli/", "adv", "karşılıklı olarak", "in a way that affects both sides equally", "We need a mutually acceptable solution.", "Karşılıklı olarak kabul edilebilir bir çözüme ihtiyacımız var."),
      v("reluctant", "reluctant", "/rɪˈlʌktənt/", "adj", "isteksiz, gönülsüz", "not willing to do something", "They were reluctant to lower the price.", "Fiyatı düşürmeye isteksizdiler."),
      v("bottom-line", "the bottom line", "", "phrase", "asıl mesele, işin özü", "the most important fact in a situation", "The bottom line is that we need more time.", "Asıl mesele şu ki daha fazla zamana ihtiyacımız var."),
      v("meet-halfway", "meet halfway", "", "phrase", "orta yolda buluşmak", "to accept a compromise", "Could we meet halfway on the price?", "Fiyatta orta yolda buluşabilir miyiz?"),
      v("all-due-respect", "with all due respect", "", "phrase", "saygısızlık etmek istemem ama", "a polite way to introduce disagreement", "With all due respect, I disagree.", "Saygısızlık etmek istemem ama katılmıyorum."),
      v("overlook", "overlook", "/ˌoʊvərˈlʊk/", "verb", "gözden kaçırmak", "to fail to notice something", "We may have overlooked an important detail.", "Önemli bir ayrıntıyı gözden kaçırmış olabiliriz."),
    ],
    sentences: [
      u31(1, "We should have asked for a better price.", "Daha iyi bir fiyat istemeliydik.", "modals"),
      u31(2, "They must have received our offer by now.", "Teklifimizi şimdiye kadar almış olmalılar.", "modals"),
      u31(3, "She might have misunderstood the terms.", "Şartları yanlış anlamış olabilir.", "modals", ["She may have misunderstood the terms."]),
      u31(4, "You needn't have apologized.", "Özür dilemene gerek yoktu.", "modals", ["You needn't have apologised."]),
      u31(5, "Could we meet halfway on the delivery date?", "Teslim tarihinde orta yolda buluşabilir miyiz?"),
      u31(6, "With all due respect, that is not what we agreed.", "Saygısızlık etmek istemem ama anlaştığımız şey bu değil.", "register", ["With all due respect, that's not what we agreed."]),
      u31(7, "Both sides were reluctant to make further concessions.", "İki taraf da daha fazla taviz vermeye isteksizdi."),
      u31(8, "They can't have read the contract carefully.", "Sözleşmeyi dikkatle okumuş olamazlar.", "modals", ["They couldn't have read the contract carefully."]),
    ],
  },
  // ───────────────────────────── C2 ─────────────────────────────
  {
    id: "en.c2.u32",
    level: "c2",
    icon: "✂️",
    title: { tr: "Yoğun ve öz üslup", en: "Concise style" },
    goal: { tr: "Ortaç yapılarıyla kısa, akıcı ve resmî cümleler kurmak", en: "Write concise, fluent, formal sentences with participle clauses" },
    canDo: [
      { tr: "Yan cümleleri ortaç yapılarıyla kısaltabilirim.", en: "I can reduce clauses with participle structures." },
      { tr: "Sarkık ortaç hatalarını fark edip düzeltebilirim.", en: "I can spot and fix dangling participles." },
    ],
    grammar: ["en.g.participle-clauses"],
    vocab: [
      v("having-said-that", "having said that", "", "phrase", "bununla birlikte", "used to add a contrasting point", "Having said that, the plan has some merit.", "Bununla birlikte, planın bazı artıları var."),
      v("weather-permitting", "weather permitting", "", "phrase", "hava izin verirse", "if the weather is good enough", "Weather permitting, we'll eat outside.", "Hava izin verirse dışarıda yiyeceğiz."),
      v("all-things-considered", "all things considered", "", "phrase", "her şey göz önüne alındığında", "after thinking about all the facts", "All things considered, it was a success.", "Her şey göz önüne alındığında başarılıydı."),
      v("given", "given", "/ˈɡɪvən/", "prep", "göz önüne alındığında", "considering", "Given the risks, we should wait.", "Riskler göz önüne alındığında beklemeliyiz."),
      v("notwithstanding", "notwithstanding", "/ˌnɑːtwɪθˈstændɪŋ/", "prep", "-e rağmen (resmî)", "despite", "Notwithstanding the delays, the project was completed.", "Gecikmelere rağmen proje tamamlandı."),
      v("succinct", "succinct", "/səkˈsɪŋkt/", "adj", "öz, kısa ve net", "expressed clearly in few words", "Her summary was succinct.", "Özeti kısa ve netti."),
      v("verbose", "verbose", "/vɜːrˈboʊs/", "adj", "laf kalabalığı yapan", "using more words than needed", "The report is far too verbose.", "Rapor fazlasıyla laf kalabalığı."),
      v("convey", "convey", "/kənˈveɪ/", "verb", "aktarmak, iletmek", "to express or communicate", "Images can convey emotion.", "Görseller duyguyu aktarabilir."),
      v("redundant", "redundant", "/rɪˈdʌndənt/", "adj", "gereksiz, fazlalık", "not needed because something else does the job", "Delete any redundant words.", "Gereksiz kelimeleri sil."),
      v("eloquent", "eloquent", "/ˈeləkwənt/", "adj", "etkili ve akıcı konuşan", "fluent and persuasive in speaking or writing", "He gave an eloquent speech.", "Etkileyici, akıcı bir konuşma yaptı."),
      v("streamline", "streamline", "/ˈstriːmlaɪn/", "verb", "sadeleştirmek, verimli hale getirmek", "to make a process simpler and more efficient", "We streamlined the approval process.", "Onay sürecini sadeleştirdik."),
      v("in-hindsight", "in hindsight", "", "phrase", "geriye dönüp bakınca", "when you think about it later", "In hindsight, we should have waited.", "Geriye dönüp bakınca beklemeliydik."),
    ],
    sentences: [
      u32(1, "Having finished the report, she sent it to her manager.", "Raporu bitirince yöneticisine gönderdi.", "register"),
      u32(2, "Written in plain English, the guide is easy to follow.", "Sade bir İngilizceyle yazıldığı için rehberi takip etmek kolay.", "register"),
      u32(3, "Given the circumstances, we did our best.", "Koşullar göz önüne alındığında elimizden geleni yaptık.", "register"),
      u32(4, "Weather permitting, the ceremony will be held outdoors.", "Hava izin verirse tören açık havada yapılacak.", "register"),
      u32(5, "Not knowing what to say, he remained silent.", "Ne diyeceğini bilemediği için sessiz kaldı.", "register"),
      u32(6, "All things considered, the launch was a success.", "Her şey göz önüne alındığında lansman başarılıydı."),
      u32(7, "The data, collected over ten years, reveal a clear pattern.", "On yılda toplanan veriler net bir örüntü ortaya koyuyor.", "register", ["The data, collected over ten years, reveals a clear pattern."]),
      u32(8, "Delete anything redundant and keep it succinct.", "Gereksiz her şeyi sil, kısa ve net tut."),
    ],
  },
  {
    id: "en.c2.u33",
    level: "c2",
    icon: "🧲",
    title: { tr: "Kelime eşleşmelerinde ustalık", en: "Collocational precision" },
    goal: { tr: "Ana dili İngilizce olanların kullandığı kalıp eşleşmeleri seçmek", en: "Choose the word partnerships proficient speakers use" },
    canDo: [
      { tr: "Resmî metinlerde doğal kelime eşleşmeleri kullanabilirim.", en: "I can use natural collocations in formal texts." },
      { tr: "Türkçeden birebir çeviri kaynaklı eşleşme hatalarını fark edebilirim.", en: "I can notice collocation errors caused by literal translation from Turkish." },
    ],
    grammar: [],
    vocab: [
      v("draw-a-conclusion", "draw a conclusion", "", "phrase", "sonuç çıkarmak", "to decide something after considering facts", "It's too early to draw a conclusion.", "Sonuç çıkarmak için çok erken."),
      v("pose-a-threat", "pose a threat", "", "phrase", "tehdit oluşturmak", "to be a danger", "Rising sea levels pose a threat to coastal cities.", "Yükselen deniz seviyeleri kıyı şehirleri için tehdit oluşturuyor."),
      v("bear-in-mind", "bear in mind", "", "phrase", "aklında tutmak, göz önünde bulundurmak", "to remember a fact when deciding", "Bear in mind that prices may change.", "Fiyatların değişebileceğini aklında tut."),
      v("shed-light-on", "shed light on", "", "phrase", "ışık tutmak, aydınlatmak", "to help explain something", "The study sheds light on sleep disorders.", "Çalışma uyku bozukluklarına ışık tutuyor."),
      v("vested-interest", "a vested interest", "", "phrase", "kişisel çıkar", "a personal reason for wanting a particular result", "He has a vested interest in the outcome.", "Sonuçta kişisel çıkarı var."),
      v("foregone-conclusion", "a foregone conclusion", "", "phrase", "baştan belli sonuç", "a result that is certain before it happens", "The result was a foregone conclusion.", "Sonuç baştan belliydi."),
      v("heavily-criticized", "heavily criticized", "", "phrase", "ağır eleştirilmiş", "strongly criticized", "The decision was heavily criticized.", "Karar ağır eleştirildi.", { alt: ["heavily criticised"] }),
      v("fiercely-competitive", "fiercely competitive", "", "phrase", "son derece rekabetçi", "extremely competitive", "It is a fiercely competitive market.", "Son derece rekabetçi bir pazar."),
      v("bitterly-disappointed", "bitterly disappointed", "", "phrase", "derin hayal kırıklığına uğramış", "extremely disappointed", "The fans were bitterly disappointed.", "Taraftarlar derin hayal kırıklığına uğradı."),
      v("commit-a-crime", "commit a crime", "", "phrase", "suç işlemek", "to do something illegal", "He was accused of committing a crime.", "Suç işlemekle suçlandı."),
      v("make-amends", "make amends", "", "phrase", "telafi etmek, gönül almak", "to do something to correct a wrong", "She tried to make amends for her mistake.", "Hatasını telafi etmeye çalıştı."),
      v("strike-a-balance", "strike a balance", "", "phrase", "denge kurmak", "to find a fair middle point", "We must strike a balance between speed and quality.", "Hız ve kalite arasında denge kurmalıyız."),
    ],
    sentences: [
      u33(1, "It would be unwise to draw conclusions from such a small sample.", "Bu kadar küçük bir örneklemden sonuç çıkarmak akıllıca olmaz.", "collocation"),
      u33(2, "Misinformation poses a serious threat to public health.", "Yanlış bilgi halk sağlığı için ciddi bir tehdit oluşturuyor.", "collocation"),
      u33(3, "Bear in mind that the deadline cannot be extended.", "Son tarihin uzatılamayacağını aklında tut.", "collocation"),
      u33(4, "New evidence has shed light on the causes of the fire.", "Yeni kanıtlar yangının nedenlerine ışık tuttu.", "collocation"),
      u33(5, "We need to strike a balance between work and rest.", "İş ve dinlenme arasında bir denge kurmamız gerekiyor.", "collocation"),
      u33(6, "The proposal was heavily criticized by experts.", "Öneri uzmanlarca ağır eleştirildi.", "collocation", ["The proposal was heavily criticised by experts."]),
      u33(7, "He wanted to make amends for what he had said.", "Söylediklerini telafi etmek istedi.", "collocation"),
      u33(8, "For many observers, the result was a foregone conclusion.", "Pek çok gözlemciye göre sonuç baştan belliydi.", "collocation"),
    ],
  },
];
