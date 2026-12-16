/** English grammar academy — C1/C2 style topics used by the mastery units. */
import { drills } from "../helpers";

export const grammarC = [
  {
    id: "en.g.nominalisation",
    level: "c1",
    tag: "register",
    title: { tr: "İsimleştirme (Nominalisation)", en: "Nominalisation in academic style" },
    summary: { tr: "Fiil ve sıfatları isme çevirerek yoğun, resmî cümleler kurmak", en: "Turning verbs and adjectives into nouns for dense, formal sentences" },
    explanation: {
      tr: "Akademik İngilizce eylemleri fiil yerine isimle anlatmayı sever; metin daha nesnel ve yoğun olur.\n\nGündelik: 'Prices rose sharply, so people bought less.'\nAkademik: 'The sharp rise in prices led to a fall in consumption.'\n\nSık dönüşümler:\n• fiil → isim: analyse → analysis, implement → implementation, rely → reliance, fail → failure, decide → decision\n• sıfat → isim: important → importance, available → availability, difficult → difficulty\n\nİsimleştirince genellikle 'of' ile bağlarız (the growth of cities) ve lead to, result in, contribute to, cause gibi fiiller kullanırız. Zarflar sıfata döner: rose sharply → a sharp rise. increase / rise / fall / decline ise 'in' alır: a rise in prices.\n\nAşırısı metni ağırlaştırır: IELTS/TOEFL yazılarında her cümleyi değil, ana fikirleri isimleştir.",
      en: "Academic English often expresses actions as nouns: 'The sharp rise in prices led to a fall in consumption.' Typical pairs: analyse → analysis, rely → reliance, important → importance. Link with of and verbs such as lead to, result in, contribute to; adverbs become adjectives (rose sharply → a sharp rise).",
    },
    table: [
      ["analyse", "analysis — a detailed analysis of…"],
      ["rely on", "reliance on — our reliance on imports"],
      ["fail", "failure — the failure of the plan"],
      ["important", "importance — the importance of sleep"],
      ["rose sharply", "a sharp rise in…"],
    ],
    examples: [
      { text: "The failure of the talks resulted in a strike.", tr: "Görüşmelerin başarısız olması greve yol açtı." },
      { text: "The availability of cheap flights has changed tourism.", tr: "Ucuz uçuşların bulunabilmesi turizmi değiştirdi." },
    ],
    turkishMistakes: [
      { wrong: "The increase of prices worried everyone.", right: "The increase in prices worried everyone.", why: "increase / rise / fall / decline 'in' ile kullanılır." },
      { wrong: "Because prices rose sharply, this caused people to buy less.", right: "The sharp rise in prices caused a fall in consumption.", why: "Aynı fikir isimleştirmeyle daha yoğun ve akademik ifade edilir." },
      { wrong: "Our reliance to technology is growing.", right: "Our reliance on technology is growing.", why: "rely on → reliance on." },
    ],
    drills: drills("nom", "register", [
      ["There was a sharp ___ in unemployment.", ["rise", "rose", "rising up"], "rise", "İsim → a sharp rise.", "İşsizlikte keskin bir artış oldu."],
      ["The ___ of the plan took two years.", ["implementation", "implement", "implemented"], "implementation", "the + isim + of.", "Planın uygulanması iki yıl sürdü."],
      ["Our ___ on cars causes pollution.", ["reliance", "relying", "rely"], "reliance", "rely on → reliance on.", "Arabalara bağımlılığımız kirliliğe yol açıyor."],
      ["The ___ of clean water is a global issue.", ["availability", "available", "avail"], "availability", "available → availability.", "Temiz suya erişilebilirlik küresel bir sorun."],
      ["The decline ___ sales was unexpected.", ["in", "of", "at"], "in", "decline / increase + in.", "Satışlardaki düşüş beklenmedikti."],
      ["Poor planning ___ the failure of the project.", ["led to", "leaded", "was leading at"], "led to", "Sebep-sonuç fiili: lead to → led to.", "Kötü planlama projenin başarısızlığına yol açtı."],
    ]),
  },
  {
    id: "en.g.past-modals",
    level: "c1",
    tag: "modals",
    title: { tr: "Geçmişe dönük kip fiilleri", en: "Modals of past deduction and regret" },
    summary: { tr: "must have, can't have, might have, should have + V3", en: "must have, can't have, might have, should have + past participle" },
    explanation: {
      tr: "Geçmiş hakkında tahmin, eleştiri ya da pişmanlık bildirmek için: kip + have + V3.\n\nTahmin:\n• must have done — kesin gibi (yapmış olmalı)\n• might / may / could have done — olası (yapmış olabilir)\n• can't / couldn't have done — imkânsız (yapmış olamaz)\n\nPişmanlık ve eleştiri:\n• should have done — yapmalıydın (ama yapmadın)\n• shouldn't have done — yapmamalıydın (ama yaptın)\n• needn't have done — gerek yoktu (ama yaptın)\n\nTürkçedeki '-miş olmalı', '-miş olabilir', '-meliydi' kalıplarına karşılık gelir. Sık hata: geçmiş için 'must' tek başına kullanmak ('He must forget' → 'He must have forgotten'). Konuşmada have kısalır (should've, must've); yazıda 'should of' yanlıştır.",
      en: "Modal + have + past participle talks about the past: deduction (must have, might have, can't have) and regret or criticism (should have, shouldn't have, needn't have).",
    },
    table: [
      ["must have + V3", "She must have left early. (kesin gibi)"],
      ["might / could have + V3", "He might have missed the bus. (olası)"],
      ["can't have + V3", "They can't have finished already. (imkânsız)"],
      ["should have + V3", "I should have called you. (pişmanlık)"],
      ["needn't have + V3", "You needn't have brought a gift. (gereksizdi)"],
    ],
    examples: [
      { text: "The lights are off; they must have gone to bed.", tr: "Işıklar kapalı; yatmış olmalılar." },
      { text: "I shouldn't have said that.", tr: "Bunu söylememeliydim." },
    ],
    turkishMistakes: [
      { wrong: "He must forget the meeting yesterday.", right: "He must have forgotten the meeting yesterday.", why: "Geçmişe dair tahmin → must have + V3." },
      { wrong: "You should of told me.", right: "You should have told me.", why: "should've okunuşu 'of' gibi duyulur ama yazımı have'dir." },
      { wrong: "She can't has seen us.", right: "She can't have seen us.", why: "Kipten sonra hep yalın 'have' gelir." },
    ],
    drills: drills("pmod", "modals", [
      ["His car isn't here. He ___ left already.", ["must have", "should have", "needn't have"], "must have", "Güçlü tahmin → must have.", "Arabası burada değil. Çoktan çıkmış olmalı."],
      ["I failed. I ___ studied harder.", ["should have", "must have", "can't have"], "should have", "Pişmanlık → should have.", "Kaldım. Daha çok çalışmalıydım."],
      ["She ___ seen us — she was in Paris.", ["can't have", "must have", "should have"], "can't have", "İmkânsız → can't have.", "Bizi görmüş olamaz; Paris'teydi."],
      ["You ___ brought an umbrella — it didn't rain.", ["needn't have", "mustn't have", "can't have"], "needn't have", "Gereksiz yere yapılan şey → needn't have.", "Şemsiye getirmene gerek yoktu; yağmur yağmadı."],
      ["I'm not sure, but they ___ missed the train.", ["might have", "must", "should have"], "might have", "Olasılık → might have.", "Emin değilim ama treni kaçırmış olabilirler."],
      ["You should have ___ me earlier.", ["told", "tell", "telling"], "told", "have + V3 → told.", "Bana daha önce söylemeliydin."],
    ]),
  },
  {
    id: "en.g.participle-clauses",
    level: "c2",
    tag: "register",
    title: { tr: "Ortaç yan cümleleri", en: "Participle clauses for concise style" },
    summary: { tr: "-ing, V3 ve having + V3 ile cümleleri kısaltmak", en: "Shortening clauses with -ing, past participles and having + past participle" },
    explanation: {
      tr: "Ortaç yan cümleleri, when / because / after / which ile kurulan yan cümleleri kısaltır; Türkçedeki '-ince, -erek, -dığı için' yapılarına çok benzer.\n\n• -ing (etken; eş zamanlı ya da sebep): 'Feeling tired, I went to bed.'\n• having + V3 (önce olan): 'Having read the book, I didn't want to see the film.'\n• V3 (edilgen): 'Built in 1890, the bridge is still in use.'\n• Olumsuz: 'Not knowing the answer, he guessed.'\n\nKural: yan cümlenin örtük öznesi ana cümlenin öznesiyle aynı olmalı. 'Walking home, the rain started.' yanlıştır (yürüyen yağmur değil) → 'Walking home, I got caught in the rain.'\n\nKalıplaşmış ifadeler: generally speaking, given (that)…, weather permitting, all things considered, having said that.",
      en: "Participle clauses shorten adverbial and relative clauses: -ing (active), having + past participle (earlier action), past participle (passive). The implied subject must match the main-clause subject, or the participle dangles.",
    },
    table: [
      ["-ing", "Feeling tired, I went home."],
      ["having + V3", "Having signed the contract, they celebrated."],
      ["V3 (passive)", "Founded in 1998, the company now employs 500 people."],
      ["not + -ing", "Not wanting to wake him, she whispered."],
    ],
    examples: [
      { text: "Having lived in Japan, she understands the culture well.", tr: "Japonya'da yaşamış olduğu için kültürü iyi anlıyor." },
      { text: "Asked about the delay, the minister declined to comment.", tr: "Gecikme sorulduğunda bakan yorum yapmayı reddetti." },
    ],
    turkishMistakes: [
      { wrong: "Walking to work, the rain started.", right: "Walking to work, I got caught in the rain.", why: "Ortaç yapısının öznesi ana cümlenin öznesiyle aynı olmalı." },
      { wrong: "Having finish the work, he left.", right: "Having finished the work, he left.", why: "having + V3." },
      { wrong: "Writing in 1850, the novel is still popular.", right: "Written in 1850, the novel is still popular.", why: "Roman yazılır (edilgen) → V3." },
    ],
    drills: drills("ptc", "register", [
      ["___ the email, she closed her laptop.", ["Having sent", "Have sent", "Sending to"], "Having sent", "Önce olan eylem → having + V3.", "E-postayı gönderdikten sonra dizüstünü kapattı."],
      ["___ in 1889, the tower attracts millions of visitors.", ["Built", "Building", "Having building"], "Built", "Kule inşa edilir → edilgen V3.", "1889'da inşa edilen kule milyonlarca ziyaretçi çekiyor."],
      ["___ what to do, I called my brother.", ["Not knowing", "Knowing not", "Don't knowing"], "Not knowing", "Olumsuz ortaç → not + -ing.", "Ne yapacağımı bilemeyince ağabeyimi aradım."],
      ["___ the risks, the plan is surprisingly popular.", ["Given", "Giving", "Having give"], "Given", "Kalıp: given = göz önüne alındığında.", "Riskler düşünülünce plan şaşırtıcı derecede popüler."],
      ["___, we'll have the party in the garden.", ["Weather permitting", "Permitting weather", "The weather permits"], "Weather permitting", "Kalıplaşmış yapı: weather permitting.", "Hava izin verirse partiyi bahçede yapacağız."],
    ]),
  },
];
