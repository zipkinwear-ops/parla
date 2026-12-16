import type { Bilingual } from "./types";

/**
 * Error taxonomy. Every graded item, AI correction and writing correction maps
 * to one of these tags so the learner model can detect recurring patterns and
 * schedule targeted practice. Many entries capture well-documented L1 transfer
 * errors of Turkish speakers (no articles, no grammatical gender, SOV order,
 * genderless "o", singular nouns after numerals, no "be" copula verb…).
 */
export type ErrorTagInfo = { label: Bilingual; hintTr: string; langs: string[] | "all" };

export const ERROR_TAGS: Record<string, ErrorTagInfo> = {
  // ── English (with Turkish L1 transfer notes) ──
  "be-verb": { label: { tr: "'be' fiili (am/is/are)", en: "Verb 'be'" }, hintTr: "Türkçede 'Ben mutluyum' tek kelimeyle olur; İngilizcede 'I am happy' — 'am' atlanmaz.", langs: ["en"] },
  articles: { label: { tr: "Tanımlıklar (a/an/the)", en: "Articles (a/an/the)" }, hintTr: "Türkçede tanımlık yok. Tekil sayılabilir isimden önce genellikle a/an ya da the gerekir.", langs: ["en", "es", "fr", "de", "ar"] },
  "third-person-s": { label: { tr: "3. tekil şahıs -s", en: "Third-person -s" }, hintTr: "He/she/it ile geniş zamanda fiile -s eklenir: she works.", langs: ["en"] },
  "pronoun-gender": { label: { tr: "he / she / it ayrımı", en: "he / she / it" }, hintTr: "Türkçedeki 'o' cinsiyetsizdir; İngilizcede erkek için he, kadın için she, nesne için it.", langs: ["en"] },
  "plural-after-number": { label: { tr: "Sayıdan sonra çoğul", en: "Plural after numbers" }, hintTr: "Türkçede 'üç elma' deriz ama İngilizcede 'three apples' — sayıdan sonra isim çoğul olur.", langs: ["en"] },
  "word-order": { label: { tr: "Kelime sırası", en: "Word order" }, hintTr: "Türkçe özne-nesne-fiil (Ben elma yerim), İngilizce özne-fiil-nesne (I eat apples).", langs: ["en", "de", "fr", "es", "ru", "zh"] },
  "there-is": { label: { tr: "there is / there are", en: "there is / there are" }, hintTr: "Türkçedeki 'var' için İngilizcede 'there is/are' kullanılır: There is a park near here. ('It has a park' ya da 'Have a park' değil.)", langs: ["en"] },
  "do-support": { label: { tr: "Soru/olumsuzda do/does", en: "do/does in questions & negatives" }, hintTr: "Geniş zamanda soru ve olumsuz için do/does gerekir: Do you like…? She doesn't…", langs: ["en"] },
  "present-continuous": { label: { tr: "Şimdiki zaman", en: "Present continuous" }, hintTr: "Şu anda olan eylem: am/is/are + fiil-ing.", langs: ["en"] },
  "present-simple-vs-continuous": { label: { tr: "Geniş zaman / şimdiki zaman", en: "Simple vs continuous" }, hintTr: "Alışkanlık için geniş zaman (I work), şu an için şimdiki zaman (I'm working).", langs: ["en"] },
  "past-simple": { label: { tr: "Geçmiş zaman", en: "Past simple" }, hintTr: "Bitmiş geçmiş eylemler: -ed ya da düzensiz 2. hal (went, saw). Soru/olumsuzda did + yalın fiil.", langs: ["en"] },
  "present-perfect": { label: { tr: "Present perfect", en: "Present perfect" }, hintTr: "Zamanı belirsiz deneyim ya da şimdiye etkisi süren durum: have/has + V3.", langs: ["en"] },
  future: { label: { tr: "Gelecek zaman", en: "Future forms" }, hintTr: "Plan için going to, anlık karar/tahmin için will.", langs: ["en"] },
  prepositions: { label: { tr: "Edatlar (in/on/at…)", en: "Prepositions" }, hintTr: "Türkçedeki -de/-da hal eki İngilizcede in/on/at olarak ayrışır: at 5, on Monday, in May.", langs: ["en", "de", "fr", "es"] },
  "countable-uncountable": { label: { tr: "Sayılabilen/sayılamayan", en: "Countable / uncountable" }, hintTr: "Information, advice, furniture sayılamaz: 'an advice' değil 'some advice'.", langs: ["en"] },
  comparatives: { label: { tr: "Karşılaştırma", en: "Comparatives & superlatives" }, hintTr: "Kısa sıfatlar -er/-est, uzunlar more/most alır: bigger, more expensive.", langs: ["en"] },
  modals: { label: { tr: "Kip fiilleri", en: "Modal verbs" }, hintTr: "Can/must/should'dan sonra 'to' gelmez ve fiil yalın kalır: You should go.", langs: ["en"] },
  "gerund-infinitive": { label: { tr: "-ing / to + fiil", en: "Gerund vs infinitive" }, hintTr: "Bazı fiiller -ing (enjoy reading), bazıları to (want to read) ister.", langs: ["en"] },
  conditionals: { label: { tr: "Koşul cümleleri", en: "Conditionals" }, hintTr: "If cümlesinde will kullanılmaz: If it rains, I will stay.", langs: ["en"] },
  passive: { label: { tr: "Edilgen yapı", en: "Passive voice" }, hintTr: "be + V3: The bridge was built in 1973.", langs: ["en"] },
  "relative-clauses": { label: { tr: "Sıfat cümlecikleri", en: "Relative clauses" }, hintTr: "İnsan için who, nesne için which/that: the man who lives here.", langs: ["en"] },
  "reported-speech": { label: { tr: "Dolaylı anlatım", en: "Reported speech" }, hintTr: "Zaman bir geri kayar: 'I am tired' → She said she was tired.", langs: ["en"] },
  "phrasal-verbs": { label: { tr: "Deyimsel fiiller", en: "Phrasal verbs" }, hintTr: "Fiil + edat birlikte yeni anlam kazanır: give up = vazgeçmek.", langs: ["en"] },
  collocation: { label: { tr: "Kelime eşleşmeleri", en: "Collocations" }, hintTr: "Bazı kelimeler kalıp olarak kullanılır: make a mistake (do a mistake değil).", langs: "all" },
  "word-choice": { label: { tr: "Kelime seçimi", en: "Word choice" }, hintTr: "Anlam yakın ama bağlama uymayan kelime.", langs: "all" },
  spelling: { label: { tr: "Yazım", en: "Spelling" }, hintTr: "Kelimenin yazılışı.", langs: "all" },
  "false-friends": { label: { tr: "Yalancı eşdeğerler", en: "False friends" }, hintTr: "Türkçeye benzeyen ama farklı anlama gelen kelimeler (ör. 'sympathetic' ≠ sempatik).", langs: "all" },
  register: { label: { tr: "Üslup (resmî/samimi)", en: "Register" }, hintTr: "Duruma uygun resmiyet düzeyi.", langs: "all" },
  "verb-conjugation": { label: { tr: "Fiil çekimi", en: "Verb conjugation" }, hintTr: "Fiil, özneye göre çekimlenmeli.", langs: ["es", "fr", "de", "ru", "ar"] },
  // ── Pronunciation (Turkish speakers) ──
  "th-sound": { label: { tr: "/θ/ ve /ð/ (th) sesleri", en: "TH sounds" }, hintTr: "Dil ucu dişlerin arasına: think /θ/, this /ð/. 't', 's' ya da 'd' ile karıştırmayın.", langs: ["en"] },
  "v-w": { label: { tr: "/v/ – /w/ ayrımı", en: "V vs W" }, hintTr: "/w/ için dudaklar yuvarlanır, dişler dudağa değmez: west ≠ vest.", langs: ["en"] },
  "vowel-length": { label: { tr: "Uzun/kısa ünlüler", en: "Vowel length" }, hintTr: "ship /ɪ/ ile sheep /iː/ farklı kelimelerdir; Almancada Staat ≠ Stadt.", langs: ["en", "de"] },
  "ae-e": { label: { tr: "/æ/ – /e/ ayrımı", en: "/æ/ vs /e/" }, hintTr: "bad /æ/ ağzı daha açık; bed /e/ daha kapalı.", langs: ["en"] },
  "final-devoicing": { label: { tr: "Sondaki tonlu ünsüzler", en: "Final voiced consonants" }, hintTr: "Türkçede sondaki b/d/g sertleşir (kitap). İngilizcede bag ≠ back, eyes ≠ ice: sondaki sesi yumuşak bırak.", langs: ["en"] },
  epenthesis: { label: { tr: "Ünsüz kümelerine ünlü ekleme", en: "Vowel insertion" }, hintTr: "'sport'u 'sipor' gibi söylemeyin: s+p birlikte söylenir.", langs: ["en", "de", "ru"] },
  // ── Other languages ──
  copula: { label: { tr: "Bağ fiili (olmak)", en: "Copula ('to be')" }, hintTr: "Türkçedeki -dır/-im eklerinin karşılığı her dilde farklıdır: İspanyolca ser/estar, Almanca sein, Fransızca être; Rusça ve Arapçada şimdiki zamanda hiç kullanılmaz; Çincede 是 sıfatlarla kullanılmaz.", langs: ["es", "de", "fr", "ru", "ar", "zh"] },
  "question-formation": { label: { tr: "Soru kurma", en: "Question formation" }, hintTr: "Türkçedeki -mı/-mi ekinin karşılığı: Çincede 吗, Fransızcada est-ce que, Almancada fiil başa gelir.", langs: "all" },
  "trill-r": { label: { tr: "Titrek r", en: "Trilled r" }, hintTr: "İspanyolca rr ve Rusça р dil ucunun titreşimiyle çıkar; Türkçe r'den daha güçlüdür.", langs: ["es", "ru"] },
  "velar-fricative": { label: { tr: "Gırtlak 'h' sesi /x/", en: "Velar fricative /x/" }, hintTr: "İspanyolca j, Almanca ach, Rusça х: dilin arkası damağa yaklaşır, hırıltılı bir h.", langs: ["es", "de", "ru", "ar"] },
  "emphatic-consonants": { label: { tr: "Kalın (vurgulu) ünsüzler", en: "Emphatic consonants" }, hintTr: "Arapçada ص ط ض ظ kalın söylenir ve yanlarındaki ünlüyü koyulaştırır: سَيْف ≠ صَيْف.", langs: ["ar"] },
  "retroflex-sibilants": { label: { tr: "zh / ch / sh ve j / q / x", en: "zh/ch/sh vs j/q/x" }, hintTr: "zh/ch/sh'de dil ucu geriye kıvrılır; j/q/x'te dil düz, ön damağa yakın, dudaklar gülümser.", langs: ["zh"] },
  "front-rounded-vowels": { label: { tr: "ü / ö sesleri", en: "Front rounded vowels" }, hintTr: "Türkçedeki ü ve ö, Fransızca u/eu ve Almanca ü/ö ile aynıdır. Yazıya aldanma: Fransızca 'tu' = tü, 'tout' = tu.", langs: ["fr", "de"] },
  "hard-soft": { label: { tr: "Sert / yumuşak ünsüzler", en: "Hard vs soft consonants" }, hintTr: "Rusçada и, е, ё, ю, я ve ь önceki ünsüzü inceltir: мат ≠ мать. ы ise Türkçe ı'ya yakındır.", langs: ["ru"] },
  pharyngeals: { label: { tr: "Gırtlak sesleri (ح ع)", en: "Pharyngeals (ح ع)" }, hintTr: "ح güçlü ve nefesli bir h, ع gırtlakta sıkışan sesli bir ses; ه ise hafif h'dir.", langs: ["ar"] },
  "grammatical-gender": { label: { tr: "Dilbilgisel cinsiyet", en: "Grammatical gender" }, hintTr: "Türkçede yok; isimlerin cinsiyetini artikeliyle birlikte ezberleyin.", langs: ["de", "fr", "es", "ru", "ar"] },
  "case-endings": { label: { tr: "Hâl ekleri", en: "Case endings" }, hintTr: "Türkçedeki -i, -e, -de gibi hâller Almanca/Rusçada artikel ya da isim sonu ile gösterilir.", langs: ["de", "ru", "ar"] },
  "ser-estar": { label: { tr: "ser / estar", en: "ser / estar" }, hintTr: "Kalıcı özellik: ser; geçici durum ve konum: estar.", langs: ["es"] },
  "past-tense": { label: { tr: "Geçmiş zaman çekimi", en: "Past tense" }, hintTr: "Türkçedeki -di'li geçmişin karşılığı: İspanyolcada pretérito indefinido (hablé), Fransızcada passé composé (j'ai parlé), Almancada konuşmada Perfekt (ich habe gesprochen).", langs: ["es", "fr", "de", "ru"] },
  "auxiliary-choice": { label: { tr: "Yardımcı fiil seçimi", en: "Auxiliary choice" }, hintTr: "Hareket ve durum değişikliği bildiren fiiller Almancada sein, Fransızcada être ile kurulur: ich bin gefahren, je suis allé(e).", langs: ["de", "fr"] },
  "near-future": { label: { tr: "Yakın gelecek (gitmek + mastar)", en: "Near future (go + infinitive)" }, hintTr: "Planlar için İspanyolcada ir a + mastar (voy a viajar), Fransızcada aller + mastar (je vais voyager). Fransızcada arada edat yok, İspanyolcada 'a' zorunlu.", langs: ["es", "fr"] },
  "verb-aspect": { label: { tr: "Fiil görünüşü", en: "Verb aspect" }, hintTr: "Rusçada süreç (bitmemiş) ve sonuç (bitmiş) için farklı fiiller vardır.", langs: ["ru"] },
  tones: { label: { tr: "Tonlar", en: "Tones" }, hintTr: "Mandarin'de ton anlamı değiştirir: mā (anne) ≠ mǎ (at).", langs: ["zh"] },
  "measure-words": { label: { tr: "Sayı sözcükleri", en: "Measure words" }, hintTr: "Sayı ile isim arasına sayı sözcüğü gelir: 一个人, 三本书.", langs: ["zh"] },
  "nasal-vowels": { label: { tr: "Genizden ünlüler", en: "Nasal vowels" }, hintTr: "on/an/in seslerinde 'n' söylenmez, ses genizden çıkar.", langs: ["fr"] },
  stress: { label: { tr: "Vurgu", en: "Stress" }, hintTr: "Rusçada vurgu yeri değişkendir ve ünlü sesini değiştirir.", langs: ["ru", "en"] },
  script: { label: { tr: "Alfabe / yazı", en: "Script" }, hintTr: "Harflerin biçimi ve sesi.", langs: ["ar", "ru", "zh"] },
};

export function tagLabel(tag: string, locale: "tr" | "en"): string {
  return ERROR_TAGS[tag]?.label[locale] ?? tag;
}
