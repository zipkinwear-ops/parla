/**
 * French A2 — telling what happened (passé composé with avoir/être) and
 * talking about plans (futur proche).
 */
import { drills, sentenceMaker, vocabMaker } from "../helpers";
import type { CourseInput } from "../registry";
import type { UnitInput } from "../types";

const v = vocabMaker("fr");
const u05 = sentenceMaker("fr", "u05");
const u06 = sentenceMaker("fr", "u06");

const units: UnitInput[] = [
  {
    id: "fr.a2.u05",
    level: "a2",
    icon: "📸",
    title: { tr: "Le week-end dernier", en: "Last weekend" },
    goal: { tr: "Geçmişte yaptıklarını anlatmak (passé composé)", en: "Say what you did (passé composé)" },
    canDo: [
      { tr: "Geçen hafta sonu ne yaptığımı anlatabilirim.", en: "I can say what I did last weekend." },
      { tr: "avoir ve être arasında doğru yardımcı fiili seçebilirim.", en: "I can choose between avoir and être." },
    ],
    grammar: ["fr.g.passe-compose"],
    vocab: [
      v("hier", "hier", "/jɛʁ/", "adv", "dün", "", "Hier, j'ai travaillé jusqu'à vingt heures.", "Dün saat yirmiye kadar çalıştım."),
      v("week-end", "le week-end", "/wikɛnd/", "noun", "hafta sonu", "", "Bon week-end !", "İyi hafta sonları!", { gender: "m" }),
      v("dernier", "dernier", "/dɛʁnje/", "adj", "geçen, son", "", "La semaine dernière, il a plu.", "Geçen hafta yağmur yağdı.", { rel: ["dernière"] }),
      v("visiter", "visiter", "/vizite/", "verb", "(bir yeri) gezmek", "", "Nous avons visité le Louvre.", "Louvre'u gezdik."),
      v("randonnee", "la randonnée", "/ʁɑ̃dɔne/", "noun", "doğa yürüyüşü", "", "On a fait une randonnée en montagne.", "Dağda yürüyüş yaptık.", { gender: "f" }),
      v("musee", "le musée", "/myze/", "noun", "müze", "", "Le musée ferme à dix-huit heures.", "Müze saat on sekizde kapanıyor.", { gender: "m" }),
      v("soiree", "la soirée", "/swaʁe/", "noun", "akşam; parti", "", "On a passé une bonne soirée.", "Güzel bir akşam geçirdik.", { gender: "f" }),
      v("rentrer", "rentrer", "/ʁɑ̃tʁe/", "verb", "eve dönmek", "", "Je suis rentré tard.", "Eve geç döndüm.", { alt: ["Je suis rentrée tard."] }),
      v("partir", "partir", "/paʁtiʁ/", "verb", "ayrılmak, yola çıkmak", "", "Le train est parti à l'heure.", "Tren zamanında kalktı."),
      v("plage", "la plage", "/plaʒ/", "noun", "plaj", "", "Nous sommes allés à la plage.", "Plaja gittik.", { gender: "f" }),
      v("faire-du-velo", "faire du vélo", "/fɛʁ dy velo/", "phrase", "bisiklete binmek", "", "Dimanche, j'ai fait du vélo.", "Pazar günü bisiklete bindim."),
      v("genial", "génial", "/ʒenjal/", "adj", "harika", "", "C'était génial !", "Harikaydı!"),
    ],
    sentences: [
      u05(1, "Hier, j'ai mangé au restaurant.", "Dün restoranda yemek yedim.", "past-tense"),
      u05(2, "Nous avons visité le musée d'Orsay.", "Orsay Müzesi'ni gezdik.", "past-tense"),
      u05(3, "Elle est allée à la plage avec ses amis.", "Arkadaşlarıyla plaja gitti.", "auxiliary-choice"),
      u05(4, "Qu'est-ce que tu as fait le week-end dernier ?", "Geçen hafta sonu ne yaptın?", "past-tense", ["Qu'as-tu fait le week-end dernier ?"]),
      u05(5, "Ils sont rentrés très tard.", "Çok geç eve döndüler.", "auxiliary-choice"),
      u05(6, "Je n'ai pas regardé la télé.", "Televizyon izlemedim.", "past-tense", ["Je n'ai pas regardé la télévision."]),
      u05(7, "Dimanche, nous avons fait du vélo.", "Pazar günü bisiklete bindik.", "past-tense", ["Dimanche, on a fait du vélo."]),
      u05(8, "C'était génial !", "Harikaydı!"),
    ],
  },
  {
    id: "fr.a2.u06",
    level: "a2",
    icon: "🧳",
    title: { tr: "Mes projets", en: "My plans" },
    goal: { tr: "Planlarını anlatmak (futur proche), yolculuk ayarlamak", en: "Talk about plans (futur proche) and arrange a trip" },
    canDo: [
      { tr: "Yakın gelecekteki planlarımı anlatabilirim.", en: "I can talk about my plans." },
      { tr: "Bilet ve oda ayırtabilirim.", en: "I can book a ticket and a room." },
    ],
    grammar: ["fr.g.futur-proche"],
    vocab: [
      v("demain", "demain", "/dəmɛ̃/", "adv", "yarın", "", "Demain, je vais travailler.", "Yarın çalışacağım."),
      v("prochain", "prochain", "/pʁɔʃɛ̃/", "adj", "gelecek, bir sonraki", "", "La semaine prochaine, on va déménager.", "Gelecek hafta taşınacağız.", { rel: ["prochaine"] }),
      v("vacances", "les vacances", "/vakɑ̃s/", "noun", "tatil", "", "Où vas-tu passer les vacances ?", "Tatili nerede geçireceksin?", { gender: "f" }),
      v("billet", "le billet", "/bijɛ/", "noun", "bilet", "", "J'ai acheté deux billets de train.", "İki tren bileti aldım.", { gender: "m" }),
      v("valise", "la valise", "/valiz/", "noun", "bavul", "", "Je vais faire ma valise ce soir.", "Bu akşam bavulumu hazırlayacağım.", { gender: "f" }),
      v("reserver", "réserver", "/ʁezɛʁve/", "verb", "rezervasyon yapmak, ayırtmak", "", "Nous allons réserver une chambre.", "Bir oda ayırtacağız."),
      v("chambre", "la chambre", "/ʃɑ̃bʁ/", "noun", "oda (otel, yatak odası)", "", "La chambre a une belle vue.", "Odanın güzel bir manzarası var.", { gender: "f" }),
      v("ete", "l'été", "/ete/", "noun", "yaz", "", "Cet été, je vais apprendre à nager.", "Bu yaz yüzmeyi öğreneceğim.", { gender: "m" }),
      v("apprendre", "apprendre", "/apʁɑ̃dʁ/", "verb", "öğrenmek", "", "Je vais apprendre l'espagnol.", "İspanyolca öğreneceğim."),
      v("bientot", "bientôt", "/bjɛ̃to/", "adv", "yakında", "", "À bientôt !", "Görüşmek üzere!"),
      v("ce-soir", "ce soir", "/sə swaʁ/", "phrase", "bu akşam", "", "Ce soir, on va au restaurant.", "Bu akşam restorana gidiyoruz."),
      v("voyage", "le voyage", "/vwajaʒ/", "noun", "yolculuk, seyahat", "", "Bon voyage !", "İyi yolculuklar!", { gender: "m" }),
    ],
    sentences: [
      u06(1, "Je vais partir en vacances en juillet.", "Temmuzda tatile çıkacağım.", "near-future"),
      u06(2, "Qu'est-ce que tu vas faire ce soir ?", "Bu akşam ne yapacaksın?", "near-future"),
      u06(3, "Nous allons réserver une chambre d'hôtel.", "Bir otel odası ayırtacağız.", "near-future", ["On va réserver une chambre d'hôtel."]),
      u06(4, "Ils vont prendre le train de neuf heures.", "Saat dokuz trenine binecekler.", "near-future"),
      u06(5, "Elle va apprendre à conduire cet été.", "Bu yaz araba kullanmayı öğrenecek.", "near-future"),
      u06(6, "Je ne vais pas travailler demain.", "Yarın çalışmayacağım.", "near-future"),
      u06(7, "Le train part à dix heures.", "Tren saat onda kalkıyor."),
      u06(8, "Bon voyage et à bientôt !", "İyi yolculuklar, görüşmek üzere!"),
    ],
  },
];

