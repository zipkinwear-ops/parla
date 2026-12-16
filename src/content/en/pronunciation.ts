/**
 * Pronunciation lab sets targeting the sounds that Turkish speakers most often
 * find difficult in English. Minimal pairs are classic, public-domain examples.
 */
import type { PronunciationSet } from "../registry";

export const pronunciation: PronunciationSet[] = [
  {
    id: "en.pr.th",
    title: { tr: "'th' sesleri: /θ/ ve /ð/", en: "'th' sounds: /θ/ and /ð/" },
    focus: "/θ/ /ð/",
    tag: "th-sound",
    tipTr:
      "Türkçede bu ses yoktur; çoğu öğrenci /t/, /d/ ya da /s/ der. Dilinin ucunu üst ön dişlerinin hafifçe altına koy ve havayı dişlerinle dilin arasından üfle. 'think' için ses titreşimsiz, 'this' için titreşimli olmalı.",
    pairs: [
      ["think", "tink"],
      ["three", "tree"],
      ["thank", "tank"],
      ["they", "day"],
      ["those", "doze"],
      ["thin", "sin"],
    ],
    sentences: ["I think three of them are thirsty.", "This is the third Thursday this month.", "They thanked their father."],
  },
  {
    id: "en.pr.vw",
    title: { tr: "/v/ ve /w/ ayrımı", en: "/v/ vs /w/" },
    focus: "/v/ /w/",
    tag: "v-w",
    tipTr:
      "Türkçedeki 'v' ikisinin ortasında bir sestir. /w/ için dudaklarını yuvarla ve öne uzat, dişlerin dudağa değmesin ('wine'). /v/ için üst dişlerini alt dudağına hafifçe bastır ('vine').",
    pairs: [
      ["wine", "vine"],
      ["west", "vest"],
      ["wet", "vet"],
      ["while", "vile"],
      ["worse", "verse"],
    ],
    sentences: ["We went west in a van.", "Very well, I will wait.", "The vet was wet from the rain."],
  },
  {
    id: "en.pr.ship-sheep",
    title: { tr: "Kısa /ɪ/ ve uzun /iː/", en: "Short /ɪ/ vs long /iː/" },
    focus: "/ɪ/ /iː/",
    tag: "vowel-length",
    tipTr:
      "Türkçede ünlü uzunluğu anlam değiştirmez, İngilizcede değiştirir. /iː/ ('sheep') gergin ve uzun, dudaklar gülümser gibi; /ɪ/ ('ship') daha kısa ve gevşek, Türkçe 'i' ile 'ı' arasında bir ses.",
    pairs: [
      ["ship", "sheep"],
      ["live", "leave"],
      ["sit", "seat"],
      ["fill", "feel"],
      ["bit", "beat"],
      ["chip", "cheap"],
    ],
    sentences: ["Please sit in this seat.", "I live here, but I'll leave soon.", "The cheap chips were a bit sweet."],
  },
  {
    id: "en.pr.ae-e",
    title: { tr: "/æ/ ve /e/ ayrımı", en: "/æ/ vs /e/" },
    focus: "/æ/ /e/",
    tag: "ae-e",
    tipTr:
      "/æ/ sesi Türkçede yoktur. Ağzını 'e' der gibi açıp çeneni biraz daha aşağı indir: 'bad' kelimesi 'bed'den daha açık söylenir.",
    pairs: [
      ["bad", "bed"],
      ["man", "men"],
      ["pan", "pen"],
      ["sat", "set"],
      ["had", "head"],
    ],
    sentences: ["The man had a bad bed.", "Pass me the pen and the pan.", "Ten cats sat on the mat."],
  },
  {
    id: "en.pr.clusters",
    title: { tr: "Ünsüz kümeleri (ek ünlü eklememek)", en: "Consonant clusters (no extra vowels)" },
    focus: "sp- st- sk- str-",
    tag: "epenthesis",
    tipTr:
      "Türkçe kelimeler genelde iki ünsüzle başlamaz, bu yüzden 'istasyon', 'sipor' gibi ek ünlü eklenir. 'school', 'street', 'sport' kelimelerini başına ya da arasına ünlü koymadan, tek nefeste söyle.",
    pairs: [
      ["sport", "esport"],
      ["school", "eschool"],
      ["street", "estreet"],
      ["Spain", "espain"],
      ["sleep", "suleep"],
    ],
    sentences: ["Students start school in spring.", "Stop at the station on Strand Street.", "She speaks Spanish slowly."],
  },
  {
    id: "en.pr.final-voicing",
    title: { tr: "Sondaki tonlu ünsüzler", en: "Final voiced consonants" },
    focus: "-d -g -b -z",
    tag: "final-devoicing",
    tipTr:
      "Türkçede kelime sonundaki 'd', 'b' gibi sesler sertleşir (kitab → kitap). İngilizcede sondaki ses anlamı değiştirir: 'bag' ile 'back', 'eyes' ile 'ice' farklı kelimelerdir. Sondaki sesi yumuşak ve titreşimli bırak, önceki ünlüyü de biraz uzat.",
    pairs: [
      ["bag", "back"],
      ["eyes", "ice"],
      ["cab", "cap"],
      ["bed", "bet"],
      ["prize", "price"],
    ],
    sentences: ["I left my bag in the back of the cab.", "Close your eyes and think of ice.", "The prize was worth the price."],
  },
];
