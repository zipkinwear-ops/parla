/**
 * Arabic (Modern Standard Arabic) starter course. Two script units cover all 28
 * letters; many Turkish speakers already know the letter names (elif, be, te…)
 * and a large shared vocabulary (kitap, kalem, ders, misafir, muallim).
 * Texts are fully vowelled for beginners; answer checking ignores harakat, so
 * learners can type without vowel marks. Sentences use pausal forms (no final
 * case vowels), as is normal when reading short sentences aloud.
 */
import { drills, sentenceMaker, vocabMaker } from "../helpers";
import type { CourseInput } from "../registry";

const v = vocabMaker("ar");
const u03 = sentenceMaker("ar", "u03");
const u04 = sentenceMaker("ar", "u04");

/** Letter card: L(slug, letter, nameRom, soundTr, ipa, exampleWord, exampleTr, noteTr?) */
const L = (slug: string, letter: string, rom: string, soundTr: string, ipa: string, ex: string, exTr: string, note = "") =>
  v(`letter-${slug}`, letter, ipa, "letter", soundTr, note, ex, exTr, { rom });

export const arCourse: CourseInput = {
  lang: "ar",
  units: [
    {
      id: "ar.prea1.u01",
      level: "prea1",
      icon: "🔤",
      script: true,
      title: { tr: "Arap alfabesi 1: elif'ten sad'a", en: "Arabic script 1: alif to ṣād" },
      goal: { tr: "İlk 14 harfi ve seslerini tanımak", en: "Recognise the first 14 letters and their sounds" },
      canDo: [
        { tr: "Harfleri tek başına gördüğümde tanıyabilirim.", en: "I can recognise these letters in isolation." },
        { tr: "ح ile خ'yi ve س ile ص'yi duyarak ayırmaya başlayabilirim.", en: "I can start to hear the difference between ح/خ and س/ص." },
      ],
      vocab: [
        L("alif", "ا", "alif", "elif — uzun a (â)", "/aː/", "أَنَا", "ben", "Kelime başında hemze (أ) taşır."),
        L("ba", "ب", "bā'", "be — b", "/b/", "بَيْت", "ev"),
        L("ta", "ت", "tā'", "te — t", "/t/", "تُفَّاح", "elma"),
        L("tha", "ث", "thā'", "se — peltek s (think)", "/θ/", "ثَلَاثَة", "üç", "İngilizce 'think'teki th sesi."),
        L("jim", "ج", "jīm", "cim — c", "/d͡ʒ/", "جَمِيل", "güzel"),
        L("ha", "ح", "ḥā'", "ha — güçlü, nefesli h", "/ħ/", "حَلِيب", "süt", "Gırtlağı daraltarak, hırıltısız çıkan güçlü h."),
        L("kha", "خ", "khā'", "hı — hırıltılı h", "/x/", "خُبْز", "ekmek"),
        L("dal", "د", "dāl", "dal — d", "/d/", "دَرْس", "ders"),
        L("dhal", "ذ", "dhāl", "zel — peltek z (this)", "/ð/", "ذَهَب", "altın", "İngilizce 'this'teki th sesi."),
        L("ra", "ر", "rā'", "ra — r", "/r/", "رَجُل", "adam"),
        L("zay", "ز", "zāy", "ze — z", "/z/", "زَيْت", "(sıvı) yağ"),
        L("sin", "س", "sīn", "sin — s", "/s/", "سَلَام", "selam, barış"),
        L("shin", "ش", "shīn", "şın — ş", "/ʃ/", "شَمْس", "güneş"),
        L("sad", "ص", "ṣād", "sad — kalın s", "/sˤ/", "صَدِيق", "arkadaş", "Dil kökü geriye çekilir; ses koyulaşır."),
      ],
      sentences: [],
    },
    {
      id: "ar.prea1.u02",
      level: "prea1",
      icon: "🔠",
      script: true,
      title: { tr: "Arap alfabesi 2: dad'dan ye'ye", en: "Arabic script 2: ḍād to yā'" },
      goal: { tr: "Kalan 14 harfi tanımak", en: "Recognise the remaining 14 letters" },
      canDo: [
        { tr: "28 harfin tamamını tanıyabilirim.", en: "I can recognise all 28 letters." },
        { tr: "Kalın ünsüzleri (ض ط ظ) inceleriyle karşılaştırabilirim.", en: "I can compare emphatic consonants (ض ط ظ) with plain ones." },
      ],
      vocab: [
        L("dad", "ض", "ḍād", "dad — kalın d", "/dˤ/", "ضَيْف", "misafir"),
        L("ta-emph", "ط", "ṭā'", "tı — kalın t", "/tˤ/", "طَالِب", "öğrenci"),
        L("za-emph", "ظ", "ẓā'", "zı — kalın peltek z", "/ðˤ/", "ظُهْر", "öğle"),
        L("ayn", "ع", "ʿayn", "ayn — gırtlak sıkışması", "/ʕ/", "عَيْن", "göz", "Türkçede yok; gırtlağı sıkıştırarak çıkan sesli bir ses."),
        L("ghayn", "غ", "ghayn", "gayn — gırtlaktan ğ", "/ɣ/", "غُرْفَة", "oda", "Fransızca r'ye benzer."),
        L("fa", "ف", "fā'", "fe — f", "/f/", "فِيل", "fil"),
        L("qaf", "ق", "qāf", "kaf — gırtlağa yakın kalın k", "/q/", "قَلَم", "kalem"),
        L("kaf", "ك", "kāf", "kef — k", "/k/", "كِتَاب", "kitap"),
        L("lam", "ل", "lām", "lam — l", "/l/", "لَيْل", "gece"),
        L("mim", "م", "mīm", "mim — m", "/m/", "مَاء", "su"),
        L("nun", "ن", "nūn", "nun — n", "/n/", "نُور", "ışık, nur"),
        L("ha-light", "ه", "hā'", "he — hafif h", "/h/", "هُوَ", "o (erkek)"),
        L("waw", "و", "wāw", "vav — w / uzun u", "/w/ /uː/", "وَلَد", "çocuk, oğlan"),
        L("ya", "ي", "yā'", "ye — y / uzun i", "/j/ /iː/", "يَد", "el"),
      ],
      sentences: [],
    },
    {
      id: "ar.a1.u03",
      level: "a1",
      icon: "👋",
      title: { tr: "مَرْحَبًا — Merhaba", en: "مَرْحَبًا — Hello" },
      goal: { tr: "Selamlaşmak ve kendini tanıtmak", en: "Greet people and introduce yourself" },
      canDo: [
        { tr: "Selamlaşıp hal hatır sorabilirim.", en: "I can greet someone and ask how they are." },
        { tr: "'Ben öğrenciyim' gibi isim cümleleri kurabilirim.", en: "I can make nominal sentences like 'I am a student'." },
      ],
      grammar: ["ar.g.nominal-sentence"],
      vocab: [
        v("marhaban", "مَرْحَبًا", "/ˈmarħaban/", "interj", "merhaba", "", "مَرْحَبًا، أَنَا سَارَة.", "Merhaba, ben Sara.", { rom: "marḥaban" }),
        v("salam", "السَّلَامُ عَلَيْكُمْ", "/as.saˈlaːmu ʕaˈlajkum/", "phrase", "selamün aleyküm", "", "السَّلَامُ عَلَيْكُمْ يَا أُسْتَاذ.", "Selamün aleyküm hocam.", { rom: "as-salāmu ʿalaykum" }),
        v("shukran", "شُكْرًا", "/ˈʃukran/", "interj", "teşekkürler", "", "شُكْرًا جَزِيلًا.", "Çok teşekkürler.", { rom: "shukran" }),
        v("min-fadlik", "مِنْ فَضْلِكَ", "/min ˈfadˤlik/", "phrase", "lütfen (erkeğe)", "Kadına: مِنْ فَضْلِكِ", "قَهْوَة، مِنْ فَضْلِكَ.", "Bir kahve, lütfen.", { rom: "min faḍlik" }),
        v("naam", "نَعَمْ", "/ˈnaʕam/", "adv", "evet", "", "نَعَمْ، أَنَا طَالِب.", "Evet, öğrenciyim.", { rom: "naʿam" }),
        v("la", "لَا", "/laː/", "adv", "hayır", "", "لَا، شُكْرًا.", "Hayır, teşekkürler.", { rom: "lā" }),
        v("ana", "أَنَا", "/ˈana/", "pron", "ben", "", "أَنَا مِنْ تُرْكِيَا.", "Ben Türkiye'denim.", { rom: "anā" }),
        v("anta", "أَنْتَ", "/ˈanta/", "pron", "sen (erkek)", "", "هَلْ أَنْتَ طَالِب؟", "Sen öğrenci misin?", { rom: "anta" }),
        v("anti", "أَنْتِ", "/ˈanti/", "pron", "sen (kadın)", "", "هَلْ أَنْتِ مُعَلِّمَة؟", "Sen öğretmen misin?", { rom: "anti" }),
        v("ismi", "اِسْمِي", "/ˈismiː/", "phrase", "benim adım", "", "اِسْمِي أَحْمَد.", "Benim adım Ahmet.", { rom: "ismī" }),
        v("talib", "طَالِب", "/ˈtˤaːlib/", "noun", "öğrenci (erkek)", "Dişili: طَالِبَة", "أَخِي طَالِب.", "Erkek kardeşim öğrenci.", { rom: "ṭālib", gender: "m" }),
        v("muallim", "مُعَلِّم", "/muˈʕallim/", "noun", "öğretmen (erkek)", "Dişili: مُعَلِّمَة. Türkçedeki 'muallim'.", "هُوَ مُعَلِّم.", "O öğretmen.", { rom: "muʿallim", gender: "m" }),
      ],
      sentences: [
        u03(1, "أَنَا طَالِب.", "Ben öğrenciyim.", "copula", ["أَنَا طَالِبَة."]),
        u03(2, "اِسْمِي سَارَة.", "Benim adım Sara."),
        u03(3, "مَا اسْمُكَ؟", "Adın ne?", undefined, ["مَا اسْمُكِ؟"]),
        u03(4, "هُوَ مُعَلِّم.", "O öğretmen.", "copula"),
        u03(5, "هِيَ طَالِبَة.", "O (kız) öğrenci.", "copula"),
        u03(6, "أَنَا مِنْ تُرْكِيَا.", "Ben Türkiye'denim.", "copula"),
        u03(7, "شُكْرًا جَزِيلًا.", "Çok teşekkürler."),
        u03(8, "كَيْفَ حَالُكَ؟", "Nasılsın?", undefined, ["كَيْفَ حَالُكِ؟"]),
      ],
    },
    {
      id: "ar.a1.u04",
      level: "a1",
      icon: "🏠",
      title: { tr: "Aile ve eşyalar", en: "Family and things" },
      goal: { tr: "Belirlilik takısı ال ve cinsiyet uyumu", en: "The article ال and gender agreement" },
      canDo: [
        { tr: "Eşyaları ve aile üyelerini basit sıfatlarla anlatabilirim.", en: "I can describe objects and family members with simple adjectives." },
        { tr: "Güneş ve ay harflerinde ال'ı doğru okuyabilirim.", en: "I can pronounce ال correctly with sun and moon letters." },
      ],
      grammar: ["ar.g.definite-article", "ar.g.gender"],
      vocab: [
        v("bayt", "بَيْت", "/bajt/", "noun", "ev", "", "الْبَيْت كَبِير.", "Ev büyük.", { rom: "bayt", gender: "m" }),
        v("kitab", "كِتَاب", "/kiˈtaːb/", "noun", "kitap", "", "هَذَا كِتَاب.", "Bu bir kitap.", { rom: "kitāb", gender: "m" }),
        v("qalam", "قَلَم", "/ˈqalam/", "noun", "kalem", "", "الْقَلَم صَغِير.", "Kalem küçük.", { rom: "qalam", gender: "m" }),
        v("sayyara", "سَيَّارَة", "/sajˈjaːra/", "noun", "araba", "", "السَّيَّارَة جَمِيلَة.", "Araba güzel.", { rom: "sayyāra", gender: "f" }),
        v("madina", "مَدِينَة", "/maˈdiːna/", "noun", "şehir", "", "هَذِهِ مَدِينَة كَبِيرَة.", "Bu büyük bir şehir.", { rom: "madīna", gender: "f" }),
        v("umm", "أُمّ", "/umm/", "noun", "anne", "", "أُمِّي مُعَلِّمَة.", "Annem öğretmen.", { rom: "umm", gender: "f" }),
        v("ab", "أَب", "/ab/", "noun", "baba", "", "أَبِي طَبِيب.", "Babam doktor.", { rom: "ab", gender: "m" }),
        v("akh", "أَخ", "/ax/", "noun", "erkek kardeş", "", "أَخِي طَالِب.", "Erkek kardeşim öğrenci.", { rom: "akh", gender: "m" }),
        v("ukht", "أُخْت", "/uxt/", "noun", "kız kardeş", "", "أُخْتِي صَغِيرَة.", "Kız kardeşim küçük.", { rom: "ukht", gender: "f" }),
        v("kabir", "كَبِير", "/kaˈbiːr/", "adj", "büyük", "Dişili: كَبِيرَة", "الْبَيْت كَبِير.", "Ev büyük.", { rom: "kabīr", alt: ["كبيرة"] }),
        v("saghir", "صَغِير", "/sˤaˈɣiːr/", "adj", "küçük", "Dişili: صَغِيرَة", "الْقَلَم صَغِير.", "Kalem küçük.", { rom: "ṣaghīr", alt: ["صغيرة"] }),
        v("jamil", "جَمِيل", "/d͡ʒaˈmiːl/", "adj", "güzel", "Dişili: جَمِيلَة", "الشَّمْس جَمِيلَة.", "Güneş güzel.", { rom: "jamīl", alt: ["جميلة"] }),
      ],
      sentences: [
        u04(1, "الْبَيْت كَبِير.", "Ev büyük.", "articles"),
        u04(2, "السَّيَّارَة جَمِيلَة.", "Araba güzel.", "grammatical-gender"),
        u04(3, "هَذَا كِتَاب.", "Bu bir kitap.", "articles"),
        u04(4, "هَذِهِ مَدِينَة كَبِيرَة.", "Bu büyük bir şehir.", "grammatical-gender"),
        u04(5, "أُمِّي مُعَلِّمَة.", "Annem öğretmen.", "grammatical-gender"),
        u04(6, "أَخِي طَالِب.", "Erkek kardeşim öğrenci."),
        u04(7, "الْقَلَم صَغِير.", "Kalem küçük.", "articles"),
        u04(8, "الشَّمْس جَمِيلَة.", "Güneş güzel.", "articles"),
      ],
    },
  ],
  grammar: [
    {
      id: "ar.g.nominal-sentence",
      level: "a1",
      tag: "copula",
      title: { tr: "İsim cümlesi: 'olmak' fiili yok", en: "Nominal sentences: no verb 'to be'" },
      summary: { tr: "أَنَا طَالِب = Ben öğrenciyim", en: "أَنَا طَالِب = I am a student" },
      explanation: {
        tr: "Arapçada şimdiki zamanda 'olmak' fiili kullanılmaz; özne ve yüklem yan yana gelir: أَنَا طَالِب (ana ṭālib) = Ben öğrenciyim.\n\nZamirler cinsiyete göre değişir: أَنْتَ (anta) erkeğe 'sen', أَنْتِ (anti) kadına 'sen'; هُوَ (huwa) 'o' (erkek), هِيَ (hiya) 'o' (kadın).\n\nYüklem de özneye uyar: هُوَ طَالِب / هِيَ طَالِبَة.\n\nSoru için cümle başına هَلْ (hal) eklenir — Türkçedeki 'mı' ekinin işlevi: هَلْ أَنْتَ طَالِب؟",
        en: "Arabic has no present-tense 'to be': أَنَا طَالِب. Pronouns and predicates agree in gender (أَنْتَ/أَنْتِ, هُوَ/هِيَ). Yes/no questions start with هَلْ.",
      },
      table: [
        ["أَنَا (ana)", "ben"],
        ["أَنْتَ / أَنْتِ (anta / anti)", "sen (e. / k.)"],
        ["هُوَ / هِيَ (huwa / hiya)", "o (e. / k.)"],
        ["هَلْ …؟", "soru: …mı?"],
      ],
      examples: [
        { text: "هُوَ مُهَنْدِس.", tr: "O mühendis." },
        { text: "هَلْ أَنْتِ مِنْ مِصْر؟", tr: "Mısır'dan mısın? (kadına)" },
      ],
      turkishMistakes: [
        { wrong: "أَنْتَ طَالِبَة (kadına)", right: "أَنْتِ طَالِبَة", why: "Kadına hitapta أَنْتِ (anti)." },
        { wrong: "هِيَ طَالِب", right: "هِيَ طَالِبَة", why: "Yüklem dişil özneye uyar: ة eklenir." },
      ],
      drills: drills("nom", "copula", [
        ["___ طَالِب.", ["أَنَا", "أَنْتِ", "هِيَ"], "أَنَا", "طَالِب eril; أَنْتِ ve هِيَ dişil.", "Ben öğrenciyim."],
        ["___ طَالِبَة.", ["هُوَ", "هِيَ", "أَنْتَ"], "هِيَ", "طَالِبَة dişil → هِيَ.", "O (kız) öğrenci."],
        ["أَنَا ___ تُرْكِيَا.", ["مِنْ", "فِي", "عَلَى"], "مِنْ", "Köken: مِنْ (-den).", "Türkiye'denim."],
        ["مَا ___؟", ["اسْمُكَ", "أَنَا", "هُوَ"], "اسْمُكَ", "مَا اسْمُكَ = adın ne?", "Adın ne?"],
        ["___ أَنْتَ طَالِب؟", ["هَلْ", "مَا", "مِنْ"], "هَلْ", "Evet/hayır sorusu → هَلْ.", "Sen öğrenci misin?"],
      ]),
    },
    {
      id: "ar.g.definite-article",
      level: "a1",
      tag: "articles",
      title: { tr: "Belirlilik takısı ال: güneş ve ay harfleri", en: "The article ال: sun and moon letters" },
      summary: { tr: "الْقَمَر al-qamar ama الشَّمْس aş-şams", en: "al-qamar but ash-shams" },
      explanation: {
        tr: "ال (el/al) ismi belirli yapar: كِتَاب = bir kitap, الْكِتَاب = (o) kitap.\n\nAY HARFLERİ (ق, ك, ب, م…) önünde ل okunur: الْقَمَر → al-qamar.\nGÜNEŞ HARFLERİ (ت, د, ر, س, ش, ص, ن…) önünde ل okunmaz, harf çift okunur: الشَّمْس → aş-şams, السَّيَّارَة → as-sayyāra.\n\nTürkçede de bu izler var: 'Abdurrahman' (abd-ar-raḥmān), 'Nasreddin' (naṣr ad-dīn).\n\nİsim cümlesinde: الْبَيْت كَبِير = Ev büyük; بَيْت كَبِير = büyük bir ev (tamlama).",
        en: "ال makes a noun definite. Before moon letters the l is pronounced (al-qamar); before sun letters it assimilates (ash-shams). الْبَيْت كَبِير is a sentence; بَيْت كَبِير is a phrase.",
      },
      table: [
        ["كِتَاب / الْكِتَاب", "bir kitap / kitap"],
        ["ay harfi: الْقَمَر", "al-qamar"],
        ["güneş harfi: الشَّمْس", "ash-shams"],
        ["الْبَيْت كَبِير", "Ev büyük. (cümle)"],
      ],
      examples: [
        { text: "الدَّرْس سَهْل.", tr: "Ders kolay. (ad-dars)" },
        { text: "الْبَاب مَفْتُوح.", tr: "Kapı açık. (al-bāb)" },
      ],
      turkishMistakes: [
        { wrong: "al-shams", right: "ash-shams", why: "ش güneş harfidir: ل okunmaz, ş çift okunur." },
        { wrong: "بَيْت كَبِير (Ev büyük anlamında)", right: "الْبَيْت كَبِير", why: "Cümle için özne belirli olmalı." },
      ],
      drills: drills("al", "articles", [
        ["هَذَا ___.", ["كِتَاب", "الْكِتَاب"], "كِتَاب", "'Bu bir kitap' → belirsiz, ال yok.", "Bu bir kitap."],
        ["___ كَبِير.", ["الْبَيْت", "بَيْت"], "الْبَيْت", "Belirli özne + sıfat = cümle.", "Ev büyük."],
        ["الشَّمْس ___ diye okunur.", ["ash-shams", "al-shams", "a-shams"], "ash-shams", "ش güneş harfi: ل okunmaz, ş çift.", "güneş"],
        ["الْقَمَر ___ diye okunur.", ["al-qamar", "aq-qamar", "a-qamar"], "al-qamar", "ق ay harfi: ل okunur.", "ay"],
        ["السَّيَّارَة ___ diye okunur.", ["as-sayyāra", "al-sayyāra", "a-sayyāra"], "as-sayyāra", "س güneş harfi.", "araba"],
      ]),
    },
    {
      id: "ar.g.gender",
      level: "a1",
      tag: "grammatical-gender",
      title: { tr: "Cinsiyet ve ة (te merbuta)", en: "Gender and tā' marbūṭa" },
      summary: { tr: "ة çoğu zaman dişil; sıfat ve işaret zamiri uyar", en: "ة usually marks feminine; adjectives and demonstratives agree" },
      explanation: {
        tr: "Arapçada isimler eril ya da dişildir. En belirgin dişillik işareti ة (te merbuta)'dır: سَيَّارَة, مَدِينَة. Türkçeye geçen 'medine', 'mektebe' gibi kelimelerde bu ses 'e' olarak kalmıştır.\n\nSıfatlar isme uyar: بَيْت كَبِير / مَدِينَة كَبِيرَة.\nİşaret zamiri de uyar: هَذَا (bu — eril), هَذِهِ (bu — dişil).\n\nBazı dişil isimler ة almaz: أُمّ (anne), شَمْس (güneş).",
        en: "ة usually marks feminine nouns. Adjectives agree (كَبِير / كَبِيرَة) and so do demonstratives (هَذَا / هَذِهِ). Some feminine nouns lack ة: أُمّ, شَمْس.",
      },
      table: [
        ["eril: هَذَا بَيْت كَبِير", "Bu büyük bir ev."],
        ["dişil: هَذِهِ سَيَّارَة جَمِيلَة", "Bu güzel bir araba."],
        ["ة'siz dişil", "أُمّ، شَمْس"],
      ],
      examples: [
        { text: "هَذِهِ غُرْفَة صَغِيرَة.", tr: "Bu küçük bir oda." },
        { text: "هَذَا قَلَم جَدِيد.", tr: "Bu yeni bir kalem." },
      ],
      turkishMistakes: [
        { wrong: "سَيَّارَة جَمِيل", right: "سَيَّارَة جَمِيلَة", why: "Sıfat dişil isme uyar." },
        { wrong: "هَذَا مَدِينَة", right: "هَذِهِ مَدِينَة", why: "Dişil isim → هَذِهِ." },
      ],
      drills: drills("gend", "grammatical-gender", [
        ["سَيَّارَة ___.", ["جَمِيلَة", "جَمِيل"], "جَمِيلَة", "سَيَّارَة dişil → sıfat da dişil.", "Güzel bir araba."],
        ["بَيْت ___.", ["كَبِير", "كَبِيرَة"], "كَبِير", "بَيْت eril → كَبِير.", "Büyük bir ev."],
        ["هِيَ ___.", ["مُعَلِّمَة", "مُعَلِّم"], "مُعَلِّمَة", "هِيَ dişil → ة.", "O öğretmen (kadın)."],
        ["___ مَدِينَة جَمِيلَة.", ["هَذِهِ", "هَذَا"], "هَذِهِ", "Dişil isim → هَذِهِ.", "Bu güzel bir şehir."],
        ["___ قَلَم.", ["هَذَا", "هَذِهِ"], "هَذَا", "Eril isim → هَذَا.", "Bu bir kalem."],
      ]),
    },
  ],
  readings: [
    {
      id: "ar.r.ahmad",
      level: "a1",
      genre: "story",
      title: "أَنَا أَحْمَد",
      titleTr: "Ben Ahmet",
      paragraphs: [
        "مَرْحَبًا! أَنَا أَحْمَد. أَنَا مِنْ تُرْكِيَا. أَنَا طَالِب.",
        "هَذَا بَيْتِي. الْبَيْت صَغِير وَجَمِيل.",
        "هَذِهِ أُخْتِي مَرْيَم. هِيَ مُعَلِّمَة.",
      ],
      glossary: [
        { term: "بَيْتِي", tr: "evim" },
        { term: "وَ", tr: "ve" },
        { term: "أُخْتِي", tr: "kız kardeşim" },
      ],
      questions: [
        { q: "Ahmet nereli?", options: ["Mısır", "Türkiye", "Ürdün"], answer: 1 },
        { q: "Ev nasıl?", options: ["Büyük ve eski", "Küçük ve güzel", "Yeni ve büyük"], answer: 1 },
        { q: "Meryem'in mesleği ne?", options: ["Öğretmen", "Öğrenci", "Doktor"], answer: 0 },
      ],
    },
  ],
  listening: [
    {
      id: "ar.l.greeting",
      level: "a1",
      kind: "dialogue",
      title: "تَعَارُف",
      titleTr: "Tanışma",
      accent: "ar-SA",
      lines: [
        { speaker: "سَارَة", text: "السَّلَامُ عَلَيْكُمْ.", voice: "b" },
        { speaker: "عُمَر", text: "وَعَلَيْكُمُ السَّلَام. مَا اسْمُكِ؟", voice: "a" },
        { speaker: "سَارَة", text: "اِسْمِي سَارَة. أَنَا مِنْ تُرْكِيَا. وَأَنْتَ؟", voice: "b" },
        { speaker: "عُمَر", text: "أَنَا عُمَر، مِنْ الْأُرْدُنّ. أَنَا مُعَلِّم.", voice: "a" },
      ],
      questions: [
        { q: "Sara nereli?", options: ["Ürdün", "Türkiye", "Mısır"], answer: 1 },
        { q: "Ömer'in mesleği ne?", options: ["Öğrenci", "Doktor", "Öğretmen"], answer: 2 },
      ],
    },
  ],
  placement: [
    { id: "ar.p.01", level: "prea1", skill: "vocabulary", stem: "Hangisi 'be' harfidir?", options: ["ب", "ت", "ن", "ي"], answer: 0 },
    { id: "ar.p.02", level: "prea1", skill: "vocabulary", stem: "'شُكْرًا' ne demek?", options: ["merhaba", "teşekkürler", "evet", "lütfen"], answer: 1 },
    { id: "ar.p.03", level: "prea1", skill: "vocabulary", stem: "'كِتَاب' ne demek?", options: ["kalem", "ev", "kitap", "kapı"], answer: 2 },
    { id: "ar.p.04", level: "a1", skill: "grammar", stem: "هِيَ ___.", options: ["طَالِب", "طَالِبَة", "طُلَّاب"], answer: 1 },
    { id: "ar.p.05", level: "a1", skill: "grammar", stem: "___ مَدِينَة جَمِيلَة.", options: ["هَذَا", "هَذِهِ", "هُوَ"], answer: 1 },
    { id: "ar.p.06", level: "a1", skill: "grammar", stem: "'الشَّمْس' nasıl okunur?", options: ["al-shams", "ash-shams", "a-shams"], answer: 1 },
    { id: "ar.p.07", level: "a2", skill: "grammar", stem: "ذَهَبْتُ ___ الْمَدْرَسَة.", options: ["إِلَى", "مِنْ", "عَلَى"], answer: 0 },
  ],
  pronunciation: [
    {
      id: "ar.pr.emphatics",
      title: { tr: "Kalın ve ince ünsüzler", en: "Emphatic vs plain consonants" },
      focus: "س/ص ت/ط د/ض ك/ق",
      tag: "emphatic-consonants",
      tipTr: "Kalın ünsüzlerde dil kökü geriye çekilir ve yanındaki ünlü koyulaşır. Türkçedeki 'kar' ile 'kâr' arasındaki k farkını düşün: kalın ünsüzler bu 'kalın' tınının daha güçlü hâlidir.",
      pairs: [
        ["سَيْف", "صَيْف"],
        ["تِين", "طِين"],
        ["دَرْب", "ضَرْب"],
        ["كَلْب", "قَلْب"],
      ],
      sentences: ["الصَّيْف جَمِيل.", "قَلْبِي مَعَكَ."],
    },
    {
      id: "ar.pr.pharyngeals",
      title: { tr: "Gırtlak sesleri: ح ve ع", en: "Pharyngeals: ح and ع" },
      focus: "ح ه ع",
      tag: "pharyngeals",
      tipTr: "ه hafif bir nefestir (Türkçe h). ح için gırtlağı daraltıp güçlü, hırıltısız bir h çıkar — buğulu bir camı silerken nefes verir gibi. ع ise aynı yerden çıkan sesli bir sıkışmadır.",
      pairs: [
        ["حَال", "هَال"],
        ["سَحَر", "سَهَر"],
        ["عَلِمَ", "أَلِمَ"],
      ],
      sentences: ["الْحَمْدُ لِلّٰه.", "عِنْدِي سُؤَال."],
    },
  ],
};