const grammar: CourseInput["grammar"] = [
  {
    id: "fr.g.passe-compose",
    level: "a2",
    tag: "past-tense",
    title: { tr: "Passé composé", en: "The passé composé" },
    summary: { tr: "avoir/être + participe passé", en: "avoir/être + past participle" },
    explanation: {
      tr: "Fransızcada konuşmada bitmiş geçmiş eylemler passé composé ile anlatılır (Türkçedeki -di'li geçmiş).\n\nYapı: avoir ya da être (şimdiki zaman) + participe passé\n'J'ai mangé.' — Yedim. 'Je suis parti.' — Ayrıldım.\n\nParticipe passé:\n• -er fiilleri → -é (manger → mangé, parler → parlé)\n• Sık düzensizler: faire → fait, prendre → pris, voir → vu, avoir → eu, être → été, boire → bu\n\nÇoğu fiil avoir alır. être alanlar çoğunlukla hareket ya da durum değişikliği bildirir: aller, venir, partir, arriver, entrer, sortir, rentrer, rester, naître, mourir, tomber… ve tüm dönüşlü fiiller (se lever → je me suis levé).\n\nêtre ile participe özneye uyar: elle est allée, ils sont partis, elles sont rentrées.\n\nOlumsuz: ne + yardımcı fiil + pas + participe → Je n'ai pas mangé.",
      en: "Spoken French uses the passé composé for completed past actions: avoir or être + past participle. Movement/change-of-state verbs and reflexive verbs take être, and then the participle agrees with the subject.",
    },
    table: [
      ["manger", "j'ai mangé"],
      ["faire", "j'ai fait"],
      ["aller", "je suis allé(e)"],
      ["partir", "nous sommes parti(e)s"],
      ["se lever", "je me suis levé(e)"],
    ],
    examples: [
      { text: "Nous avons pris le train.", tr: "Trene bindik." },
      { text: "Elle est née à Marseille.", tr: "Marsilya'da doğdu." },
    ],
    turkishMistakes: [
      { wrong: "J'ai allé au cinéma.", right: "Je suis allé au cinéma.", why: "aller, être ile kurulur." },
      { wrong: "Elle est allé à Paris.", right: "Elle est allée à Paris.", why: "être ile participe özneye uyar: dişil → -e." },
      { wrong: "Je n'ai mangé pas.", right: "Je n'ai pas mangé.", why: "ne … pas yardımcı fiili sarar." },
    ],
    drills: drills("pc", "past-tense", [
      ["Hier, nous ___ un film.", ["avons regardé", "sommes regardés", "regardons"], "avons regardé", "regarder → avoir + regardé.", "Dün bir film izledik."],
      ["Elle ___ à Rome en mai.", ["est allée", "a allé", "est allé"], "est allée", "aller → être; dişil özne → allée.", "Mayısta Roma'ya gitti."],
      ["Tu ___ tes devoirs ?", ["as fait", "es fait", "as faire"], "as fait", "faire → fait (düzensiz), avoir ile.", "Ödevini yaptın mı?"],
      ["Ils ___ à minuit.", ["sont rentrés", "ont rentrés", "sont rentré"], "sont rentrés", "rentrer → être; eril çoğul → rentrés.", "Gece yarısı eve döndüler."],
      ["Je ___ le bus de huit heures.", ["ai pris", "suis pris", "ai prendu"], "ai pris", "prendre → pris.", "Saat sekiz otobüsüne bindim."],
    ]),
  },
  {
    id: "fr.g.futur-proche",
    level: "a2",
    tag: "near-future",
    title: { tr: "Futur proche: aller + mastar", en: "Near future: aller + infinitive" },
    summary: { tr: "Plan ve niyetleri anlatmak", en: "Talking about plans and intentions" },
    explanation: {
      tr: "Yakın gelecek ve planlar için aller (gitmek) + mastar kullanılır: 'Je vais manger.' = Yemek yiyeceğim.\n\naller'in şimdiki zamanı: je vais, tu vas, il/elle/on va, nous allons, vous allez, ils/elles vont\n\nOlumsuz: ne … pas çekimli aller'i sarar → Je ne vais pas sortir.\nZaman ifadeleri: demain, ce soir, la semaine prochaine, cet été, bientôt.\n\nİspanyolcadaki 'ir a' yapısından farklı olarak arada edat yoktur: 'Je vais à manger' yanlıştır.",
      en: "Present of aller + infinitive expresses plans: je vais manger. There is no preposition in between; ne … pas goes around the conjugated aller.",
    },
    table: [
      ["je", "vais + infinitif"],
      ["tu", "vas + infinitif"],
      ["il / elle / on", "va + infinitif"],
      ["nous", "allons + infinitif"],
      ["vous", "allez + infinitif"],
      ["ils / elles", "vont + infinitif"],
    ],
    examples: [
      { text: "On va voir un film ce soir.", tr: "Bu akşam bir film izleyeceğiz." },
      { text: "Vous allez rester combien de temps ?", tr: "Ne kadar kalacaksınız?" },
    ],
    turkishMistakes: [
      { wrong: "Je vais à manger.", right: "Je vais manger.", why: "aller + mastar: arada edat yok." },
      { wrong: "Nous allez partir.", right: "Nous allons partir.", why: "nous → allons." },
      { wrong: "Je vais ne pas venir.", right: "Je ne vais pas venir.", why: "ne … pas çekimli fiili (vais) sarar." },
    ],
    drills: drills("fp", "near-future", [
      ["Demain, nous ___ visiter Versailles.", ["allons", "allez", "vont"], "allons", "nous → allons.", "Yarın Versailles'ı gezeceğiz."],
      ["Ils ___ arriver à midi.", ["vont", "va", "allons"], "vont", "ils → vont.", "Öğlen varacaklar."],
      ["Tu vas ___ le bus ?", ["prendre", "pris", "prends"], "prendre", "aller + mastar.", "Otobüse mi bineceksin?"],
      ["Je ___ pas sortir ce soir.", ["ne vais", "vais ne", "ne va"], "ne vais", "ne … pas aller'i sarar; je → vais.", "Bu akşam dışarı çıkmayacağım."],
      ["Vous ___ rester à Paris ?", ["allez", "allons", "vas"], "allez", "vous → allez.", "Paris'te mi kalacaksınız?"],
    ]),
  },
];

