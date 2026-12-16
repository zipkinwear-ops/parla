/**
 * Spanish A2 — first units beyond the starter course: talking about the past
 * (pretérito indefinido) and making plans (ir a + infinitivo). Castilian
 * forms; notes mark Latin American usage where it differs.
 */
import { drills, sentenceMaker, vocabMaker } from "../helpers";
import type { CourseInput } from "../registry";
import type { UnitInput } from "../types";

const v = vocabMaker("es");
const u06 = sentenceMaker("es", "u06");
const u07 = sentenceMaker("es", "u07");

const units: UnitInput[] = [
  {
    id: "es.a2.u06",
    level: "a2",
    icon: "📸",
    title: { tr: "El fin de semana pasado", en: "Last weekend" },
    goal: { tr: "Geçmişte yaptıklarını anlatmak", en: "Talk about what you did in the past" },
    canDo: [
      { tr: "Geçen hafta sonu ne yaptığımı anlatabilirim.", en: "I can say what I did last weekend." },
      { tr: "Birine geçmişteki bir olayı sorabilirim.", en: "I can ask someone about a past event." },
    ],
    grammar: ["es.g.preterite"],
    vocab: [
      v("ayer", "ayer", "/aˈʝeɾ/", "adv", "dün", "", "Ayer fui al cine.", "Dün sinemaya gittim."),
      v("anoche", "anoche", "/aˈnotʃe/", "adv", "dün gece", "", "Anoche cené con mis padres.", "Dün gece ailemle akşam yemeği yedim."),
      v("fin-de-semana", "el fin de semana", "/fin de seˈmana/", "noun", "hafta sonu", "", "El fin de semana pasado visité a mi abuela.", "Geçen hafta sonu büyükannemi ziyaret ettim.", { gender: "m" }),
      v("pasado", "pasado", "/paˈsaðo/", "adj", "geçen, geçmiş", "", "La semana pasada llovió mucho.", "Geçen hafta çok yağmur yağdı.", { rel: ["pasada"] }),
      v("playa", "la playa", "/ˈplaʝa/", "noun", "plaj, sahil", "", "Fuimos a la playa en agosto.", "Ağustosta plaja gittik.", { gender: "f" }),
      v("visitar", "visitar", "/bisiˈtaɾ/", "verb", "ziyaret etmek", "", "Visité el Museo del Prado.", "Prado Müzesi'ni ziyaret ettim."),
      v("viajar", "viajar", "/bjaˈxaɾ/", "verb", "seyahat etmek", "", "Viajamos a Sevilla en tren.", "Sevilla'ya trenle seyahat ettik."),
      v("pelicula", "la película", "/peˈlikula/", "noun", "film", "", "Vimos una película muy buena.", "Çok iyi bir film izledik.", { gender: "f" }),
      v("comprar", "comprar", "/komˈpɾaɾ/", "verb", "satın almak", "", "Compré un regalo para mi hermana.", "Kız kardeşime bir hediye aldım."),
      v("divertido", "divertido", "/diβeɾˈtiðo/", "adj", "eğlenceli", "", "Fue un día muy divertido.", "Çok eğlenceli bir gündü.", { rel: ["divertida"] }),
      v("concierto", "el concierto", "/konˈθjeɾto/", "noun", "konser", "", "El concierto empezó a las diez.", "Konser saat onda başladı.", { gender: "m" }),
      v("regalo", "el regalo", "/reˈɣalo/", "noun", "hediye", "", "¡Gracias por el regalo!", "Hediye için teşekkürler!", { gender: "m" }),
    ],
    sentences: [
      u06(1, "Ayer fui al cine.", "Dün sinemaya gittim.", "past-tense"),
      u06(2, "El sábado visité a mi abuela.", "Cumartesi büyükannemi ziyaret ettim.", "past-tense"),
      u06(3, "Anoche cenamos en un restaurante.", "Dün gece bir restoranda akşam yemeği yedik.", "past-tense"),
      u06(4, "¿Qué hiciste el fin de semana?", "Hafta sonu ne yaptın?", "past-tense"),
      u06(5, "Compré un libro y dos camisetas.", "Bir kitap ve iki tişört aldım.", "past-tense"),
      u06(6, "Fue un viaje muy divertido.", "Çok eğlenceli bir yolculuktu.", "past-tense"),
      u06(7, "Mis amigos viajaron a Granada en tren.", "Arkadaşlarım trenle Granada'ya gitti.", "past-tense"),
      u06(8, "No vi la película.", "Filmi görmedim.", "past-tense"),
    ],
  },
  {
    id: "es.a2.u07",
    level: "a2",
    icon: "🧳",
    title: { tr: "Planes y viajes", en: "Plans and trips" },
    goal: { tr: "Planlarını anlatmak, yolculuk ayarlamak", en: "Talk about plans and arrange a trip" },
    canDo: [
      { tr: "Gelecek planlarımı anlatabilirim.", en: "I can talk about my plans." },
      { tr: "Bilet ve otel ayırtabilirim.", en: "I can book a ticket and a hotel room." },
    ],
    grammar: ["es.g.ir-a"],
    vocab: [
      v("billete", "el billete", "/biˈʎete/", "noun", "bilet", "", "Quiero un billete de ida y vuelta.", "Gidiş-dönüş bir bilet istiyorum.", { gender: "m", rel: ["el boleto (Latinoamérica)"] }),
      v("maleta", "la maleta", "/maˈleta/", "noun", "bavul", "", "Mi maleta es azul.", "Bavulum mavi.", { gender: "f" }),
      v("hotel", "el hotel", "/oˈtel/", "noun", "otel", "", "El hotel está cerca de la playa.", "Otel plaja yakın.", { gender: "m" }),
      v("reservar", "reservar", "/reseɾˈβaɾ/", "verb", "rezervasyon yapmak, ayırtmak", "", "Voy a reservar una habitación.", "Bir oda ayırtacağım."),
      v("habitacion", "la habitación", "/aβitaˈθjon/", "noun", "oda", "", "Una habitación doble, por favor.", "Bir çift kişilik oda, lütfen.", { gender: "f" }),
      v("avion", "el avión", "/aˈβjon/", "noun", "uçak", "", "El avión sale a las ocho.", "Uçak sekizde kalkıyor.", { gender: "m" }),
      v("manana", "mañana", "/maˈɲana/", "adv", "yarın", "", "Mañana voy a estudiar.", "Yarın ders çalışacağım."),
      v("verano", "el verano", "/beˈɾano/", "noun", "yaz", "", "Este verano vamos a ir a Italia.", "Bu yaz İtalya'ya gideceğiz.", { gender: "m" }),
      v("equipaje", "el equipaje", "/ekiˈpaxe/", "noun", "bagaj", "", "¿Dónde recojo el equipaje?", "Bagajı nereden alıyorum?", { gender: "m" }),
      v("salir", "salir", "/saˈliɾ/", "verb", "çıkmak; (araç) kalkmak", "", "El tren sale a las nueve.", "Tren dokuzda kalkıyor."),
      v("llegar", "llegar", "/ʎeˈɣaɾ/", "verb", "varmak, gelmek", "", "Llegamos a Madrid por la tarde.", "Öğleden sonra Madrid'e varıyoruz."),
      v("pasaporte", "el pasaporte", "/pasaˈpoɾte/", "noun", "pasaport", "", "¿Tienes el pasaporte?", "Pasaportun yanında mı?", { gender: "m" }),
    ],
    sentences: [
      u07(1, "Voy a viajar a Barcelona en julio.", "Temmuzda Barselona'ya gideceğim.", "near-future"),
      u07(2, "¿Qué vas a hacer este verano?", "Bu yaz ne yapacaksın?", "near-future"),
      u07(3, "Vamos a reservar un hotel cerca de la playa.", "Plaja yakın bir otel ayırtacağız.", "near-future"),
      u07(4, "El tren sale a las nueve y media.", "Tren dokuz buçukta kalkıyor."),
      u07(5, "Quiero un billete de ida y vuelta, por favor.", "Gidiş-dönüş bir bilet istiyorum, lütfen."),
      u07(6, "Mis padres van a llegar mañana.", "Annemle babam yarın gelecek.", "near-future"),
      u07(7, "No voy a llevar mucha ropa.", "Çok kıyafet götürmeyeceğim.", "near-future"),
      u07(8, "¿A qué hora llega el avión?", "Uçak saat kaçta varıyor?", "question-formation"),
    ],
  },
];

