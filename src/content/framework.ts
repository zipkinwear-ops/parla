/**
 * CEFR learning framework shared by every course. Descriptors are paraphrased
 * in our own words from the publicly documented CEFR global scale; progression
 * criteria are Parla's own, measurable rules used by the learner model.
 */
import type { Bilingual, Level } from "./types";

export type LevelFramework = {
  level: Level;
  label: string;
  descriptor: Bilingual;
  skills: Record<"listening" | "reading" | "speaking" | "writing", Bilingual>;
  /** Typical guided-study hours to complete the level (ranges vary by language). */
  hours: [number, number];
  /** Measurable criteria to mark the level as complete in Parla. */
  progression: Bilingual[];
};

const PROGRESSION_COMMON: Bilingual[] = [
  { tr: "Seviyedeki tüm ünite değerlendirmelerini en az %80 doğrulukla geç", en: "Pass every unit checkpoint at this level with at least 80% accuracy" },
  { tr: "Seviye kelimelerinin en az %70'i hafıza modelinde 'oturmuş' olsun", en: "At least 70% of the level's words reach 'settled' memory stability" },
  { tr: "Dört becerinin her birinde tahmini puan seviye bandına ulaşsın", en: "Estimated rating in each of the four skills reaches the level band" },
];

export const FRAMEWORK: LevelFramework[] = [
  {
    level: "prea1",
    label: "Pre-A1",
    descriptor: { tr: "Çok sık kullanılan kelimeleri ve kalıp ifadeleri tanır; kendini kısaca tanıtır.", en: "Recognises very frequent words and set phrases; gives a basic self-introduction." },
    skills: {
      listening: { tr: "Yavaş ve net söylenen tanıdık kelimeleri anlar.", en: "Understands familiar words spoken slowly and clearly." },
      reading: { tr: "Tabela, isim ve sayıları tanır.", en: "Recognises signs, names and numbers." },
      speaking: { tr: "Selamlaşır, adını ve nereli olduğunu söyler.", en: "Greets, says their name and where they are from." },
      writing: { tr: "Basit form bilgilerini doldurur.", en: "Fills in basic personal details." },
    },
    hours: [20, 40],
    progression: PROGRESSION_COMMON,
  },
  {
    level: "a1",
    label: "A1",
    descriptor: { tr: "Günlük somut ihtiyaçlarla ilgili basit ifadeleri anlar ve kullanır.", en: "Understands and uses everyday expressions for concrete needs." },
    skills: {
      listening: { tr: "Kendisi, ailesi ve çevresiyle ilgili basit cümleleri anlar.", en: "Understands simple sentences about self, family and surroundings." },
      reading: { tr: "Kısa, basit mesaj ve ilanları okur.", en: "Reads short, simple messages and notices." },
      speaking: { tr: "Karşısındaki yardımcı olursa basit soru-cevap yapar.", en: "Asks and answers simple questions with a cooperative partner." },
      writing: { tr: "Kısa not ve kartpostal yazar.", en: "Writes short notes and postcards." },
    },
    hours: [60, 100],
    progression: PROGRESSION_COMMON,
  },
  {
    level: "a2",
    label: "A2",
    descriptor: { tr: "Rutin işler ve yakın çevre hakkında basit iletişim kurar; geçmişi ve planları anlatır.", en: "Communicates in routine tasks; describes the past and plans in simple terms." },
    skills: {
      listening: { tr: "Kısa, net anonsların ve konuşmaların ana fikrini yakalar.", en: "Catches the main point of short, clear announcements and conversations." },
      reading: { tr: "Menü, tarife ve kişisel e-postaları anlar.", en: "Understands menus, timetables and personal emails." },
      speaking: { tr: "Alışveriş, yol sorma, randevu gibi işleri halleder.", en: "Handles shopping, directions and appointments." },
      writing: { tr: "Basit kişisel e-posta ve teşekkür mesajı yazar.", en: "Writes simple personal emails and thank-you notes." },
    },
    hours: [150, 200],
    progression: PROGRESSION_COMMON,
  },
  {
    level: "b1",
    label: "B1",
    descriptor: { tr: "Tanıdık konularda ana fikirleri anlar; seyahatte çoğu durumla başa çıkar; deneyim ve görüşlerini anlatır.", en: "Understands main points on familiar topics, copes with most travel situations and describes experiences and opinions." },
    skills: {
      listening: { tr: "İş, okul ve boş zamanla ilgili net konuşmaları anlar.", en: "Follows clear speech about work, school and leisure." },
      reading: { tr: "Günlük dildeki makale ve hikâyeleri anlar.", en: "Reads everyday articles and stories." },
      speaking: { tr: "Hazırlıksız sohbete katılır, görüşünü gerekçelendirir.", en: "Joins unprepared conversations and justifies opinions." },
      writing: { tr: "Bağlantılı paragraf, resmî olmayan mektup ve kısa rapor yazar.", en: "Writes connected paragraphs, informal letters and short reports." },
    },
    hours: [350, 400],
    progression: PROGRESSION_COMMON,
  },
  {
    level: "b2",
    label: "B2",
    descriptor: { tr: "Soyut konulardaki karmaşık metinleri anlar; anadili konuşanlarla rahat ve akıcı etkileşim kurar.", en: "Understands complex texts on abstract topics and interacts fluently with native speakers." },
    skills: {
      listening: { tr: "Uzun konuşmaları ve haberleri büyük ölçüde anlar.", en: "Follows extended speech and most news." },
      reading: { tr: "Güncel konulardaki makale ve raporları okur.", en: "Reads articles and reports on contemporary issues." },
      speaking: { tr: "Tartışmalarda görüşünü savunur, artı-eksi değerlendirir.", en: "Argues a viewpoint and weighs pros and cons." },
      writing: { tr: "Net, ayrıntılı deneme ve resmî yazışmalar yazar.", en: "Writes clear, detailed essays and formal correspondence." },
    },
    hours: [500, 650],
    progression: PROGRESSION_COMMON,
  },
  {
    level: "c1",
    label: "C1",
    descriptor: { tr: "Uzun ve zor metinleri, örtük anlamları da yakalayarak anlar; dili akademik ve profesyonel amaçlarla esnek kullanır.", en: "Understands long, demanding texts including implicit meaning; uses language flexibly for academic and professional purposes." },
    skills: {
      listening: { tr: "Yapısı açık olmayan uzun konuşmaları anlar.", en: "Understands extended speech even when not clearly structured." },
      reading: { tr: "Uzun, uzmanlık içeren metinleri ve edebiyatı anlar.", en: "Reads long specialised texts and literature." },
      speaking: { tr: "Kelime aramadan akıcı ve doğal konuşur.", en: "Speaks fluently and spontaneously without obvious searching." },
      writing: { tr: "İyi yapılandırılmış, ayrıntılı akademik metinler üretir.", en: "Produces well-structured, detailed academic texts." },
    },
    hours: [700, 800],
    progression: PROGRESSION_COMMON,
  },
  {
    level: "c2",
    label: "C2",
    descriptor: { tr: "Duyduğu ve okuduğu hemen her şeyi zahmetsizce anlar; ince anlam farklarını kesin biçimde ifade eder.", en: "Understands virtually everything with ease and expresses fine shades of meaning precisely." },
    skills: {
      listening: { tr: "Hızlı ana dil konuşmasını, aksan farklarıyla birlikte anlar.", en: "Understands fast native speech across accents." },
      reading: { tr: "Soyut, yapısal olarak karmaşık her tür metni okur.", en: "Reads abstract, structurally complex texts of any kind." },
      speaking: { tr: "Deyim ve üslup inceliklerini doğal biçimde kullanır.", en: "Uses idiom and nuance naturally." },
      writing: { tr: "Akıcı, üsluba uygun, etkili metinler yazar.", en: "Writes smooth, stylistically appropriate, effective texts." },
    },
    hours: [1000, 1200],
    progression: PROGRESSION_COMMON,
  },
];

export function frameworkFor(level: Level): LevelFramework {
  return FRAMEWORK.find((f) => f.level === level)!;
}
