/**
 * Listening scripts. Audio is produced at runtime by the configured TTS provider
 * (browser speech synthesis by default, premium neural voices when configured),
 * so every line is real text that can be shown as a transcript after listening.
 */
export const listening = [
  {
    id: "en.l.cafe-order",
    level: "a1",
    kind: "dialogue",
    title: "Ordering at a café",
    titleTr: "Kafede sipariş",
    accent: "en-US",
    lines: [
      { speaker: "Barista", text: "Hi there! What can I get you?", voice: "a" },
      { speaker: "Customer", text: "Hi. Can I have a large latte, please?", voice: "b" },
      { speaker: "Barista", text: "Sure. Hot or iced?", voice: "a" },
      { speaker: "Customer", text: "Hot, please. And a chocolate muffin.", voice: "b" },
      { speaker: "Barista", text: "That's seven fifty. For here or to go?", voice: "a" },
      { speaker: "Customer", text: "To go, please.", voice: "b" },
    ],
    questions: [
      { q: "What size is the latte?", options: ["Small", "Medium", "Large"], answer: 2 },
      { q: "What else does the customer order?", options: ["A sandwich", "A chocolate muffin", "A cookie"], answer: 1 },
      { q: "How much is it?", options: ["$5.70", "$7.50", "$7.15"], answer: 1 },
    ],
  },
  {
    id: "en.l.directions",
    level: "a1",
    kind: "dialogue",
    title: "Asking for directions",
    titleTr: "Yol tarifi sormak",
    accent: "en-GB",
    lines: [
      { speaker: "Tourist", text: "Excuse me, is there a pharmacy near here?", voice: "b" },
      { speaker: "Local", text: "Yes, there's one on King Street. Go straight on and take the second left.", voice: "a" },
      { speaker: "Tourist", text: "The second left. Is it far?", voice: "b" },
      { speaker: "Local", text: "No, it's about five minutes on foot. It's opposite the bank.", voice: "a" },
      { speaker: "Tourist", text: "Thank you so much!", voice: "b" },
    ],
    questions: [
      { q: "Where is the pharmacy?", options: ["On King Street", "Next to the station", "On Queen Road"], answer: 0 },
      { q: "Which turn should the tourist take?", options: ["The first right", "The second left", "The third left"], answer: 1 },
      { q: "What is opposite the pharmacy?", options: ["A café", "A school", "A bank"], answer: 2 },
    ],
  },
  {
    id: "en.l.train-announcement",
    level: "a2",
    kind: "announcement",
    title: "A station announcement",
    titleTr: "İstasyon anonsu",
    accent: "en-GB",
    lines: [
      {
        speaker: "Announcer",
        text: "Attention please. The ten fifteen service to Manchester is delayed by approximately twenty minutes. This train will now depart from platform six, not platform four.",
        voice: "a",
      },
      { speaker: "Announcer", text: "We apologise for any inconvenience this may cause. Refreshments are available in the waiting room.", voice: "a" },
    ],
    questions: [
      { q: "How long is the delay?", options: ["About ten minutes", "About fifteen minutes", "About twenty minutes"], answer: 2 },
      { q: "Which platform will the train leave from?", options: ["Four", "Six", "Ten"], answer: 1 },
    ],
  },
  {
    id: "en.l.weekend-plans",
    level: "a2",
    kind: "dialogue",
    title: "Weekend plans",
    titleTr: "Hafta sonu planları",
    accent: "en-US",
    lines: [
      { speaker: "Jake", text: "Hey Leyla, are you doing anything this weekend?", voice: "a" },
      { speaker: "Leyla", text: "I'm going to visit my cousin in Boston on Saturday. Why?", voice: "b" },
      { speaker: "Jake", text: "We're having a barbecue on Sunday. Do you want to come?", voice: "a" },
      { speaker: "Leyla", text: "I'd love to! What time?", voice: "b" },
      { speaker: "Jake", text: "Around two. Bring a friend if you like.", voice: "a" },
      { speaker: "Leyla", text: "Great, I'll bring some baklava!", voice: "b" },
    ],
    questions: [
      { q: "What is Leyla doing on Saturday?", options: ["Visiting her cousin", "Having a barbecue", "Working"], answer: 0 },
      { q: "What time does the barbecue start?", options: ["At twelve", "Around two", "At six"], answer: 1 },
      { q: "What will Leyla bring?", options: ["Drinks", "A salad", "Baklava"], answer: 2 },
    ],
  },
  {
    id: "en.l.job-interview",
    level: "b1",
    kind: "interview",
    title: "A job interview",
    titleTr: "Bir iş görüşmesi",
    accent: "en-US",
    lines: [
      { speaker: "Interviewer", text: "Thanks for coming in. Could you tell me a little about yourself?", voice: "a" },
      { speaker: "Candidate", text: "Of course. I've been working in customer service for three years, mainly for an online travel company.", voice: "b" },
      { speaker: "Interviewer", text: "And why are you interested in this position?", voice: "a" },
      { speaker: "Candidate", text: "I'd like to move into a role with more responsibility. I enjoy solving problems, and I've recently been training new team members.", voice: "b" },
      { speaker: "Interviewer", text: "What would you say is your biggest weakness?", voice: "a" },
      { speaker: "Candidate", text: "I used to find it hard to say no to extra work. I've learned to prioritise and to be honest about my workload.", voice: "b" },
    ],
    questions: [
      { q: "How long has the candidate worked in customer service?", options: ["One year", "Three years", "Five years"], answer: 1 },
      { q: "Why does the candidate want the job?", options: ["For more responsibility", "For a higher salary", "To work from home"], answer: 0 },
      { q: "What weakness does the candidate mention?", options: ["Being late", "Poor computer skills", "Difficulty saying no to extra work"], answer: 2 },
    ],
  },
  {
    id: "en.l.podcast-habits",
    level: "b1",
    kind: "podcast",
    title: "Podcast: building better habits",
    titleTr: "Podcast: daha iyi alışkanlıklar",
    accent: "en-GB",
    lines: [
      { speaker: "Host", text: "Welcome back. Today we're talking about habits. Why is it so hard to stick to new ones?", voice: "a" },
      {
        speaker: "Guest",
        text: "Most people start too big. They decide to run five kilometres every day, and after a week they give up. It's much more effective to start with something tiny, like putting your running shoes on.",
        voice: "b",
      },
      { speaker: "Host", text: "That sounds almost too easy.", voice: "a" },
      {
        speaker: "Guest",
        text: "That's the point. Once the habit is automatic, you can make it bigger. And link it to something you already do, like having your morning coffee.",
        voice: "b",
      },
    ],
    questions: [
      { q: "What mistake do most people make?", options: ["They start too big", "They don't sleep enough", "They run too slowly"], answer: 0 },
      { q: "What does the guest recommend?", options: ["Running every day", "Starting with a tiny action", "Drinking less coffee"], answer: 1 },
    ],
  },
  {
    id: "en.l.news-report",
    level: "b2",
    kind: "news",
    title: "News: a city bans cars from its centre",
    titleTr: "Haber: bir şehir merkezini araçlara kapattı",
    accent: "en-GB",
    lines: [
      {
        speaker: "Reporter",
        text: "From next month, private cars will no longer be allowed in the historic centre of the city. The council says the decision will cut air pollution and make the streets safer for pedestrians and cyclists.",
        voice: "a",
      },
      {
        speaker: "Reporter",
        text: "Not everyone is convinced. Some shop owners fear they will lose customers, while residents with limited mobility have raised concerns about access. The council has promised free electric shuttle buses and exemptions for disabled drivers.",
        voice: "a",
      },
      { speaker: "Reporter", text: "A similar scheme in a neighbouring city led to a thirty per cent drop in pollution within a year.", voice: "a" },
    ],
    questions: [
      { q: "What is the main aim of the ban?", options: ["To raise money", "To reduce pollution and improve safety", "To build new roads"], answer: 1 },
      { q: "Who is worried about the change?", options: ["Some shop owners", "Tourists", "Bus drivers"], answer: 0 },
      { q: "What happened in the neighbouring city?", options: ["Traffic increased", "Shops closed", "Pollution fell by 30%"], answer: 2 },
    ],
  },
  {
    id: "en.l.lecture-ai",
    level: "c1",
    kind: "podcast",
    title: "Lecture extract: automation and work",
    titleTr: "Ders kesiti: otomasyon ve iş",
    accent: "en-US",
    lines: [
      {
        speaker: "Lecturer",
        text: "It's tempting to frame automation as a simple story of machines replacing people. Historically, though, the picture has been rather more complicated. New technologies tend to eliminate certain tasks rather than entire occupations.",
        voice: "a",
      },
      {
        speaker: "Lecturer",
        text: "Consider bank tellers. When cash machines became widespread, many predicted the end of the profession. In fact, because branches became cheaper to run, banks opened more of them, and the number of tellers initially rose. Their role, however, shifted towards advice and sales.",
        voice: "a",
      },
      {
        speaker: "Lecturer",
        text: "The lesson, arguably, is that the most important question is not whether jobs will disappear, but how quickly workers can adapt to the tasks that remain.",
        voice: "a",
      },
    ],
    questions: [
      { q: "According to the lecturer, new technologies usually…", options: ["eliminate whole professions", "eliminate certain tasks", "create no new jobs"], answer: 1 },
      { q: "What happened to bank tellers after cash machines appeared?", options: ["Their numbers initially rose", "They all lost their jobs", "Their salaries doubled"], answer: 0 },
      { q: "What does the lecturer consider the key question?", options: ["How fast workers can adapt", "Whether robots are safe", "Which jobs pay best"], answer: 0 },
    ],
  },
];
