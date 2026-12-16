/**
 * German A2 — talking about the past in speech (Perfekt with haben/sein) and
 * finding your way in town (dative prepositions).
 */
import { drills, sentenceMaker, vocabMaker } from "../helpers";
import type { CourseInput } from "../registry";
import type { UnitInput } from "../types";

const v = vocabMaker("de");
const u05 = sentenceMaker("de", "u05");
const u06 = sentenceMaker("de", "u06");

const units: UnitInput[] = [
  {
    id: "de.a2.u05",
    level: "a2",
    icon: "📸",
    title: { tr: "Am Wochenende", en: "At the weekend" },
    goal: { tr: "Geçmişte yaptıklarını anlatmak (Perfekt)", en: "Say what you did (Perfekt)" },
    canDo: [
      { tr: "Hafta sonu ne yaptığımı anlatabilirim.", en: "I can say what I did at the weekend." },
      { tr: "haben ve sein arasında doğru yardımcı fiili seçebilirim.", en: "I can choose between haben and sein." },
    ],
    grammar: ["de.g.perfekt"],
    vocab: [
      v("gestern", "gestern", "/ˈɡɛstɐn/", "adv", "dün", "", "Gestern war ich im Kino.", "Dün sinemadaydım."),
      v("wochenende", "das Wochenende", "/ˈvɔxn̩ˌʔɛndə/", "noun", "hafta sonu", "", "Was hast du am Wochenende gemacht?", "Hafta sonu ne yaptın?", { gender: "n" }),
      v("besuchen", "besuchen", "/bəˈzuːxn̩/", "verb", "ziyaret etmek", "", "Ich habe meine Oma besucht.", "Büyükannemi ziyaret ettim."),
      v("museum", "das Museum", "/muˈzeːʊm/", "noun", "müze", "", "Das Museum ist montags geschlossen.", "Müze pazartesileri kapalı.", { gender: "n" }),
      v("fahren", "fahren", "/ˈfaːʁən/", "verb", "(araçla) gitmek", "", "Wir sind nach Hamburg gefahren.", "Hamburg'a gittik."),
      v("fahrrad", "das Fahrrad", "/ˈfaːɐ̯ˌʁaːt/", "noun", "bisiklet", "", "Ich fahre mit dem Fahrrad zur Arbeit.", "İşe bisikletle gidiyorum.", { gender: "n" }),
      v("ausflug", "der Ausflug", "/ˈaʊ̯sˌfluːk/", "noun", "gezi, kısa yolculuk", "", "Wir haben einen Ausflug gemacht.", "Bir gezi yaptık.", { gender: "m" }),
      v("schlafen", "schlafen", "/ˈʃlaːfn̩/", "verb", "uyumak", "", "Ich habe lange geschlafen.", "Uzun süre uyudum."),
      v("letzte", "letzte", "/ˈlɛtstə/", "adj", "geçen, son", "", "Letzte Woche war ich krank.", "Geçen hafta hastaydım."),
      v("konzert", "das Konzert", "/kɔnˈtsɛʁt/", "noun", "konser", "", "Das Konzert war toll.", "Konser harikaydı.", { gender: "n" }),
      v("treffen", "treffen", "/ˈtʁɛfn̩/", "verb", "buluşmak, rastlamak", "", "Ich habe Freunde getroffen.", "Arkadaşlarla buluştum."),
      v("bleiben", "bleiben", "/ˈblaɪ̯bn̩/", "verb", "kalmak", "", "Am Sonntag bin ich zu Hause geblieben.", "Pazar günü evde kaldım."),
    ],
    sentences: [
      u05(1, "Ich habe am Samstag Fußball gespielt.", "Cumartesi futbol oynadım.", "past-tense"),
      u05(2, "Wir sind nach Berlin gefahren.", "Berlin'e gittik.", "auxiliary-choice"),
      u05(3, "Was hast du gestern gemacht?", "Dün ne yaptın?", "past-tense"),
      u05(4, "Sie hat ihre Freundin besucht.", "Arkadaşını ziyaret etti.", "past-tense"),
      u05(5, "Am Sonntag bin ich zu Hause geblieben.", "Pazar günü evde kaldım.", "auxiliary-choice"),
      u05(6, "Wir haben einen Ausflug gemacht.", "Bir gezi yaptık.", "past-tense"),
      u05(7, "Ich habe lange geschlafen.", "Uzun süre uyudum.", "past-tense"),
      u05(8, "Gestern war das Wetter schön.", "Dün hava güzeldi.", "past-tense"),
    ],
  },
  {
    id: "de.a2.u06",
    level: "a2",
    icon: "🗺️",
    title: { tr: "In der Stadt", en: "In town" },
    goal: { tr: "Yol sormak ve tarif etmek; Dativ edatları", en: "Ask for and give directions; dative prepositions" },
    canDo: [
      { tr: "Bir yerin nasıl bulunacağını sorabilir ve anlayabilirim.", en: "I can ask how to get somewhere and understand the answer." },
      { tr: "mit, zu, bei, von, seit edatlarını doğru hâlle kullanabilirim.", en: "I can use mit, zu, bei, von and seit with the right case." },
    ],
    grammar: ["de.g.dativ"],
    vocab: [
      v("bahnhof", "der Bahnhof", "/ˈbaːnˌhoːf/", "noun", "tren istasyonu", "", "Der Bahnhof ist in der Nähe.", "İstasyon yakında.", { gender: "m" }),
      v("apotheke", "die Apotheke", "/apoˈteːkə/", "noun", "eczane", "", "Die Apotheke ist neben der Bank.", "Eczane bankanın yanında.", { gender: "f" }),
      v("haltestelle", "die Haltestelle", "/ˈhaltəˌʃtɛlə/", "noun", "durak", "", "Wo ist die nächste Haltestelle?", "En yakın durak nerede?", { gender: "f" }),
      v("strassenbahn", "die Straßenbahn", "/ˈʃtʁaːsn̩ˌbaːn/", "noun", "tramvay", "", "Ich fahre mit der Straßenbahn.", "Tramvayla gidiyorum.", { gender: "f" }),
      v("links", "links", "/lɪŋks/", "adv", "solda, sola", "", "Gehen Sie hier links.", "Buradan sola gidin."),
      v("rechts", "rechts", "/ʁɛçts/", "adv", "sağda, sağa", "", "Die Post ist rechts.", "Postane sağda."),
      v("geradeaus", "geradeaus", "/ɡəʁaːdəˈʔaʊ̯s/", "adv", "dümdüz", "", "Gehen Sie immer geradeaus.", "Hep dümdüz gidin."),
      v("post", "die Post", "/pɔst/", "noun", "postane", "", "Ich gehe zur Post.", "Postaneye gidiyorum.", { gender: "f" }),
      v("arzt", "der Arzt", "/aːɐ̯tst/", "noun", "doktor", "", "Ich muss zum Arzt.", "Doktora gitmem lazım.", { gender: "m", rel: ["die Ärztin"] }),
      v("naehe", "die Nähe", "/ˈnɛːə/", "noun", "yakınlık, civar", "", "Gibt es hier in der Nähe ein Café?", "Buralarda bir kafe var mı?", { gender: "f" }),
      v("weit", "weit", "/vaɪ̯t/", "adj", "uzak", "", "Ist es weit von hier?", "Buradan uzak mı?"),
      v("weg", "der Weg", "/veːk/", "noun", "yol", "", "Können Sie mir den Weg zeigen?", "Bana yolu gösterebilir misiniz?", { gender: "m" }),
    ],
    sentences: [
      u06(1, "Ich fahre mit dem Bus zum Bahnhof.", "İstasyona otobüsle gidiyorum.", "case-endings"),
      u06(2, "Die Apotheke ist neben der Bank.", "Eczane bankanın yanında.", "case-endings"),
      u06(3, "Wie komme ich zur Post?", "Postaneye nasıl giderim?", "case-endings"),
      u06(4, "Gehen Sie geradeaus und dann links.", "Dümdüz gidin, sonra sola dönün."),
      u06(5, "Sie wohnt seit einem Jahr in München.", "Bir yıldır Münih'te yaşıyor.", "case-endings"),
      u06(6, "Ich komme gerade vom Arzt.", "Doktordan yeni geliyorum.", "case-endings"),
      u06(7, "Wir treffen uns bei meiner Schwester.", "Kız kardeşimin evinde buluşuyoruz.", "case-endings"),
      u06(8, "Ist die Haltestelle weit von hier?", "Durak buradan uzak mı?", "question-formation"),
    ],
  },
];