const readings: NonNullable<CourseInput["readings"]> = [
  {
    id: "fr.r.bretagne",
    level: "a2",
    genre: "story",
    title: "Des vacances en Bretagne",
    titleTr: "Bretanya'da tatil",
    paragraphs: [
      "L'été dernier, je suis allée en Bretagne avec ma sœur. Nous avons pris le train à Paris et nous sommes arrivées à Saint-Malo le soir.",
      "Le matin, nous avons marché sur la plage. L'après-midi, nous avons visité la vieille ville et nous avons mangé des crêpes.",
      "Un jour, il a plu toute la journée. Nous sommes restées à l'hôtel et nous avons joué aux cartes. L'année prochaine, nous allons visiter la Normandie.",
    ],
    glossary: [
      { term: "la Bretagne", tr: "Bretanya (Fransa'nın kuzeybatısı)" },
      { term: "marcher", tr: "yürümek" },
      { term: "la crêpe", tr: "krep" },
      { term: "toute la journée", tr: "bütün gün" },
    ],
    questions: [
      { q: "Avec qui est-elle partie ?", options: ["Avec sa mère", "Avec sa sœur", "Avec une amie"], answer: 1 },
      { q: "Qu'est-ce qu'elles ont mangé ?", options: ["Des crêpes", "Une pizza", "Du poisson"], answer: 0 },
      { q: "Où vont-elles aller l'année prochaine ?", options: ["En Bretagne", "En Provence", "En Normandie"], answer: 2 },
    ],
  },
];

export const frA2 = { units, grammar, readings };