const grammar: CourseInput["grammar"] = [
  {
    id: "es.g.preterite",
    level: "a2",
    tag: "past-tense",
    title: { tr: "Geçmiş zaman: pretérito indefinido", en: "Past tense: the preterite" },
    summary: { tr: "Bitmiş geçmiş eylemler: ayer, anoche, el año pasado", en: "Completed past actions with ayer, anoche, el año pasado" },
    explanation: {
      tr: "Türkçedeki -di'li geçmiş zamanın en yakın karşılığı pretérito indefinido'dur: belirli bir zamanda bitmiş eylemler (ayer, anoche, el lunes, el año pasado).\n\nDüzenli çekim:\n-AR: -é, -aste, -ó, -amos, -asteis, -aron (hablar → hablé)\n-ER/-IR: -í, -iste, -ió, -imos, -isteis, -ieron (comer → comí, vivir → viví)\n\nVurgu anlamı değiştirir: hablo (konuşurum) ≠ habló (konuştu).\n\nSık düzensizler: ir ve ser aynı çekilir → fui, fuiste, fue, fuimos, fuisteis, fueron; hacer → hice, hiciste, hizo; tener → tuve; estar → estuve; ver → vi, viste, vio.\n\nİspanya'da bugün içinde olanlar için çoğunlukla pretérito perfecto (he comido) kullanılır; Latin Amerika'da indefinido daha yaygındır.",
      en: "The preterite expresses completed actions at a specific past time. Regular endings: -AR -é, -aste, -ó, -amos, -asteis, -aron; -ER/-IR -í, -iste, -ió, -imos, -isteis, -ieron. Ir and ser share the same forms (fui, fue…).",
    },
    table: [
      ["hablar", "hablé, hablaste, habló, hablamos, hablasteis, hablaron"],
      ["comer", "comí, comiste, comió, comimos, comisteis, comieron"],
      ["vivir", "viví, viviste, vivió, vivimos, vivisteis, vivieron"],
      ["ir / ser", "fui, fuiste, fue, fuimos, fuisteis, fueron"],
      ["hacer", "hice, hiciste, hizo, hicimos, hicisteis, hicieron"],
    ],
    examples: [
      { text: "Ayer comí paella.", tr: "Dün paella yedim." },
      { text: "El año pasado fuimos a México.", tr: "Geçen yıl Meksika'ya gittik." },
    ],
    turkishMistakes: [
      { wrong: "Ayer voy al cine.", right: "Ayer fui al cine.", why: "'Ayer' bitmiş geçmişi gösterir; geçmiş zaman çekimi gerekir." },
      { wrong: "Ella hablo con su madre.", right: "Ella habló con su madre.", why: "Vurgu anlamı değiştirir: hablo = konuşurum, habló = konuştu." },
      { wrong: "Yo hací la tarea.", right: "Yo hice la tarea.", why: "hacer düzensizdir: hice, hiciste, hizo." },
    ],
    drills: drills("pret", "past-tense", [
      ["Ayer yo ___ al supermercado.", ["voy", "fui", "vamos"], "fui", "Ayer + bitmiş eylem → fui (ir).", "Dün süpermarkete gittim."],
      ["Anoche nosotros ___ pizza.", ["comimos", "comemos", "comieron"], "comimos", "nosotros, -er fiili → -imos.", "Dün gece pizza yedik."],
      ["¿Qué ___ tú el domingo?", ["hiciste", "haces", "hizo"], "hiciste", "hacer, tú → hiciste.", "Pazar günü ne yaptın?"],
      ["Mis padres ___ en Málaga en 2019.", ["vivieron", "viven", "vivimos"], "vivieron", "ellos → -ieron.", "Annemle babam 2019'da Málaga'da yaşadı."],
      ["El concierto ___ fantástico.", ["fue", "va", "son"], "fue", "Bitmiş tek bir olay → fue (ser).", "Konser harikaydı."],
    ]),
  },
  {
    id: "es.g.ir-a",
    level: "a2",
    tag: "near-future",
    title: { tr: "Yakın gelecek: ir a + mastar", en: "Near future: ir a + infinitive" },
    summary: { tr: "Plan ve niyetleri anlatmak", en: "Talking about plans and intentions" },
    explanation: {
      tr: "Planları anlatmanın en kolay yolu: ir (gitmek) fiilinin şimdiki zamanı + a + mastar.\n\nvoy a, vas a, va a, vamos a, vais a, van a + mastar\n'Voy a comer.' = Yemek yiyeceğim.\n\n'a' edatı unutulmaz: 'Voy comer' yanlıştır.\nOlumsuz: 'No voy a salir.' (no, çekimli fiilden önce)\nZaman ifadeleri: mañana, esta noche, el próximo año, este verano.",
      en: "Present of ir + a + infinitive expresses plans: voy a comer. The preposition a is required; no goes before the conjugated verb.",
    },
    table: [
      ["yo", "voy a + mastar"],
      ["tú", "vas a + mastar"],
      ["él / ella / usted", "va a + mastar"],
      ["nosotros", "vamos a + mastar"],
      ["vosotros", "vais a + mastar"],
      ["ellos / ustedes", "van a + mastar"],
    ],
    examples: [
      { text: "Esta noche voy a cocinar.", tr: "Bu akşam yemek pişireceğim." },
      { text: "¿Vais a venir a la fiesta?", tr: "Partiye gelecek misiniz?" },
    ],
    turkishMistakes: [
      { wrong: "Voy comer.", right: "Voy a comer.", why: "ir + a + mastar: 'a' zorunludur." },
      { wrong: "Mañana yo va a trabajar.", right: "Mañana voy a trabajar.", why: "ir özneye göre çekimlenir: yo → voy." },
      { wrong: "Voy a no salir.", right: "No voy a salir.", why: "Olumsuzluk 'no' çekimli fiilden önce gelir." },
    ],
    drills: drills("ira", "near-future", [
      ["Mañana nosotros ___ a visitar el museo.", ["vamos", "van", "voy"], "vamos", "nosotros → vamos.", "Yarın müzeyi ziyaret edeceğiz."],
      ["¿Tú ___ a estudiar esta noche?", ["vas", "va", "voy"], "vas", "tú → vas.", "Bu akşam ders çalışacak mısın?"],
      ["Ellos van ___ comprar los billetes.", ["a", "de", "en"], "a", "ir + a + mastar.", "Onlar biletleri alacak."],
      ["Yo ___ a llamar a mi madre.", ["voy", "vamos", "vas"], "voy", "yo → voy.", "Annemi arayacağım."],
      ["Este verano ella ___ a trabajar en un hotel.", ["va", "vas", "van"], "va", "ella → va.", "Bu yaz bir otelde çalışacak."],
    ]),
  },
];

