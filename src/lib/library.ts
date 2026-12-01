import type { Quote, Scripture, Verse } from "./types";

// Built-in fallback used until Claude finds passages for a request (or when no API key is set).
// Scripture quotations are from the ESV® Bible, © 2001 by Crossway.

type Topic = { match: RegExp; theme: string; verses: Verse[] };

const TOPICS: Topic[] = [
  {
    match: /heal|sick|ill|cancer|surgery|pain|hospital|recover|health|injur|diagnos/i,
    theme: "healing",
    verses: [
      { ref: "James 5:15", text: "And the prayer of faith will save the one who is sick, and the Lord will raise him up." },
      { ref: "Psalm 103:2-3", text: "Bless the LORD, O my soul, and forget not all his benefits, who forgives all your iniquity, who heals all your diseases." },
    ],
  },
  {
    match: /anx|worr|stress|fear|afraid|panic|overwhelm|exam|test/i,
    theme: "anxiety",
    verses: [
      { ref: "Philippians 4:6-7", text: "Do not be anxious about anything, but in everything by prayer and supplication with thanksgiving let your requests be made known to God. And the peace of God, which surpasses all understanding, will guard your hearts and your minds in Christ Jesus." },
      { ref: "1 Peter 5:7", text: "casting all your anxieties on him, because he cares for you." },
    ],
  },
  {
    match: /grief|griev|loss|died|death|funeral|mourn|passed away|miscarr/i,
    theme: "grief",
    verses: [
      { ref: "Psalm 34:18", text: "The LORD is near to the brokenhearted and saves the crushed in spirit." },
      { ref: "Revelation 21:4", text: "He will wipe away every tear from their eyes, and death shall be no more." },
    ],
  },
  {
    match: /salvation|saved|faith|believe|unbeliev|gospel|church|know jesus|come to christ/i,
    theme: "salvation",
    verses: [
      { ref: "Romans 10:1", text: "Brothers, my heart's desire and prayer to God for them is that they may be saved." },
      { ref: "Ezekiel 36:26", text: "And I will give you a new heart, and a new spirit I will put within you." },
    ],
  },
  {
    match: /job|work|money|financ|provi|rent|career|interview|bills|debt/i,
    theme: "provision",
    verses: [
      { ref: "Philippians 4:19", text: "And my God will supply every need of yours according to his riches in glory in Christ Jesus." },
      { ref: "Matthew 6:33", text: "But seek first the kingdom of God and his righteousness, and all these things will be added to you." },
    ],
  },
  {
    match: /decision|guid|direction|wisdom|choice|future|move|college|university|school/i,
    theme: "guidance",
    verses: [
      { ref: "Proverbs 3:5-6", text: "Trust in the LORD with all your heart, and do not lean on your own understanding. In all your ways acknowledge him, and he will make straight your paths." },
      { ref: "James 1:5", text: "If any of you lacks wisdom, let him ask God, who gives generously to all without reproach, and it will be given him." },
    ],
  },
  {
    match: /marri|relationship|family|parent|child|kids|friend|conflict|reconcil|husband|wife/i,
    theme: "relationships",
    verses: [
      { ref: "Colossians 3:13", text: "bearing with one another and, if one has a complaint against another, forgiving each other; as the Lord has forgiven you, so you also must forgive." },
      { ref: "Romans 12:10", text: "Love one another with brotherly affection. Outdo one another in showing honor." },
    ],
  },
  {
    match: /tired|weary|burn|rest|depress|lonely|alone|sad|discourag/i,
    theme: "weariness",
    verses: [
      { ref: "Matthew 11:28", text: "Come to me, all who labor and are heavy laden, and I will give you rest." },
      { ref: "Isaiah 41:10", text: "fear not, for I am with you; be not dismayed, for I am your God; I will strengthen you, I will help you, I will uphold you with my righteous right hand." },
    ],
  },
];

const DEFAULT: Topic = {
  match: /.*/,
  theme: "God's faithfulness",
  verses: [
    { ref: "Lamentations 3:22-23", text: "The steadfast love of the LORD never ceases; his mercies never come to an end; they are new every morning; great is your faithfulness." },
    { ref: "Psalm 46:1", text: "God is our refuge and strength, a very present help in trouble." },
  ],
};

// Well-known quotes, each checked against its published source.
const QUOTES: Quote[] = [
  { text: "God will either give us what we ask or give us what we would have asked if we knew everything he knows.", author: "Tim Keller", source: "Prayer (2014)" },
  { text: "We are more sinful and flawed in ourselves than we ever dared believe, yet at the very same time we are more loved and accepted in Jesus Christ than we ever dared hope.", author: "Tim Keller", source: "The Meaning of Marriage (2011)" },
  { text: "People do not drift toward holiness. Apart from grace-driven effort, people do not gravitate toward godliness, prayer, obedience to Scripture, faith, and delight in the Lord.", author: "D. A. Carson", source: "For the Love of God, vol. 2" },
  { text: "God is most glorified in us when we are most satisfied in him.", author: "John Piper", source: "Desiring God (1986)" },
];

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

export function libraryScripture(requestText: string, name?: string): Scripture {
  const topic = TOPICS.find((t) => t.match.test(requestText)) ?? DEFAULT;
  const who = name || "them";
  return {
    theme: topic.theme,
    verses: topic.verses,
    quote: QUOTES[hash(requestText) % QUOTES.length],
    prayer: requestText
      ? `Father, I bring ${who} to you and what they've asked me to pray for: "${requestText.trim()}". Meet them in it, hold them in your steadfast love, and draw them closer to Jesus. Amen.`
      : `Father, I bring ${who} to you. Hold them in your steadfast love and draw them closer to Jesus. Amen.`,
    from: "library",
  };
}

export function gospelCoalitionSearch(theme: string) {
  return "https://www.google.com/search?q=" + encodeURIComponent(`site:thegospelcoalition.org ${theme}`);
}
