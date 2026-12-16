/**
 * Mandarin Chinese starter course (Simplified characters, Hanyu Pinyin, HSK 1
 * vocabulary). The first unit trains the four tones with real syllables and
 * numbers. Sentences carry explicit word tokens so sentence-building tiles are
 * words (我 / 是 / 学生), not single characters. Pinyin is accepted as an answer
 * in recall exercises (see exercises.ts) for learners without a Chinese IME.
 */
import { drills, sentenceMaker, vocabMaker } from "../helpers";
import type { CourseInput } from "../registry";

const v = vocabMaker("zh");
const u02 = sentenceMaker("zh", "u02");
const u03 = sentenceMaker("zh", "u03");

/** zh vocab: Z(slug, hanzi, pinyin, pos, tr, example, exampleTr, extra?) — pinyin doubles as romanization. */
const Z = (
  slug: string,
  hanzi: string,
  pinyin: string,
  pos: Parameters<typeof v>[3],
  tr: string,
  ex: string,
  exTr: string,
  def = "",
) => v(slug, hanzi, "", pos, tr, def, ex, exTr, { rom: pinyin, alt: [pinyin] });

export const zhCourse: CourseInput = {
  lang: "zh",
  units: [
    {
      id: "zh.prea1.u01",
      level: "prea1",
      icon: "🎵",
      script: true,
      title: { tr: "Tonlar ve sayılar", en: "Tones and numbers" },
      goal: { tr: "Dört tonu duymak ve 1–10 sayılarını öğrenmek", en: "Hear the four tones and learn numbers 1–10" },
      canDo: [
        { tr: "mā, má, mǎ, mà tonlarını duyarak ayırabilirim.", en: "I can tell mā, má, mǎ and mà apart by ear." },
        { tr: "Birden ona kadar sayabilirim.", en: "I can count from one to ten." },
      ],
      vocab: [
        Z("ma1", "妈", "mā", "noun", "anne (1. ton: düz, yüksek)", "妈妈好。", "Anneciğim, merhaba.", "1. ton: yüksek ve düz, şarkı söyler gibi."),
        Z("ma2", "麻", "má", "adj", "uyuşuk, kenevir (2. ton: yükselen)", "我的腿麻了。", "Bacağım uyuştu.", "2. ton: soru sorar gibi yükselir."),
        Z("ma3", "马", "mǎ", "noun", "at (3. ton: inip çıkan)", "这是一匹马。", "Bu bir at.", "3. ton: önce iner, sonra hafifçe çıkar."),
        Z("ma4", "骂", "mà", "verb", "azarlamak (4. ton: düşen)", "别骂他。", "Onu azarlama.", "4. ton: kesin bir emir gibi sertçe düşer."),
        Z("yi1", "一", "yī", "num", "bir", "一个人。", "Bir kişi."),
        Z("er4", "二", "èr", "num", "iki", "二月。", "Şubat (ikinci ay)."),
        Z("san1", "三", "sān", "num", "üç", "三本书。", "Üç kitap."),
        Z("si4", "四", "sì", "num", "dört", "四杯茶。", "Dört bardak çay."),
        Z("wu3", "五", "wǔ", "num", "beş", "五块钱。", "Beş yuan."),
        Z("liu4", "六", "liù", "num", "altı", "六点。", "Saat altı."),
        Z("qi1", "七", "qī", "num", "yedi", "七天。", "Yedi gün."),
        Z("ba1", "八", "bā", "num", "sekiz", "八个人。", "Sekiz kişi."),
        Z("jiu3", "九", "jiǔ", "num", "dokuz", "九月。", "Eylül (dokuzuncu ay)."),
        Z("shi2", "十", "shí", "num", "on", "十岁。", "On yaşında."),
      ],
      sentences: [],
    },
    {
      id: "zh.a1.u02",
      level: "a1",
      icon: "👋",
      title: { tr: "你好！", en: "你好！" },
      goal: { tr: "Selamlaşmak, tanışmak, 吗 ile soru sormak", en: "Greet people, introduce yourself, ask questions with 吗" },
      canDo: [
        { tr: "Selamlaşıp teşekkür edebilirim.", en: "I can greet people and say thank you." },
        { tr: "Cümlenin sonuna 吗 ekleyerek soru sorabilirim.", en: "I can ask yes/no questions with 吗." },
      ],
      grammar: ["zh.g.shi-hen", "zh.g.ma"],
      vocab: [
        Z("nihao", "你好", "nǐ hǎo", "interj", "merhaba", "你好，我叫李明。", "Merhaba, benim adım Li Ming."),
        Z("xiexie", "谢谢", "xièxie", "interj", "teşekkürler", "谢谢你！", "Teşekkür ederim!"),
        Z("bukeqi", "不客气", "bú kèqi", "phrase", "rica ederim", "不客气。", "Rica ederim."),
        Z("duibuqi", "对不起", "duìbuqǐ", "phrase", "özür dilerim", "对不起，我来晚了。", "Özür dilerim, geç kaldım."),
        Z("zaijian", "再见", "zàijiàn", "interj", "hoşça kal", "明天见！再见！", "Yarın görüşürüz! Hoşça kal!"),
        Z("wo", "我", "wǒ", "pron", "ben", "我是学生。", "Ben öğrenciyim."),
        Z("ni", "你", "nǐ", "pron", "sen", "你好吗？", "Nasılsın?"),
        Z("ta-he", "他", "tā", "pron", "o (erkek)", "他是老师。", "O öğretmen."),
        Z("ta-she", "她", "tā", "pron", "o (kadın)", "她是我朋友。", "O benim arkadaşım.", "Sesi 他 ile aynı; sadece yazıda farklı."),
        Z("shi", "是", "shì", "verb", "-dır (isimleri bağlar)", "我是土耳其人。", "Ben Türk'üm."),
        Z("laoshi", "老师", "lǎoshī", "noun", "öğretmen", "王老师很好。", "Wang öğretmen çok iyi."),
        Z("xuesheng", "学生", "xuésheng", "noun", "öğrenci", "他是学生吗？", "O öğrenci mi?"),
      ],
      sentences: [
        u02(1, "我是学生。", "Ben öğrenciyim.", "copula", undefined, { tokens: ["我", "是", "学生"] }),
        u02(2, "她是老师。", "O öğretmen.", "copula", ["他是老师。"], { tokens: ["她", "是", "老师"] }),
        u02(3, "我叫李明。", "Benim adım Li Ming.", undefined, undefined, { tokens: ["我", "叫", "李明"] }),
        u02(4, "你叫什么名字？", "Adın ne?", undefined, undefined, { tokens: ["你", "叫", "什么", "名字"] }),
        u02(5, "你是学生吗？", "Öğrenci misin?", "question-formation", undefined, { tokens: ["你", "是", "学生", "吗"] }),
        u02(6, "我很好。", "İyiyim.", "copula", undefined, { tokens: ["我", "很", "好"] }),
        u02(7, "他是中国人吗？", "O Çinli mi?", "question-formation", ["她是中国人吗？"], { tokens: ["他", "是", "中国人", "吗"] }),
        u02(8, "你好吗？", "Nasılsın?", "question-formation", undefined, { tokens: ["你", "好", "吗"] }),
      ],
    },
    {
      id: "zh.a1.u03",
      level: "a1",
      icon: "🍵",
      title: { tr: "Sayı sözcükleri ve alışveriş", en: "Measure words and shopping" },
      goal: { tr: "个, 本, 杯 ile saymak; fiyat sormak", en: "Count with 个, 本, 杯; ask prices" },
      canDo: [
        { tr: "Sayı ile isim arasına doğru sayı sözcüğünü koyabilirim.", en: "I can put the right measure word between a number and a noun." },
        { tr: "Bir şeyin fiyatını sorup anlayabilirim.", en: "I can ask and understand a price." },
      ],
      grammar: ["zh.g.measure-words"],
      vocab: [
        Z("ge", "个", "gè", "noun", "(genel sayı sözcüğü)", "三个人。", "Üç kişi.", "En yaygın sayı sözcüğü."),
        Z("ben", "本", "běn", "noun", "(kitaplar için sayı sözcüğü)", "两本书。", "İki kitap."),
        Z("bei", "杯", "bēi", "noun", "bardak, fincan", "一杯咖啡。", "Bir fincan kahve."),
        Z("shu", "书", "shū", "noun", "kitap", "这本书很好。", "Bu kitap çok iyi."),
        Z("cha", "茶", "chá", "noun", "çay", "我要一杯茶。", "Bir bardak çay istiyorum.", "Türkçedeki 'çay' kelimesi buradan gelir!"),
        Z("kafei", "咖啡", "kāfēi", "noun", "kahve", "你要咖啡吗？", "Kahve ister misin?"),
        Z("shui", "水", "shuǐ", "noun", "su", "一杯水，谢谢。", "Bir bardak su, teşekkürler."),
        Z("ren", "人", "rén", "noun", "insan, kişi", "我们有四个人。", "Dört kişiyiz."),
        Z("duoshaoqian", "多少钱", "duōshao qián", "phrase", "ne kadar? (fiyat)", "这个多少钱？", "Bu ne kadar?"),
        Z("kuai", "块", "kuài", "noun", "yuan (konuşma dilinde)", "五块。", "Beş yuan."),
        Z("you", "有", "yǒu", "verb", "var, sahip olmak", "我有一个哥哥。", "Bir ağabeyim var."),
        Z("yao", "要", "yào", "verb", "istemek", "我要这个。", "Bunu istiyorum."),
      ],
      sentences: [
        u03(1, "我要一杯茶。", "Bir bardak çay istiyorum.", "measure-words", undefined, { tokens: ["我", "要", "一", "杯", "茶"] }),
        u03(2, "我有三本书。", "Üç kitabım var.", "measure-words", undefined, { tokens: ["我", "有", "三", "本", "书"] }),
        u03(3, "这个多少钱？", "Bu ne kadar?", undefined, undefined, { tokens: ["这个", "多少钱"] }),
        u03(4, "五块。", "Beş yuan.", undefined, undefined, { tokens: ["五", "块"] }),
        u03(5, "他有两个孩子。", "İki çocuğu var.", "measure-words", ["她有两个孩子。"], { tokens: ["他", "有", "两", "个", "孩子"] }),
        u03(6, "我们有四个人。", "Dört kişiyiz.", "measure-words", undefined, { tokens: ["我们", "有", "四", "个", "人"] }),
        u03(7, "你要咖啡吗？", "Kahve ister misin?", "question-formation", undefined, { tokens: ["你", "要", "咖啡", "吗"] }),
        u03(8, "一杯水，谢谢。", "Bir bardak su, teşekkürler.", "measure-words", undefined, { tokens: ["一", "杯", "水", "谢谢"] }),
      ],
    },
  ],
  grammar: [
    {
      id: "zh.g.shi-hen",
      level: "a1",
      tag: "copula",
      title: { tr: "是 ve 很: isim mi, sıfat mı?", en: "是 vs 很: nouns vs adjectives" },
      summary: { tr: "我是学生 ama 我很好 (我是好 değil)", en: "我是学生 but 我很好 (not 我是好)" },
      explanation: {
        tr: "是 (shì) iki ismi bağlar: 我是学生 = Ben öğrenciyim.\n\nAma sıfatlarla 是 KULLANILMAZ. Sıfat doğrudan fiil gibi davranır ve genellikle önüne 很 (hěn, 'çok') eklenir — burada 很'nin 'çok' anlamı zayıftır: 我很好 = İyiyim.\n\nOlumsuz: 不是 (bú shì) — 我不是老师. Sıfatlarda: 不好 (iyi değil).\n\nÇince fiiller şahsa göre değişmez: 我是, 你是, 他是 — hepsi aynı!",
        en: "是 links nouns. Adjectives don't take 是; they usually take 很: 我很好. Negate with 不. Verbs never change for person.",
      },
      table: [
        ["isim + 是 + isim", "我是学生。"],
        ["isim + 很 + sıfat", "我很好。 今天很冷。"],
        ["不是 / 不 + sıfat", "我不是老师。 不好。"],
      ],
      examples: [
        { text: "他是医生。", tr: "O doktor." },
        { text: "中文很难吗？", tr: "Çince zor mu?" },
      ],
      turkishMistakes: [
        { wrong: "我是很累。", right: "我很累。", why: "Sıfatla 是 kullanılmaz." },
        { wrong: "他是们老师。", right: "他们是老师。", why: "Çoğul eki 们 zamire eklenir: 他们." },
      ],
      drills: drills("shi", "copula", [
        ["我___学生。", ["是", "很", "有"], "是", "İsim + 是 + isim.", "Ben öğrenciyim."],
        ["我___好。", ["很", "是", "吗"], "很", "Sıfatla 是 değil 很.", "İyiyim."],
        ["她___老师。", ["是", "很", "叫"], "是", "İki ismi bağlar → 是.", "O öğretmen."],
        ["今天___冷。", ["很", "是", "有"], "很", "冷 (soğuk) sıfat → 很.", "Bugün hava çok soğuk."],
        ["他___中国人。", ["是", "很", "吗"], "是", "İsim yüklem → 是.", "O Çinli."],
      ]),
    },
    {
      id: "zh.g.ma",
      level: "a1",
      tag: "question-formation",
      title: { tr: "吗 ile soru", en: "Questions with 吗" },
      summary: { tr: "Cümlenin sonuna 吗 = Türkçedeki mı/mi", en: "Add 吗 at the end = Turkish mı/mi" },
      explanation: {
        tr: "Çincede evet/hayır sorusu kurmak Türkçeye çok benzer: düz cümlenin sonuna 吗 (ma) eklenir — tıpkı '-mı' eki gibi!\n\n你是学生。 (Öğrencisin.) → 你是学生吗？ (Öğrenci misin?)\n\nKelime sırası değişmez. Soru kelimesi (什么 ne, 谁 kim, 哪儿 nerede) varsa 吗 kullanılmaz: 你叫什么名字？\n\nCevap için fiil tekrarlanır: 是。 / 不是。",
        en: "Add 吗 to a statement to make a yes/no question; word order doesn't change. Don't use 吗 with question words like 什么. Answer by repeating the verb.",
      },
      table: [
        ["cümle + 吗？", "你好吗？"],
        ["soru kelimesi (吗 yok)", "你叫什么名字？"],
        ["cevap: fiili tekrarla", "是。/ 不是。 要。/ 不要。"],
      ],
      examples: [
        { text: "你要茶吗？ — 要，谢谢。", tr: "Çay ister misin? — İsterim, teşekkürler." },
        { text: "他是老师吗？ — 不是。", tr: "O öğretmen mi? — Değil." },
      ],
      turkishMistakes: [
        { wrong: "你叫什么名字吗？", right: "你叫什么名字？", why: "Soru kelimesi varsa 吗 kullanılmaz." },
        { wrong: "吗你是学生？", right: "你是学生吗？", why: "吗 her zaman cümle sonunda." },
      ],
      drills: drills("ma", "question-formation", [
        ["你是学生___？", ["吗", "很", "是"], "吗", "Evet/hayır sorusu → sonda 吗.", "Öğrenci misin?"],
        ["你好___？", ["吗", "是", "很"], "吗", "你好吗 = Nasılsın?", "Nasılsın?"],
        ["你叫什么___？", ["名字", "吗", "是"], "名字", "什么 varken 吗 gelmez.", "Adın ne?"],
        ["他是老师___？", ["吗", "很", "不"], "吗", "Sonda 吗.", "O öğretmen mi?"],
        ["你要茶___？", ["吗", "个", "杯"], "吗", "Sonda 吗.", "Çay ister misin?"],
      ]),
    },
    {
      id: "zh.g.measure-words",
      level: "a1",
      tag: "measure-words",
      title: { tr: "Sayı sözcükleri (量词)", en: "Measure words (量词)" },
      summary: { tr: "Sayı + sayı sözcüğü + isim: 三本书", en: "Number + measure word + noun: 三本书" },
      explanation: {
        tr: "Çincede sayı ile isim arasına mutlaka bir sayı sözcüğü girer: 三本书 (üç 'cilt' kitap), 一杯茶 (bir 'bardak' çay). Türkçedeki 'iki tane elma', 'bir dilim ekmek' yapısına benzer — ama Çincede zorunludur.\n\n个 (gè) en genel olanıdır ve şüphede kalınca kullanılabilir.\n\nDikkat: 'iki' sayarken 二 (èr) değil 两 (liǎng) kullanılır: 两个人.\n\n这 (bu) ve 那 (şu) ile de sayı sözcüğü gelir: 这个, 那本书.",
        en: "A measure word is required between a number (or 这/那) and a noun. 个 is the general one. Use 两, not 二, before a measure word.",
      },
      table: [
        ["个 gè (genel, insanlar)", "三个人"],
        ["本 běn (kitaplar)", "两本书"],
        ["杯 bēi (bardak, fincan)", "一杯咖啡"],
        ["两 liǎng + sayı sözcüğü", "两个孩子 (二个 değil)"],
      ],
      examples: [
        { text: "我要两杯咖啡。", tr: "İki fincan kahve istiyorum." },
        { text: "这本书多少钱？", tr: "Bu kitap ne kadar?" },
      ],
      turkishMistakes: [
        { wrong: "三书", right: "三本书", why: "Sayı ile isim arasına sayı sözcüğü gerekir." },
        { wrong: "二个人", right: "两个人", why: "Sayı sözcüğünden önce 'iki' = 两." },
      ],
      drills: drills("mw", "measure-words", [
        ["三___书", ["本", "个", "杯"], "本", "Kitaplar için 本.", "üç kitap"],
        ["一___茶", ["杯", "本", "个"], "杯", "Bardakla ölçülen → 杯.", "bir bardak çay"],
        ["两___人", ["个", "本", "杯"], "个", "İnsanlar için 个.", "iki kişi"],
        ["我有___个孩子。", ["两", "二", "双"], "两", "Sayı sözcüğünden önce 两.", "İki çocuğum var."],
        ["一___水", ["杯", "本", "张"], "杯", "Bardak su → 杯.", "bir bardak su"],
      ]),
    },
  ],
  readings: [
    {
      id: "zh.r.liming",
      level: "a1",
      genre: "story",
      title: "我的朋友",
      titleTr: "Arkadaşım",
      paragraphs: ["我叫艾丽芙，我是土耳其人。我是学生。", "我的朋友叫李明。他是中国人。他是老师。", "我们喜欢喝茶。土耳其茶很好喝！"],
      glossary: [
        { term: "土耳其人 tǔ'ěrqí rén", tr: "Türk" },
        { term: "朋友 péngyou", tr: "arkadaş" },
        { term: "喜欢 xǐhuan", tr: "sevmek" },
        { term: "好喝 hǎohē", tr: "(içecek) lezzetli" },
      ],
      questions: [
        { q: "Li Ming'in mesleği ne?", options: ["Öğrenci", "Öğretmen", "Doktor"], answer: 1 },
        { q: "Li Ming nereli?", options: ["Türkiye", "Çin", "Japonya"], answer: 1 },
        { q: "Ne içmeyi seviyorlar?", options: ["Kahve", "Su", "Çay"], answer: 2 },
      ],
    },
  ],
  listening: [
    {
      id: "zh.l.cafe",
      level: "a1",
      kind: "dialogue",
      title: "在咖啡店",
      titleTr: "Kafede",
      accent: "zh-CN",
      lines: [
        { speaker: "服务员", text: "你好！你要什么？", voice: "a" },
        { speaker: "顾客", text: "你好。我要一杯茶。", voice: "b" },
        { speaker: "服务员", text: "好的。还要别的吗？", voice: "a" },
        { speaker: "顾客", text: "不要了，谢谢。多少钱？", voice: "b" },
        { speaker: "服务员", text: "十五块。", voice: "a" },
      ],
      questions: [
        { q: "Müşteri ne istiyor?", options: ["Bir fincan kahve", "Bir bardak çay", "Bir bardak su"], answer: 1 },
        { q: "Kaç yuan tutuyor?", options: ["5", "15", "50"], answer: 1 },
      ],
    },
  ],
  placement: [
    { id: "zh.p.01", level: "prea1", skill: "vocabulary", stem: "'谢谢 (xièxie)' ne demek?", options: ["merhaba", "teşekkürler", "hoşça kal", "özür dilerim"], answer: 1 },
    { id: "zh.p.02", level: "prea1", skill: "vocabulary", stem: "'三 (sān)' hangi sayı?", options: ["2", "3", "4", "10"], answer: 1 },
    { id: "zh.p.03", level: "a1", skill: "grammar", stem: "我___学生。", options: ["是", "很", "吗", "个"], answer: 0 },
    { id: "zh.p.04", level: "a1", skill: "grammar", stem: "我___好。", options: ["是", "很", "吗", "的"], answer: 1 },
    { id: "zh.p.05", level: "a1", skill: "grammar", stem: "你是老师___？", options: ["吗", "很", "是", "个"], answer: 0 },
    { id: "zh.p.06", level: "a1", skill: "grammar", stem: "我有三___书。", options: ["个", "本", "杯", "张"], answer: 1 },
    { id: "zh.p.07", level: "a2", skill: "grammar", stem: "我昨天去___北京。", options: ["了", "过", "的", "吗"], answer: 0 },
    { id: "zh.p.08", level: "a2", skill: "grammar", stem: "他比我___。", options: ["高", "很高", "最高", "高的"], answer: 0 },
  ],
  pronunciation: [
    {
      id: "zh.pr.tones",
      title: { tr: "Dört ton", en: "The four tones" },
      focus: "ā á ǎ à",
      tag: "tones",
      tipTr: "Ton anlamı değiştirir: 买 mǎi (satın almak) ≠ 卖 mài (satmak). 1. ton yüksek ve düz, 2. ton soru sorar gibi yükselir, 3. ton iner ve hafifçe çıkar, 4. ton sert bir emir gibi düşer. Elinle havada tonu çizmek çok işe yarar.",
      pairs: [
        ["妈", "马"],
        ["买", "卖"],
        ["汤", "糖"],
        ["睡觉", "水饺"],
      ],
      sentences: ["妈妈骂马。", "我想买，不想卖。"],
    },
    {
      id: "zh.pr.retroflex",
      title: { tr: "zh/ch/sh ve j/q/x", en: "zh/ch/sh vs j/q/x" },
      focus: "zh ch sh / j q x",
      tag: "retroflex-sibilants",
      tipTr: "zh/ch/sh'de dil ucu damağa doğru geriye kıvrılır (Türkçe c/ç/ş'nin 'kalın' hâli). j/q/x'te ise dil düz durur, dil ucu alt dişlere değer ve dudaklar gülümser (Türkçe c/ç/ş'nin 'ince' hâli).",
      pairs: [
        ["知", "鸡"],
        ["吃", "七"],
        ["是", "系"],
        ["少", "小"],
      ],
      sentences: ["四是四，十是十。", "我吃七个饺子。"],
    },
  ],
};
