import type { Bilingual, LangCode, Level } from "./types";

/**
 * Real-life role-play simulations. Scenarios are language-neutral: the AI
 * plays the role in the learner's target language and adapts the setting to
 * that culture (currency, place names, politeness norms). Objectives are the
 * can-do goals the end-of-simulation evaluation checks.
 */
export type ScenarioCategory = "daily" | "travel" | "work" | "academic" | "social" | "exam";

export type Scenario = {
  id: string;
  icon: string;
  category: ScenarioCategory;
  minLevel: Level;
  title: Bilingual;
  brief: Bilingual;
  /** Who the AI plays and how (English, for the model). */
  role: string;
  objectives: Bilingual[];
  /** Restrict to some languages (e.g. exam formats); default: all. */
  langs?: LangCode[];
};

export const SCENARIO_CATEGORIES: Record<ScenarioCategory, Bilingual> = {
  daily: { tr: "Günlük hayat", en: "Daily life" },
  travel: { tr: "Seyahat", en: "Travel" },
  work: { tr: "İş hayatı", en: "Work" },
  academic: { tr: "Akademik", en: "Academic" },
  social: { tr: "Sosyal", en: "Social" },
  exam: { tr: "Sınav", en: "Exams" },
};

export const SCENARIOS: Scenario[] = [
  {
    id: "cafe-order",
    icon: "☕",
    category: "daily",
    minLevel: "prea1",
    title: { tr: "Kafede sipariş", en: "Ordering at a café" },
    brief: { tr: "Bir içecek ve atıştırmalık sipariş et, fiyatı sor ve öde.", en: "Order a drink and a snack, ask the price and pay." },
    role: "A friendly barista at a busy neighbourhood café. Greet the customer, take the order, ask one clarifying question (size, milk, to go or stay), state a realistic total and handle payment.",
    objectives: [
      { tr: "Selamlaşmak ve sipariş vermek", en: "Greet and place an order" },
      { tr: "Bir tercih sorusuna cevap vermek", en: "Answer a preference question" },
      { tr: "Fiyatı sorup ödemeyi tamamlamak", en: "Ask the price and pay" },
    ],
  },
  {
    id: "meet-neighbour",
    icon: "👋",
    category: "social",
    minLevel: "prea1",
    title: { tr: "Yeni komşuyla tanışma", en: "Meeting a new neighbour" },
    brief: { tr: "Kendini tanıt, nereli olduğunu ve ne iş yaptığını anlat.", en: "Introduce yourself, say where you're from and what you do." },
    role: "A warm new neighbour meeting the learner in the stairwell. Ask simple personal questions (name, origin, job, how long they've lived here) one at a time and share a little about yourself.",
    objectives: [
      { tr: "Kendini tanıtmak", en: "Introduce yourself" },
      { tr: "Basit kişisel sorular sormak", en: "Ask simple personal questions" },
      { tr: "Kibarca vedalaşmak", en: "Say goodbye politely" },
    ],
  },
  {
    id: "directions",
    icon: "🧭",
    category: "travel",
    minLevel: "a1",
    title: { tr: "Yol sorma", en: "Asking for directions" },
    brief: { tr: "Kayboldun: tren istasyonuna nasıl gideceğini sor ve tarifi teyit et.", en: "You're lost: ask how to get to the train station and confirm the route." },
    role: "A helpful local on the street. Give clear step-by-step directions with landmarks (left, right, straight on, next to, opposite). If the learner confirms incorrectly, gently correct them.",
    objectives: [
      { tr: "Kibarca yardım istemek", en: "Politely ask for help" },
      { tr: "Tarifi anlayıp tekrar ederek teyit etmek", en: "Understand and confirm directions" },
      { tr: "Mesafe veya süre sormak", en: "Ask about distance or time" },
    ],
  },
  {
    id: "hotel-checkin",
    icon: "🏨",
    category: "travel",
    minLevel: "a1",
    title: { tr: "Otelde giriş", en: "Hotel check-in" },
    brief: { tr: "Rezervasyonunla giriş yap, kahvaltı ve Wi-Fi hakkında bilgi al.", en: "Check in with your booking and ask about breakfast and Wi-Fi." },
    role: "A polite hotel receptionist. Ask for the name on the booking and ID, confirm the dates, mention breakfast hours and Wi-Fi. Introduce one small problem (e.g. the room isn't ready yet) for the guest to handle.",
    objectives: [
      { tr: "Rezervasyon bilgilerini vermek", en: "Give booking details" },
      { tr: "Otel hizmetleri hakkında soru sormak", en: "Ask about hotel services" },
      { tr: "Küçük bir sorunu çözmek", en: "Handle a small problem" },
    ],
  },
  {
    id: "market-shopping",
    icon: "🛒",
    category: "daily",
    minLevel: "a1",
    title: { tr: "Pazarda alışveriş", en: "Shopping at a market" },
    brief: { tr: "Meyve-sebze al, miktar belirt, fiyat sor ve biraz pazarlık et.", en: "Buy fruit and vegetables, state quantities, ask prices and bargain a little." },
    role: "A cheerful market stall vendor. Recommend seasonal produce, quote prices per kilo or per piece, and accept modest bargaining.",
    objectives: [
      { tr: "Miktar ve ölçü belirtmek", en: "State quantities and measures" },
      { tr: "Fiyat sormak ve karşılaştırmak", en: "Ask and compare prices" },
      { tr: "Kibarca pazarlık etmek", en: "Bargain politely" },
    ],
  },
  {
    id: "restaurant",
    icon: "🍽️",
    category: "daily",
    minLevel: "a2",
    title: { tr: "Restoranda yemek", en: "Dinner at a restaurant" },
    brief: { tr: "Masa iste, menü hakkında soru sor, alerjini belirt ve hesabı iste.", en: "Ask for a table, ask about the menu, mention an allergy and ask for the bill." },
    role: "An attentive waiter at a mid-range restaurant. Seat the guest, recommend a dish, react properly to an allergy, and later bring the bill. Make one mistake with the order for the guest to point out politely.",
    objectives: [
      { tr: "Menü hakkında soru sormak", en: "Ask about the menu" },
      { tr: "Alerji ya da tercih belirtmek", en: "Explain an allergy or preference" },
      { tr: "Bir hatayı kibarca düzeltmek", en: "Politely point out a mistake" },
    ],
  },
  {
    id: "airport",
    icon: "✈️",
    category: "travel",
    minLevel: "a2",
    title: { tr: "Havaalanı check-in", en: "Airport check-in" },
    brief: { tr: "Bagajını teslim et, koltuk tercihini söyle ve rötar hakkında bilgi al.", en: "Drop your bag, choose a seat and find out about a delay." },
    role: "An airline check-in agent. Ask for the passport and destination, ask about luggage and seat preference, and then announce a one-hour delay with a gate change.",
    objectives: [
      { tr: "Seyahat bilgilerini vermek", en: "Give travel details" },
      { tr: "Tercihini belirtmek", en: "State preferences" },
      { tr: "Rötar hakkında bilgi istemek", en: "Ask for information about a delay" },
    ],
  },
  {
    id: "pharmacy",
    icon: "💊",
    category: "daily",
    minLevel: "a2",
    title: { tr: "Eczanede", en: "At the pharmacy" },
    brief: { tr: "Belirtilerini anlat ve ilacın nasıl kullanılacağını sor.", en: "Describe your symptoms and ask how to take the medicine." },
    role: "A careful pharmacist. Ask about symptoms, duration and allergies, suggest a common over-the-counter remedy, and explain the dosage. Recommend seeing a doctor if symptoms are serious. Never give real medical diagnoses beyond general advice.",
    objectives: [
      { tr: "Belirtileri tarif etmek", en: "Describe symptoms" },
      { tr: "Süre ve sıklık ifade etmek", en: "Express duration and frequency" },
      { tr: "Kullanım talimatını anlamak", en: "Understand instructions" },
    ],
  },
  {
    id: "train-ticket",
    icon: "🚆",
    category: "travel",
    minLevel: "a2",
    title: { tr: "Tren bileti alma", en: "Buying a train ticket" },
    brief: { tr: "Gidiş-dönüş bilet al, saatleri ve aktarmaları sor.", en: "Buy a return ticket and ask about times and connections." },
    role: "A ticket office clerk at a central station. Offer options (single/return, times, classes), mention a change of trains, and quote a price.",
    objectives: [
      { tr: "Bilet türünü ve tarihi belirtmek", en: "Specify ticket type and date" },
      { tr: "Saat ve aktarma sormak", en: "Ask about times and changes" },
      { tr: "Seçenekleri karşılaştırıp karar vermek", en: "Compare options and decide" },
    ],
  },
  {
    id: "doctor",
    icon: "🩺",
    category: "daily",
    minLevel: "b1",
    title: { tr: "Doktor randevusu", en: "Doctor's appointment" },
    brief: { tr: "Şikâyetini detaylı anlat, doktorun sorularını yanıtla, tedaviyi anla.", en: "Explain your complaint in detail, answer the doctor's questions and understand the treatment." },
    role: "A general practitioner. Take a short history (symptoms, when they started, lifestyle), explain a plausible everyday diagnosis in plain language and give advice. Keep it general and non-alarming; this is language practice, not medical advice.",
    objectives: [
      { tr: "Sorunu ayrıntılı anlatmak", en: "Describe the problem in detail" },
      { tr: "Geçmişe dair soruları yanıtlamak", en: "Answer questions about the past" },
      { tr: "Anlamadığını sorarak netleştirmek", en: "Ask for clarification" },
    ],
  },
  {
    id: "flat-rental",
    icon: "🏠",
    category: "daily",
    minLevel: "b1",
    title: { tr: "Ev kiralama", en: "Renting a flat" },
    brief: { tr: "Ev sahibine evle ilgili sorular sor ve kira koşullarını konuş.", en: "Ask the landlord about the flat and discuss the rental terms." },
    role: "A landlord showing a flat. Answer questions about rent, deposit, bills, transport and pets. Be slightly reluctant on one condition so the learner has to negotiate.",
    objectives: [
      { tr: "Detaylı sorular sormak", en: "Ask detailed questions" },
      { tr: "Koşulları karşılaştırmak", en: "Compare conditions" },
      { tr: "Bir konuda uzlaşmaya varmak", en: "Reach a compromise" },
    ],
  },
  {
    id: "return-item",
    icon: "🧾",
    category: "daily",
    minLevel: "b1",
    title: { tr: "Ürün iadesi ve şikâyet", en: "Returning a faulty item" },
    brief: { tr: "Bozuk bir ürünü iade et; mağaza önce itiraz ediyor.", en: "Return a faulty product; the shop initially pushes back." },
    role: "A shop assistant who first offers only store credit. Ask what is wrong and when it was bought, follow the store's policy, and give in to a full refund only if the customer argues clearly and politely.",
    objectives: [
      { tr: "Sorunu net anlatmak", en: "Explain the problem clearly" },
      { tr: "Kibar ama kararlı olmak", en: "Be polite but firm" },
      { tr: "Bir çözüm üzerinde anlaşmak", en: "Agree on a solution" },
    ],
  },
  {
    id: "job-interview",
    icon: "💼",
    category: "work",
    minLevel: "b1",
    title: { tr: "İş görüşmesi", en: "Job interview" },
    brief: { tr: "Deneyimini, güçlü yönlerini ve motivasyonunu anlat.", en: "Talk about your experience, strengths and motivation." },
    role: "A professional but friendly interviewer for a role the learner chooses (ask first). Ask classic questions one at a time: tell me about yourself, a challenge you solved, strengths/weaknesses, why this job. Follow up on vague answers.",
    objectives: [
      { tr: "Deneyimini yapılandırılmış anlatmak", en: "Describe experience in a structured way" },
      { tr: "Somut bir örnek vermek", en: "Give a concrete example" },
      { tr: "Mülakatçıya soru sormak", en: "Ask the interviewer a question" },
    ],
  },
  {
    id: "tech-support",
    icon: "🛠️",
    category: "work",
    minLevel: "b1",
    title: { tr: "Teknik destek araması", en: "Tech-support call" },
    brief: { tr: "İnternet bağlantı sorununu anlat ve adımları takip et.", en: "Report an internet problem and follow the troubleshooting steps." },
    role: "A patient support agent. Ask diagnostic questions, give troubleshooting steps one at a time and check whether each worked. Escalate to a technician visit if two steps fail.",
    objectives: [
      { tr: "Teknik bir sorunu tarif etmek", en: "Describe a technical problem" },
      { tr: "Talimatları takip edip sonuç bildirmek", en: "Follow instructions and report results" },
      { tr: "Randevu ayarlamak", en: "Arrange an appointment" },
    ],
  },
  {
    id: "small-talk-party",
    icon: "🎉",
    category: "social",
    minLevel: "b1",
    title: { tr: "Partide sohbet", en: "Small talk at a party" },
    brief: { tr: "Yabancı biriyle sohbeti başlat, sürdür ve doğal şekilde bitir.", en: "Start, keep up and naturally end a conversation with a stranger." },
    role: "A sociable guest at a friend's party. Make small talk (how you know the host, hobbies, travel, food), react with interest and occasionally use a common idiom, then let the learner close the conversation.",
    objectives: [
      { tr: "Sohbet başlatmak", en: "Open a conversation" },
      { tr: "Takip soruları sormak", en: "Ask follow-up questions" },
      { tr: "Sohbeti doğal bitirmek", en: "Close the conversation naturally" },
    ],
  },
  {
    id: "team-meeting",
    icon: "📊",
    category: "work",
    minLevel: "b2",
    title: { tr: "Ekip toplantısı", en: "Team meeting" },
    brief: { tr: "Proje durumunu raporla, bir gecikmeyi açıkla ve çözüm öner.", en: "Report project status, explain a delay and propose a solution." },
    role: "A team lead running a weekly status meeting. Ask for an update, probe the reasons for a delay, challenge the proposed solution once, and agree on next steps and owners.",
    objectives: [
      { tr: "Durum raporu vermek", en: "Give a status update" },
      { tr: "Bir sorunu diplomatik anlatmak", en: "Explain a problem diplomatically" },
      { tr: "Sonraki adımlarda uzlaşmak", en: "Agree on next steps" },
    ],
  },
  {
    id: "salary-negotiation",
    icon: "🤝",
    category: "work",
    minLevel: "b2",
    title: { tr: "Maaş pazarlığı", en: "Salary negotiation" },
    brief: { tr: "İş teklifini değerlendir ve daha iyi koşullar için pazarlık et.", en: "Discuss a job offer and negotiate better terms." },
    role: "A hiring manager making a job offer. Present the package, resist the first counter-offer with a reason, and be open to non-salary concessions (remote days, training budget, start date).",
    objectives: [
      { tr: "Taleplerini gerekçelendirmek", en: "Justify your requests" },
      { tr: "Koşullu ifadeler kullanmak", en: "Use conditional language" },
      { tr: "Karşılıklı kabul edilebilir bir anlaşma yapmak", en: "Reach a mutually acceptable deal" },
    ],
  },
  {
    id: "university-seminar",
    icon: "🎓",
    category: "academic",
    minLevel: "b2",
    title: { tr: "Üniversite semineri", en: "University seminar" },
    brief: { tr: "Bir makale hakkındaki görüşünü savun ve karşı argümana yanıt ver.", en: "Defend your view on an article and respond to a counter-argument." },
    role: "A seminar tutor. Ask the student to summarise a topic they choose, ask for evidence, present a counter-argument and encourage hedging and academic register.",
    objectives: [
      { tr: "Bir görüşü özetleyip savunmak", en: "Summarise and defend a view" },
      { tr: "Kanıt sunmak", en: "Support it with evidence" },
      { tr: "Karşı argümana saygılı yanıt vermek", en: "Respond respectfully to a counter-argument" },
    ],
  },
  {
    id: "lost-passport",
    icon: "🛂",
    category: "travel",
    minLevel: "b1",
    title: { tr: "Pasaport kaybı (konsolosluk)", en: "Lost passport at the consulate" },
    brief: { tr: "Kaybı bildir, ne olduğunu anlat ve gerekli adımları öğren.", en: "Report the loss, explain what happened and learn the next steps." },
    role: "A consulate officer. Ask for personal details (the learner may invent them — never ask for real ID numbers), what happened and where, and explain the procedure for an emergency travel document.",
    objectives: [
      { tr: "Geçmişte olan bir olayı anlatmak", en: "Narrate a past event" },
      { tr: "Resmî dilde bilgi vermek", en: "Give information in a formal register" },
      { tr: "Prosedürü anlayıp teyit etmek", en: "Understand and confirm a procedure" },
    ],
  },
  {
    id: "ielts-part2",
    icon: "🎯",
    category: "exam",
    minLevel: "b1",
    langs: ["en"],
    title: { tr: "IELTS Speaking Part 2–3", en: "IELTS Speaking Part 2–3" },
    brief: { tr: "Konu kartıyla 1–2 dakika konuş, ardından tartışma sorularını yanıtla.", en: "Speak for 1–2 minutes on a cue card, then answer discussion questions." },
    role: "An IELTS-style speaking examiner (not affiliated with any exam board). Give an original cue card topic with three bullet points, ask the candidate to speak at length, then ask two or three abstract Part 3 discussion questions. Stay neutral like a real examiner; save feedback for the evaluation.",
    objectives: [
      { tr: "Bir konuda uzun ve akıcı konuşmak", en: "Speak at length on a topic" },
      { tr: "Fikirleri bağlaçlarla düzenlemek", en: "Organise ideas with linking words" },
      { tr: "Soyut sorulara gerekçeli yanıt vermek", en: "Give reasoned answers to abstract questions" },
    ],
  },
];

export function scenarioById(id: string): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}

export function scenariosFor(lang: LangCode): Scenario[] {
  return SCENARIOS.filter((s) => !s.langs || s.langs.includes(lang));
}
