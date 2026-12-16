/**
 * Adaptive placement bank. The placement engine walks up and down the CEFR
 * ladder (see src/lib/learning/placement.ts); each level has enough items for
 * a short, reliable estimate without making the test long.
 */
export const placement = [
  // Pre-A1
  { id: "en.p.01", level: "prea1", skill: "vocabulary", stem: "Choose the word for 'elma'.", options: ["apple", "orange", "bread", "egg"], answer: 0 },
  { id: "en.p.02", level: "prea1", skill: "grammar", stem: "I ___ a student.", options: ["is", "am", "are", "be"], answer: 1 },
  { id: "en.p.03", level: "prea1", skill: "vocabulary", stem: "What colour is the sky on a sunny day?", options: ["green", "red", "blue", "black"], answer: 2 },
  { id: "en.p.04", level: "prea1", skill: "grammar", stem: "This is ___ umbrella.", options: ["a", "an", "the", "—"], answer: 1 },
  // A1
  { id: "en.p.05", level: "a1", skill: "grammar", stem: "She ___ in a bank.", options: ["work", "works", "working", "is work"], answer: 1 },
  { id: "en.p.06", level: "a1", skill: "grammar", stem: "___ you like coffee?", options: ["Are", "Does", "Do", "Is"], answer: 2 },
  { id: "en.p.07", level: "a1", skill: "vocabulary", stem: "My mother's brother is my ___.", options: ["uncle", "cousin", "nephew", "grandfather"], answer: 0 },
  { id: "en.p.08", level: "a1", skill: "grammar", stem: "The meeting is ___ Monday.", options: ["in", "at", "on", "to"], answer: 2 },
  {
    id: "en.p.09",
    level: "a1",
    skill: "reading",
    passage: "Hi Tom, I'm at the station. My train is late. I'll be at your house at eight, not seven. — Ece",
    stem: "Why is Ece writing?",
    options: ["She is ill.", "She will arrive later.", "She lost her ticket.", "She can't come."],
    answer: 1,
  },
  // A2
  { id: "en.p.10", level: "a2", skill: "grammar", stem: "We ___ to Antalya last summer.", options: ["go", "have gone", "went", "were go"], answer: 2 },
  { id: "en.p.11", level: "a2", skill: "grammar", stem: "This phone is ___ than my old one.", options: ["more cheap", "cheaper", "cheapest", "more cheaper"], answer: 1 },
  { id: "en.p.12", level: "a2", skill: "grammar", stem: "How ___ money do you need?", options: ["many", "much", "few", "lot"], answer: 1 },
  { id: "en.p.13", level: "a2", skill: "vocabulary", stem: "I need to ___ a table at the restaurant.", options: ["book", "make up", "take", "do"], answer: 0 },
  { id: "en.p.14", level: "a2", skill: "grammar", stem: "Have you ever ___ sushi?", options: ["ate", "eat", "eaten", "eating"], answer: 2 },
  // B1
  { id: "en.p.15", level: "b1", skill: "grammar", stem: "I ___ here since 2019.", options: ["work", "am working", "worked", "have worked"], answer: 3 },
  { id: "en.p.16", level: "b1", skill: "grammar", stem: "If it ___ tomorrow, we'll stay at home.", options: ["will rain", "rains", "rained", "would rain"], answer: 1 },
  { id: "en.p.17", level: "b1", skill: "grammar", stem: "I'm looking forward to ___ you.", options: ["meet", "meeting", "met", "be meeting"], answer: 1 },
  { id: "en.p.18", level: "b1", skill: "vocabulary", stem: "Can you ___ my cat while I'm away?", options: ["look for", "look after", "look up", "look into"], answer: 1 },
  {
    id: "en.p.19",
    level: "b1",
    skill: "reading",
    passage:
      "Although the hotel was further from the beach than we expected, the staff were so helpful that we didn't mind the walk. We'd definitely stay there again.",
    stem: "How does the writer feel about the hotel?",
    options: ["Disappointed", "Positive overall", "Angry about the staff", "Unsure"],
    answer: 1,
  },
  // B2
  { id: "en.p.20", level: "b2", skill: "grammar", stem: "If I ___ about the problem, I would have helped.", options: ["knew", "had known", "would know", "have known"], answer: 1 },
  { id: "en.p.21", level: "b2", skill: "grammar", stem: "She told me she ___ the report the next day.", options: ["will finish", "would finish", "finishes", "has finished"], answer: 1 },
  { id: "en.p.22", level: "b2", skill: "grammar", stem: "___ the heavy traffic, we arrived on time.", options: ["Although", "Despite", "However", "Even"], answer: 1 },
  { id: "en.p.23", level: "b2", skill: "vocabulary", stem: "The company decided to ___ the launch until next year.", options: ["put off", "put up", "put on", "put down"], answer: 0 },
  { id: "en.p.24", level: "b2", skill: "vocabulary", stem: "Her argument was very ___; everyone agreed with her.", options: ["convincing", "convinced", "conviction", "convict"], answer: 0 },
  // C1
  { id: "en.p.25", level: "c1", skill: "grammar", stem: "Never ___ such a well-organised event.", options: ["I have attended", "have I attended", "I attended", "did I attended"], answer: 1 },
  { id: "en.p.26", level: "c1", skill: "vocabulary", stem: "The findings ___ that the treatment may be effective.", options: ["prove", "suggest", "insist", "claim to"], answer: 1 },
  { id: "en.p.27", level: "c1", skill: "grammar", stem: "___ I need is a few days off.", options: ["That", "Which", "What", "It"], answer: 2 },
  {
    id: "en.p.28",
    level: "c1",
    skill: "reading",
    passage:
      "While the policy has undoubtedly reduced emissions, critics contend that its costs have fallen disproportionately on low-income households, who are least able to absorb them.",
    stem: "What do the critics argue?",
    options: ["The policy failed to reduce emissions.", "Poorer households bear an unfair share of the cost.", "The policy should be extended.", "Emissions data is unreliable."],
    answer: 1,
  },
  // C2
  { id: "en.p.29", level: "c2", skill: "grammar", stem: "The committee recommended that he ___ immediately.", options: ["resigns", "resign", "resigned", "is resigning"], answer: 1 },
  { id: "en.p.30", level: "c2", skill: "vocabulary", stem: "Her ___ remarks offended nobody yet made everyone think.", options: ["blunt", "judicious", "callous", "garrulous"], answer: 1 },
  { id: "en.p.31", level: "c2", skill: "grammar", stem: "___ it not for her intervention, the deal would have collapsed.", options: ["Had", "Were", "Should", "Was"], answer: 1 },
  {
    id: "en.p.32",
    level: "c2",
    skill: "reading",
    passage:
      "To dismiss the novel as mere nostalgia would be to overlook its quiet subversion: the idyll it paints is repeatedly undercut by details that the narrator seems not to notice, but the reader cannot ignore.",
    stem: "What does the writer imply about the novel?",
    options: [
      "It is purely nostalgic.",
      "Its idyllic surface is deliberately undermined.",
      "The narrator is unreliable about dates.",
      "Readers find it difficult to follow.",
    ],
    answer: 1,
  },
];