const grammar: CourseInput["grammar"] = [
  {
    id: "de.g.perfekt",
    level: "a2",
    tag: "past-tense",
    title: { tr: "Perfekt: konuşmada geçmiş zaman", en: "Perfekt: the spoken past" },
    summary: { tr: "haben/sein + Partizip II", en: "haben/sein + past participle" },
    explanation: {
      tr: "Almancada konuşurken geçmişi anlatmak için çoğunlukla Perfekt kullanılır (Türkçedeki -di'li geçmişin günlük karşılığı).\n\nYapı: haben/sein (çekimli, 2. sırada) + Partizip II (cümle sonunda)\n'Ich habe Pizza gegessen.' — Pizza yedim.\n\nPartizip II:\n• Düzenli: ge- + kök + -t (machen → gemacht, kaufen → gekauft)\n• Düzensiz: ge- + kök + -en, ünlü değişebilir (essen → gegessen, treffen → getroffen)\n• -ieren fiilleri ge- almaz (studieren → studiert); be-/ver- ile başlayanlar da almaz (besuchen → besucht).\n\nhaben mi sein mi? Yer değiştirme (gehen, fahren, fliegen, kommen) ya da durum değişikliği (aufwachen, einschlafen) bildiren fiiller ve bleiben → sein. Çoğu fiil → haben.\n\nsein ve haben fiillerinin kendisi konuşmada da genellikle Präteritum ile kullanılır: ich war, ich hatte.",
      en: "Spoken German uses the Perfekt for the past: conjugated haben or sein in second position + past participle at the end. Verbs of movement or change of state (and bleiben) take sein; most others take haben.",
    },
    table: [
      ["machen", "ich habe gemacht"],
      ["essen", "ich habe gegessen"],
      ["fahren", "ich bin gefahren"],
      ["bleiben", "ich bin geblieben"],
      ["besuchen", "ich habe besucht"],
    ],
    examples: [
      { text: "Wir haben einen Film gesehen.", tr: "Bir film izledik." },
      { text: "Bist du mit dem Zug gekommen?", tr: "Trenle mi geldin?" },
    ],
    turkishMistakes: [
      { wrong: "Ich habe nach Köln gefahren.", right: "Ich bin nach Köln gefahren.", why: "Yer değiştirme bildiren fiiller sein ile kurulur." },
      { wrong: "Ich habe gegessen eine Pizza.", right: "Ich habe eine Pizza gegessen.", why: "Partizip II cümlenin sonuna gider (Satzklammer)." },
      { wrong: "Ich habe gebesucht.", right: "Ich habe besucht.", why: "be-/ver- ile başlayan fiiller ge- almaz." },
    ],
    drills: drills("perf", "past-tense", [
      ["Ich ___ gestern ins Kino gegangen.", ["bin", "habe", "hat"], "bin", "gehen: yer değiştirme → sein.", "Dün sinemaya gittim."],
      ["Wir haben Pizza ___.", ["gegessen", "geessen", "essen"], "gegessen", "essen → gegessen (düzensiz).", "Pizza yedik."],
      ["Hast du deine Eltern ___?", ["besucht", "gebesucht", "besuchen"], "besucht", "be- ile başlayan fiil ge- almaz.", "Aileni ziyaret ettin mi?"],
      ["Sie ___ das ganze Wochenende zu Hause geblieben.", ["ist", "hat", "sind"], "ist", "bleiben → sein; sie (o, tekil) → ist.", "Bütün hafta sonu evde kaldı."],
      ["Er hat Medizin ___.", ["studiert", "gestudiert", "studieren"], "studiert", "-ieren fiilleri ge- almaz.", "Tıp okudu."],
    ]),
  },
  {
    id: "de.g.dativ",
    level: "a2",
    tag: "case-endings",
    title: { tr: "Dativ ve Dativ edatları", en: "The dative and dative prepositions" },
    summary: { tr: "aus, bei, mit, nach, seit, von, zu + Dativ", en: "aus, bei, mit, nach, seit, von, zu + dative" },
    explanation: {
      tr: "Türkçede -e, -de, -den hal eklerini isme ekleriz; Almancada bu görevi çoğunlukla edat + artikelin hâli üstlenir.\n\nŞu edatlar her zaman Dativ ister: aus, bei, mit, nach, seit, von, zu (ve gegenüber).\n\nDativ artikelleri:\n• der → dem, das → dem, die → der, çoğul die → den (+ isme -n: mit den Kindern)\n• ein → einem, eine → einer; kein → keinem / keiner\n\nKaynaşmalar: zu + dem = zum, zu + der = zur, von + dem = vom, bei + dem = beim.\n\n'mit dem Bus' = otobüsle, 'zum Arzt' = doktora, 'seit einem Jahr' = bir yıldır.",
      en: "aus, bei, mit, nach, seit, von and zu always take the dative: der/das → dem, die → der, plural → den (+ -n). Contractions: zum, zur, vom, beim.",
    },
    table: [
      ["der / das", "dem — mit dem Zug"],
      ["die", "der — mit der Straßenbahn"],
      ["Plural", "den + -n — mit den Kindern"],
      ["ein / eine", "einem / einer — seit einem Monat"],
      ["zu + dem / der", "zum / zur"],
    ],
    examples: [
      { text: "Ich wohne bei meinen Eltern.", tr: "Annemlerin yanında oturuyorum." },
      { text: "Das Geschenk ist von meiner Freundin.", tr: "Hediye kız arkadaşımdan." },
    ],
    turkishMistakes: [
      { wrong: "Ich fahre mit der Bus.", right: "Ich fahre mit dem Bus.", why: "der Bus → Dativ'de dem." },
      { wrong: "Ich gehe zu die Post.", right: "Ich gehe zur Post.", why: "zu + Dativ; zu der → zur." },
      { wrong: "Ich wohne hier seit ein Jahr.", right: "Ich wohne seit einem Jahr hier.", why: "seit Dativ ister: ein Jahr → einem Jahr." },
    ],
    drills: drills("dat", "case-endings", [
      ["Ich fahre mit ___ Zug nach Wien.", ["dem", "den", "der"], "dem", "der Zug → mit dem.", "Viyana'ya trenle gidiyorum."],
      ["Wir gehen heute ___ Arzt.", ["zum", "zur", "zu den"], "zum", "der Arzt → zu dem = zum.", "Bugün doktora gidiyoruz."],
      ["Das Buch ist von ___ Lehrerin.", ["der", "die", "dem"], "der", "die Lehrerin → Dativ'de der.", "Kitap öğretmenden."],
      ["Er wohnt seit ___ Monat in Köln.", ["einem", "einen", "ein"], "einem", "der Monat, seit + Dativ → einem.", "Bir aydır Köln'de oturuyor."],
      ["Ich spiele mit ___ Kindern.", ["den", "die", "dem"], "den", "Çoğul Dativ → den (+ -n).", "Çocuklarla oynuyorum."],
    ]),
  },
];