const readings: NonNullable<CourseInput["readings"]> = [
  {
    id: "es.r.sevilla",
    level: "a2",
    genre: "story",
    title: "Un fin de semana en Sevilla",
    titleTr: "Sevilla'da bir hafta sonu",
    paragraphs: [
      "El fin de semana pasado mi novio y yo fuimos a Sevilla en tren. Salimos de Madrid el viernes por la tarde y llegamos a las nueve de la noche.",
      "El sábado visitamos la catedral y el Alcázar. Hizo mucho calor, así que por la tarde descansamos en el hotel. Por la noche vimos un espectáculo de flamenco.",
      "El domingo compramos unos regalos para nuestras familias y volvimos a Madrid. El próximo año vamos a ir a Granada.",
    ],
    glossary: [
      { term: "el novio", tr: "erkek arkadaş, sevgili" },
      { term: "hacer calor", tr: "(hava) sıcak olmak" },
      { term: "el espectáculo", tr: "gösteri" },
      { term: "volver", tr: "geri dönmek" },
    ],
    questions: [
      { q: "¿Cómo fueron a Sevilla?", options: ["En avión", "En coche", "En tren"], answer: 2 },
      { q: "¿Qué hicieron el sábado por la noche?", options: ["Vieron un espectáculo de flamenco", "Fueron a la playa", "Cenaron en casa"], answer: 0 },
      { q: "¿Adónde van a ir el próximo año?", options: ["A Granada", "A Valencia", "A Bilbao"], answer: 0 },
    ],
  },
];

export const esA2 = { units, grammar, readings };
