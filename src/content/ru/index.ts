/**
 * Russian starter course. Begins with a two-unit Cyrillic module (letters that
 * look familiar, "false friends", then new letters). Turkish speakers get a head
 * start: ж = j, ш = ş, ч = ç, ы ≈ ı, and — like Turkish — Russian drops the verb
 * "to be" in the present tense. Stress is shown in the IPA field because it is
 * unpredictable and changes vowel quality.
 */
import { drills, sentenceMaker, vocabMaker } from "../helpers";
import type { CourseInput } from "../registry";

const v = vocabMaker("ru");
const u03 = sentenceMaker("ru", "u03");
const u04 = sentenceMaker("ru", "u04");
const u05 = sentenceMaker("ru", "u05");

/** Letter card: L(slug, letter, translit, soundTr, ipa, exampleWord, exampleTr, noteTr?) */
const L = (slug: string, letter: string, rom: string, soundTr: string, ipa: string, ex: string, exTr: string, note = "") =>
  v(`letter-${slug}`, letter, ipa, "letter", soundTr, note, ex, exTr, { rom });

export const ruCourse: CourseInput = {
  lang: "ru",
  units: [
    {
      id: "ru.prea1.u01",
      level: "prea1",
      icon: "🔤",
      script: true,
      title: { tr: "Kiril alfabesi 1: tanıdık harfler", en: "Cyrillic 1: familiar letters" },
      goal: { tr: "Latin harflerine benzeyen harfleri ve 'yalancı dostları' tanımak", en: "Learn letters that look like Latin ones, including false friends" },
      canDo: [
        { tr: "А, К, М, О, Т gibi harfleri okuyabilirim.", en: "I can read letters such as А, К, М, О, Т." },
        { tr: "В, Н, Р, С, У, Х harflerinin Latin harflerinden farklı okunduğunu bilirim.", en: "I know that В, Н, Р, С, У, Х are read differently from Latin letters." },
      ],
      vocab: [
        L("a", "А а", "a", "a", "/a/", "автобус", "otobüs"),
        L("ye", "Е е", "ye", "ye / e", "/je/", "еда", "yemek", "Kelime başında ve ünlüden sonra 'ye' okunur."),
        L("k", "К к", "k", "k", "/k/", "кот", "kedi"),
        L("m", "М м", "m", "m", "/m/", "мама", "anne"),
        L("o", "О о", "o", "o", "/o/", "окно", "pencere", "Vurgusuzken 'a'ya yakın okunur: окно → [ak-NO]."),
        L("t", "Т т", "t", "t", "/t/", "такси", "taksi"),
        L("v", "В в", "v", "v (B değil!)", "/v/", "вода", "su", "Görünüşü B ama sesi V."),
        L("n", "Н н", "n", "n (H değil!)", "/n/", "нет", "hayır", "Görünüşü H ama sesi N."),
        L("r", "Р р", "r", "r (P değil!)", "/r/", "рыба", "balık", "Görünüşü P ama sesi titrek R."),
        L("s", "С с", "s", "s (C değil!)", "/s/", "сок", "meyve suyu", "Görünüşü C ama sesi S."),
        L("u", "У у", "u", "u (Y değil!)", "/u/", "утро", "sabah", "Görünüşü y ama sesi U."),
        L("kh", "Х х", "kh", "gırtlak h (X değil!)", "/x/", "хлеб", "ekmek", "Görünüşü X ama sesi hırıltılı H."),
      ],
      sentences: [],
    },
    {
      id: "ru.prea1.u02",
      level: "prea1",
      icon: "🔠",
      script: true,
      title: { tr: "Kiril alfabesi 2: yeni harfler", en: "Cyrillic 2: new letters" },
      goal: { tr: "Kalan harfleri ve işaretleri öğrenmek", en: "Learn the remaining letters and signs" },
      canDo: [
        { tr: "Tüm Rus alfabesini okuyabilirim.", en: "I can read the whole Russian alphabet." },
        { tr: "Ж, Ш, Ч harflerini Türkçe j, ş, ç ile eşleştirebilirim.", en: "I can match Ж, Ш, Ч to Turkish j, ş, ç." },
      ],
      vocab: [
        L("b", "Б б", "b", "b", "/b/", "банк", "banka"),
        L("g", "Г г", "g", "g", "/ɡ/", "город", "şehir"),
        L("d", "Д д", "d", "d", "/d/", "дом", "ev"),
        L("zh", "Ж ж", "zh", "j (Türkçe 'jeton'daki gibi)", "/ʐ/", "журнал", "dergi"),
        L("z", "З з", "z", "z", "/z/", "зима", "kış"),
        L("i", "И и", "i", "i", "/i/", "имя", "isim"),
        L("y-short", "Й й", "y", "kısa y", "/j/", "йогурт", "yoğurt"),
        L("l", "Л л", "l", "l", "/l/", "лампа", "lamba"),
        L("p", "П п", "p", "p", "/p/", "парк", "park"),
        L("f", "Ф ф", "f", "f", "/f/", "фото", "fotoğraf"),
        L("ts", "Ц ц", "ts", "ts", "/ts/", "цирк", "sirk"),
        L("ch", "Ч ч", "ch", "ç", "/tɕ/", "чай", "çay"),
        L("sh", "Ш ш", "sh", "ş", "/ʂ/", "школа", "okul"),
        L("shch", "Щ щ", "shch", "uzun yumuşak ş", "/ɕː/", "щи", "lahana çorbası"),
        L("y-hard", "Ы ы", "y", "ı (Türkçe ı'ya yakın)", "/ɨ/", "сыр", "peynir"),
        L("e", "Э э", "e", "e", "/e/", "это", "bu"),
        L("yu", "Ю ю", "yu", "yu", "/ju/", "юбка", "etek"),
        L("ya", "Я я", "ya", "ya", "/ja/", "яблоко", "elma"),
        L("yo", "Ё ё", "yo", "yo (hep vurgulu)", "/jo/", "ёлка", "yılbaşı ağacı", "Çoğu metinde noktasız Е olarak yazılır."),
        L("soft", "Ь ь", "ʹ", "yumuşatma işareti (ses yok)", "/ʲ/", "соль", "tuz", "Önceki ünsüzü inceltir."),
        L("hard", "Ъ ъ", "ʺ", "sertlik işareti (ses yok)", "—", "подъезд", "apartman girişi", "Ünsüz ile ünlüyü ayırır."),
      ],
      sentences: [],
    },
    {
      id: "ru.a1.u03",
      level: "a1",
      icon: "👋",
      title: { tr: "Привет!", en: "Привет!" },
      goal: { tr: "Selamlaşmak ve tanışmak", en: "Greet people and get acquainted" },
      canDo: [
        { tr: "Resmî ve samimi selamlaşabilirim.", en: "I can greet formally and informally." },
        { tr: "'Ben öğrenciyim' gibi cümleleri 'olmak' fiili olmadan kurabilirim.", en: "I can say 'I am a student' without a verb 'to be'." },
      ],
      grammar: ["ru.g.no-copula"],
      vocab: [
        v("privet", "привет", "/prʲɪˈvʲet/", "interj", "selam (samimi)", "", "Привет! Как дела?", "Selam! Nasılsın?", { rom: "privet" }),
        v("zdravstvuyte", "здравствуйте", "/ˈzdrastvʊjtʲe/", "interj", "merhaba (resmî)", "", "Здравствуйте, Анна Петровна!", "Merhaba, Anna Petrovna!", { rom: "zdravstvuyte" }),
        v("spasibo", "спасибо", "/spɐˈsʲibə/", "interj", "teşekkürler", "", "Спасибо большое!", "Çok teşekkürler!", { rom: "spasibo" }),
        v("pozhaluysta", "пожалуйста", "/pɐˈʐaləstə/", "adv", "lütfen; rica ederim", "", "Чай, пожалуйста.", "Çay, lütfen.", { rom: "pozhaluysta" }),
        v("da", "да", "/da/", "adv", "evet", "", "Да, я студент.", "Evet, öğrenciyim.", { rom: "da" }),
        v("net", "нет", "/nʲet/", "adv", "hayır", "", "Нет, спасибо.", "Hayır, teşekkürler.", { rom: "net" }),
        v("izvinite", "извините", "/ɪzvʲɪˈnʲitʲe/", "interj", "affedersiniz", "", "Извините, где метро?", "Affedersiniz, metro nerede?", { rom: "izvinite" }),
        v("menya-zovut", "меня зовут", "/mʲɪˈnʲa zɐˈvut/", "phrase", "benim adım", "", "Меня зовут Элиф.", "Benim adım Elif.", { rom: "menya zovut" }),
        v("drug", "друг", "/druk/", "noun", "arkadaş", "", "Это мой друг.", "Bu benim arkadaşım.", { rom: "drug", gender: "m" }),
        v("student", "студент", "/stʊˈdʲent/", "noun", "öğrenci (erkek)", "", "Я студент.", "Ben öğrenciyim.", { rom: "student", gender: "m", rel: ["студентка"] }),
      ],
      sentences: [
        u03(1, "Я студент.", "Ben öğrenciyim.", "copula", ["Я студентка."]),
        u03(2, "Меня зовут Элиф.", "Benim adım Elif."),
        u03(3, "Как тебя зовут?", "Adın ne?"),
        u03(4, "Он мой друг.", "O benim arkadaşım.", "copula", ["Она моя подруга."]),
        u03(5, "Мы из Турции.", "Biz Türkiye'liyiz.", "copula"),
        u03(6, "Ты врач?", "Doktor musun?", "copula"),
        u03(7, "Очень приятно.", "Çok memnun oldum."),
        u03(8, "Спасибо, всё хорошо.", "Teşekkürler, her şey yolunda."),
      ],
    },
    {
      id: "ru.a1.u04",
      level: "a1",
      icon: "👨‍👩‍👧",
      title: { tr: "Семья и вещи", en: "Family and things" },
      goal: { tr: "Aile ve eşyalar; isimlerin cinsiyeti", en: "Family and objects; noun gender" },
      canDo: [
        { tr: "İsmin sonuna bakarak cinsiyetini tahmin edebilirim.", en: "I can guess a noun's gender from its ending." },
        { tr: "мой / моя / моё'yü doğru kullanabilirim.", en: "I can use мой / моя / моё correctly." },
      ],
      grammar: ["ru.g.gender"],
      vocab: [
        v("mama", "мама", "/ˈmamə/", "noun", "anne", "", "Моя мама врач.", "Annem doktor.", { rom: "mama", gender: "f" }),
        v("papa", "папа", "/ˈpapə/", "noun", "baba", "-a ile biter ama erildir (erkek kişi).", "Мой папа инженер.", "Babam mühendis.", { rom: "papa", gender: "m" }),
        v("brat", "брат", "/brat/", "noun", "erkek kardeş", "", "Это мой брат.", "Bu benim erkek kardeşim.", { rom: "brat", gender: "m" }),
        v("sestra", "сестра", "/sʲɪˈstra/", "noun", "kız kardeş", "", "Это моя сестра.", "Bu benim kız kardeşim.", { rom: "sestra", gender: "f" }),
        v("dom", "дом", "/dom/", "noun", "ev", "", "Дом большой.", "Ev büyük.", { rom: "dom", gender: "m" }),
        v("koshka", "кошка", "/ˈkoʂkə/", "noun", "kedi", "", "У меня есть кошка.", "Bir kedim var.", { rom: "koshka", gender: "f" }),
        v("sobaka", "собака", "/sɐˈbakə/", "noun", "köpek", "", "Собака маленькая.", "Köpek küçük.", { rom: "sobaka", gender: "f" }),
        v("kniga", "книга", "/ˈknʲiɡə/", "noun", "kitap", "", "Книга интересная.", "Kitap ilginç.", { rom: "kniga", gender: "f" }),
        v("okno", "окно", "/ɐkˈno/", "noun", "pencere", "", "Окно открыто.", "Pencere açık.", { rom: "okno", gender: "n" }),
        v("gorod", "город", "/ˈɡorət/", "noun", "şehir", "", "Москва — большой город.", "Moskova büyük bir şehir.", { rom: "gorod", gender: "m" }),
      ],
      sentences: [
        u04(1, "Это мой брат.", "Bu benim erkek kardeşim.", "grammatical-gender"),
        u04(2, "Это моя сестра.", "Bu benim kız kardeşim.", "grammatical-gender"),
        u04(3, "Дом большой.", "Ev büyük.", "grammatical-gender"),
        u04(4, "Окно открыто.", "Pencere açık.", "grammatical-gender"),
        u04(5, "Моя мама врач.", "Annem doktor.", "grammatical-gender"),
        u04(6, "У меня есть кошка.", "Bir kedim var."),
        u04(7, "Книга интересная.", "Kitap ilginç.", "grammatical-gender"),
        u04(8, "Москва — большой город.", "Moskova büyük bir şehir.", "grammatical-gender", undefined, { tokens: ["Москва —", "большой", "город"] }),
      ],
    },
    {
      id: "ru.a1.u05",
      level: "a1",
      icon: "📍",
      title: { tr: "Где?", en: "Where?" },
      goal: { tr: "Yer bildirmek: в / на + -е (bulunma hali)", en: "Say where things are: в / на + prepositional" },
      canDo: [
        { tr: "Bir şeyin ya da kişinin nerede olduğunu söyleyebilirim.", en: "I can say where something or someone is." },
        { tr: "в ve на'dan sonra ismin sonunu -е'ye çevirebilirim.", en: "I can change noun endings to -е after в and на." },
      ],
      grammar: ["ru.g.prepositional"],
      vocab: [
        v("gde", "где", "/ɡdʲe/", "adv", "nerede", "", "Где аптека?", "Eczane nerede?", { rom: "gde" }),
        v("zdes", "здесь", "/zdʲesʲ/", "adv", "burada", "", "Я здесь.", "Buradayım.", { rom: "zdes'" }),
        v("tam", "там", "/tam/", "adv", "orada", "", "Магазин там.", "Mağaza orada.", { rom: "tam" }),
        v("rabota", "работа", "/rɐˈbotə/", "noun", "iş", "", "Мама на работе.", "Annem işte.", { rom: "rabota", gender: "f" }),
        v("shkola", "школа", "/ˈʂkolə/", "noun", "okul", "", "Дети в школе.", "Çocuklar okulda.", { rom: "shkola", gender: "f" }),
        v("park", "парк", "/park/", "noun", "park", "", "Мы в парке.", "Parktayız.", { rom: "park", gender: "m" }),
        v("magazin", "магазин", "/məɡɐˈzʲin/", "noun", "mağaza, dükkân", "", "Магазин рядом.", "Mağaza yakında.", { rom: "magazin", gender: "m" }),
        v("ulitsa", "улица", "/ˈulʲɪtsə/", "noun", "sokak, cadde", "", "Я живу на этой улице.", "Bu sokakta oturuyorum.", { rom: "ulitsa", gender: "f" }),
        v("metro", "метро", "/mʲɪˈtro/", "noun", "metro", "Yabancı kökenli, çekimlenmez.", "Где метро?", "Metro nerede?", { rom: "metro", gender: "n" }),
        v("apteka", "аптека", "/ɐpˈtʲekə/", "noun", "eczane", "", "Аптека на углу.", "Eczane köşede.", { rom: "apteka", gender: "f" }),
      ],
      sentences: [
        u05(1, "Где аптека?", "Eczane nerede?"),
        u05(2, "Я в парке.", "Parktayım.", "case-endings"),
        u05(3, "Мама на работе.", "Annem işte.", "case-endings"),
        u05(4, "Мы живём в Москве.", "Moskova'da yaşıyoruz.", "case-endings"),
        u05(5, "Магазин там.", "Mağaza orada."),
        u05(6, "Он в школе.", "O okulda.", "case-endings", ["Она в школе."]),
        u05(7, "Аптека на улице Пушкина.", "Eczane Puşkin Caddesi'nde.", "case-endings"),
        u05(8, "Я здесь.", "Buradayım."),
      ],
    },
  ],
  grammar: [
    {
      id: "ru.g.no-copula",
      level: "a1",
      tag: "copula",
      title: { tr: "Şimdiki zamanda 'olmak' yok", en: "No 'to be' in the present" },
      summary: { tr: "Я студент = Ben öğrenciyim; geçmişte был, gelecekte буду", en: "Я студент = I am a student; был in the past, буду in the future" },
      explanation: {
        tr: "Rusça bu konuda Türkçeye çok benzer: şimdiki zamanda 'olmak' fiili kullanılmaz.\n'Я студент' = Ben öğrenciyim. 'Он дома' = O evde.\n\nİki isim arasında yazıda bazen tire kullanılır: 'Москва — город.'\n\nGeçmiş ve gelecekte ise быть fiili kullanılır: 'Я был дома' (evdeydim), 'Я буду дома' (evde olacağım).\n\nSahiplik için 'У меня есть…' kalıbı kullanılır — Türkçedeki 'benim … var' yapısına benzer.",
        en: "Russian omits 'to be' in the present: Я студент. The past (был/была/было/были) and future (буду…) use быть. Possession: У меня есть…",
      },
      table: [
        ["Я студент.", "Ben öğrenciyim."],
        ["Он дома.", "O evde."],
        ["Я был / была дома.", "Evdeydim."],
        ["У меня есть машина.", "Benim bir arabam var."],
      ],
      examples: [
        { text: "Мой брат инженер.", tr: "Ağabeyim mühendis." },
        { text: "Вчера я был в театре.", tr: "Dün tiyatrodaydım." },
      ],
      turkishMistakes: [
        { wrong: "Я есть студент.", right: "Я студент.", why: "Şimdiki zamanda есть kullanılmaz (sahiplik dışında)." },
        { wrong: "Я имею кошка.", right: "У меня есть кошка.", why: "Günlük dilde sahiplik 'у меня есть' ile anlatılır." },
      ],
      drills: drills("cop", "copula", [
        ["___ зовут Анна.", ["Меня", "Я", "Мне"], "Меня", "Kalıp: Меня зовут…", "Benim adım Anna."],
        ["У ___ есть машина.", ["меня", "я", "мне"], "меня", "Sahiplik: у меня есть.", "Benim bir arabam var."],
        ["Я ___ Турции.", ["из", "в", "на"], "из", "Köken: из + ülke.", "Türkiye'denim."],
        ["Вчера я ___ дома.", ["был", "есть", "буду"], "был", "Geçmişte быть → был.", "Dün evdeydim."],
        ["Завтра я ___ дома.", ["буду", "был", "есть"], "буду", "Gelecekte быть → буду.", "Yarın evde olacağım."],
      ]),
    },
    {
      id: "ru.g.gender",
      level: "a1",
      tag: "grammatical-gender",
      title: { tr: "İsimlerin cinsiyeti", en: "Noun gender" },
      summary: { tr: "Ünsüz → eril, -а/-я → dişil, -о/-е → nötr", en: "Consonant → masculine, -а/-я → feminine, -о/-е → neuter" },
      explanation: {
        tr: "Rusçada üç cinsiyet vardır ve çoğu zaman sona bakarak anlaşılır:\n• Ünsüzle biten → eril: дом, брат\n• -а / -я → dişil: мама, книга\n• -о / -е → nötr: окно, море\n\nİstisna: erkekleri anlatan -а'lı kelimeler erildir: папа, дедушка.\n-ь ile bitenler eril ya da dişil olabilir; ezberlenmeli.\n\nSıfatlar ve iyelikler cinsiyete uyar: мой брат, моя сестра, моё окно; большой дом, большая книга.",
        en: "Gender usually follows the ending: consonant → m, -а/-я → f, -о/-е → n. Male persons in -а (папа) are masculine. Adjectives and possessives agree: мой/моя/моё.",
      },
      table: [
        ["eril: мой, большой", "мой дом, большой город"],
        ["dişil: моя, большая", "моя сестра, большая книга"],
        ["nötr: моё, большое", "моё окно, большое окно"],
      ],
      examples: [
        { text: "Моя сестра студентка.", tr: "Kız kardeşim öğrenci." },
        { text: "Мой папа врач.", tr: "Babam doktor." },
      ],
      turkishMistakes: [
        { wrong: "моя папа", right: "мой папа", why: "папа erkek kişiyi anlatır → eril." },
        { wrong: "книга интересный", right: "книга интересная", why: "Sıfat dişil isme uyar." },
      ],
      drills: drills("rgen", "grammatical-gender", [
        ["Это ___ брат.", ["мой", "моя", "моё"], "мой", "брат eril → мой.", "Bu benim erkek kardeşim."],
        ["Это ___ сестра.", ["мой", "моя", "моё"], "моя", "сестра dişil → моя.", "Bu benim kız kardeşim."],
        ["Это ___ окно.", ["мой", "моя", "моё"], "моё", "окно nötr → моё.", "Bu benim pencerem."],
        ["Дом ___.", ["большой", "большая", "большое"], "большой", "дом eril → большой.", "Ev büyük."],
        ["Книга ___.", ["интересный", "интересная", "интересное"], "интересная", "книга dişil → -ая.", "Kitap ilginç."],
        ["Это ___ папа.", ["мой", "моя", "моё"], "мой", "папа erkek → eril.", "Bu benim babam."],
      ]),
    },
    {
      id: "ru.g.prepositional",
      level: "a1",
      tag: "case-endings",
      title: { tr: "Bulunma hali: в / на + -е", en: "Prepositional case: в / на + -е" },
      summary: { tr: "Türkçedeki -de/-da: в Москве, на работе", en: "Turkish -de/-da: в Москве, на работе" },
      explanation: {
        tr: "Türkçede 'Moskova'da' deriz; Rusçada edat + ismin sonundaki değişiklik birlikte kullanılır: 'в Москве'.\n\nKural (çoğu isim için): ünsüzle bitene -е eklenir, -а/-я/-о düşer ve -е gelir:\nпарк → в парке · Москва → в Москве · окно → на окне\n\nв = içinde (в школе), на = üstünde ve bazı kalıplar (на работе, на улице, на концерте).",
        en: "Location uses в/на + the prepositional case, usually ending in -е. в = in; на = on and in set phrases (на работе, на улице).",
      },
      table: [
        ["ünsüz + е", "парк → в парке"],
        ["-а → -е", "школа → в школе"],
        ["-о → -е", "окно → на окне"],
        ["на ile kalıplar", "на работе, на улице, на вокзале"],
      ],
      examples: [
        { text: "Мы живём в Москве.", tr: "Moskova'da yaşıyoruz." },
        { text: "Папа на работе.", tr: "Babam işte." },
      ],
      turkishMistakes: [
        { wrong: "Я живу в Москва.", right: "Я живу в Москве.", why: "в'den sonra isim -е alır." },
        { wrong: "в работе", right: "на работе", why: "'İşte' anlamında kalıp: на работе." },
      ],
      drills: drills("prep", "case-endings", [
        ["Я живу в ___.", ["Москва", "Москве", "Москву"], "Москве", "в + -е.", "Moskova'da yaşıyorum."],
        ["Он в ___.", ["парк", "парке", "парка"], "парке", "Ünsüz + е.", "O parkta."],
        ["Мама на ___.", ["работа", "работе", "работу"], "работе", "на работе kalıbı.", "Annem işte."],
        ["Мы в ___.", ["школа", "школе", "школу"], "школе", "-а → -е.", "Okuldayız."],
        ["Книга на ___.", ["стол", "столе", "стола"], "столе", "Üstünde → на + -е.", "Kitap masanın üstünde."],
      ]),
    },
  ],
  readings: [
    {
      id: "ru.r.anna",
      level: "a1",
      genre: "story",
      title: "Меня зовут Анна",
      titleTr: "Benim adım Anna",
      paragraphs: [
        "Привет! Меня зовут Анна. Я из Казани, но сейчас я живу в Москве. Я студентка.",
        "У меня есть брат. Его зовут Иван. Он врач и работает в больнице.",
        "Утром я пью чай, а вечером читаю книгу. Моя кошка всегда рядом.",
      ],
      glossary: [
        { term: "сейчас", tr: "şimdi" },
        { term: "больница", tr: "hastane" },
        { term: "рядом", tr: "yanında, yakında" },
      ],
      questions: [
        { q: "Anna şimdi nerede yaşıyor?", options: ["Kazan'da", "Moskova'da", "İstanbul'da"], answer: 1 },
        { q: "İvan'ın mesleği ne?", options: ["Öğrenci", "Öğretmen", "Doktor"], answer: 2 },
        { q: "Anna akşamları ne yapıyor?", options: ["Kitap okuyor", "Çay içiyor", "Çalışıyor"], answer: 0 },
      ],
    },
  ],
  listening: [
    {
      id: "ru.l.cafe",
      level: "a1",
      kind: "dialogue",
      title: "В кафе",
      titleTr: "Kafede",
      accent: "ru-RU",
      lines: [
        { speaker: "Официант", text: "Здравствуйте! Что вы будете?", voice: "a" },
        { speaker: "Гость", text: "Здравствуйте. Чай с лимоном, пожалуйста.", voice: "b" },
        { speaker: "Официант", text: "Что-нибудь ещё?", voice: "a" },
        { speaker: "Гость", text: "Да, один блин. Сколько стоит?", voice: "b" },
        { speaker: "Официант", text: "Двести рублей.", voice: "a" },
      ],
      questions: [
        { q: "Müşteri ne içiyor?", options: ["Limonlu çay", "Kahve", "Meyve suyu"], answer: 0 },
        { q: "Hesap ne kadar?", options: ["100 ruble", "200 ruble", "300 ruble"], answer: 1 },
      ],
    },
  ],
  placement: [
    { id: "ru.p.01", level: "prea1", skill: "vocabulary", stem: "'спасибо' ne demek?", options: ["teşekkürler", "merhaba", "hayır", "lütfen"], answer: 0 },
    { id: "ru.p.02", level: "prea1", skill: "vocabulary", stem: "'Р' harfi hangi sesi verir?", options: ["p", "r", "b", "v"], answer: 1 },
    { id: "ru.p.03", level: "prea1", skill: "vocabulary", stem: "'чай' nasıl okunur?", options: ["kay", "çay", "şay", "hay"], answer: 1 },
    { id: "ru.p.04", level: "a1", skill: "grammar", stem: "Это ___ сестра.", options: ["мой", "моя", "моё", "мои"], answer: 1 },
    { id: "ru.p.05", level: "a1", skill: "grammar", stem: "Я живу в ___.", options: ["Москва", "Москве", "Москву", "Москвы"], answer: 1 },
    { id: "ru.p.06", level: "a1", skill: "grammar", stem: "Вчера я ___ дома.", options: ["есть", "буду", "был", "быть"], answer: 2 },
    { id: "ru.p.07", level: "a2", skill: "grammar", stem: "У меня нет ___.", options: ["машина", "машины", "машину", "машине"], answer: 1 },
    { id: "ru.p.08", level: "a2", skill: "grammar", stem: "Завтра я ___ письмо.", options: ["напишу", "писал", "пишу вчера", "написал"], answer: 0 },
  ],
  pronunciation: [
    {
      id: "ru.pr.y-i",
      title: { tr: "ы ve и; sert ve yumuşak ünsüzler", en: "ы vs и; hard vs soft consonants" },
      focus: "/ɨ/ /i/",
      tag: "hard-soft",
      tipTr: "ы Türkçe ı'ya çok yakın — avantajın var! и ise önceki ünsüzü inceltir (yumuşatır). Yumuşak işaret ь de aynı işi yapar: мат (mat) ≠ мать (anne).",
      pairs: [
        ["был", "бил"],
        ["мыло", "мило"],
        ["выл", "вил"],
        ["мат", "мать"],
        ["брат", "брать"],
      ],
      sentences: ["Мы были в музее.", "Мама мыла раму."],
    },
    {
      id: "ru.pr.stress",
      title: { tr: "Vurgu ve ünlü zayıflaması", en: "Stress and vowel reduction" },
      focus: "о → [a]",
      tag: "stress",
      tipTr: "Rusçada vurgusuz 'о' [a]'ya yakın okunur: молоко → [məlɐˈko]. Vurgu yeri sabit değildir ve anlamı değiştirebilir: за́мок (şato) / замо́к (kilit). Kelimeleri her zaman vurgusuyla öğren.",
      pairs: [
        ["за́мок", "замо́к"],
        ["му́ка", "мука́"],
        ["до́ма", "дома́"],
      ],
      sentences: ["Молоко очень хорошее.", "Хорошо, спасибо."],
    },
  ],
};