const readings: NonNullable<CourseInput["readings"]> = [
  {
    id: "de.r.umzug",
    level: "a2",
    genre: "story",
    title: "Der Umzug",
    titleTr: "Taşınma",
    paragraphs: [
      "Letzten Monat bin ich nach Leipzig gezogen. Ich habe dort eine neue Stelle in einem Krankenhaus gefunden.",
      "Die erste Woche war anstrengend. Ich habe viele Kisten getragen und wenig geschlafen. Aber meine Nachbarin hat mir geholfen.",
      "Am Wochenende sind wir zusammen in die Stadt gegangen. Wir haben den Bahnhof, den Markt und ein kleines Café gesehen. Jetzt fühle ich mich fast zu Hause.",
    ],
    glossary: [
      { term: "umziehen", tr: "taşınmak" },
      { term: "die Stelle", tr: "iş, pozisyon" },
      { term: "anstrengend", tr: "yorucu" },
      { term: "die Kiste", tr: "kutu, koli" },
    ],
    questions: [
      { q: "Wohin ist die Person gezogen?", options: ["Nach Berlin", "Nach Leipzig", "Nach Köln"], answer: 1 },
      { q: "Wer hat geholfen?", options: ["Die Nachbarin", "Der Chef", "Die Schwester"], answer: 0 },
      { q: "Wie war die erste Woche?", options: ["Langweilig", "Anstrengend", "Ruhig"], answer: 1 },
    ],
  },
];

export const deA2 = { units, grammar, readings };
