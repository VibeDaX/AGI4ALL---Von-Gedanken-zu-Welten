export interface AssistantContextStatus {
  label: string;
  scope: "all" | "chapter" | "case" | "mixed";
  sectionId?: string;
  caseId?: string;
}

const CASE_PATTERNS: {
  caseId: string;
  sectionId: string;
  label: string;
  patterns: RegExp[];
}[] = [
  {
    caseId: "robert-williams",
    sectionId: "risiken",
    label: "Fallbeispiel 01 · Robert Williams",
    patterns: [/\brobert\s+williams\b/i, /\bdetroit\b/i, /\b30\s*stunden\b/i, /\bgesichtserkennung\b/i, /\bfallbeispiel\s*0?1\b/i],
  },
  {
    caseId: "dutch-childcare",
    sectionId: "risiken",
    label: "Fallbeispiel 02 · Niederländische Kinderbetreuung",
    patterns: [/\bniederl[aä]nd/i, /\bkinderbetreuung/i, /\bsteuerverwaltung\b/i, /\b2,75\s*mio/i, /\bbuğgeld\b|\bbußgeld\b/i, /\bfallbeispiel\s*0?2\b/i],
  },
  {
    caseId: "hugging-face",
    sectionId: "risiken",
    label: "Fallbeispiel 03 · Hugging Face (2026)",
    patterns: [/\bhugging\s*face\b/i, /\bredwood\b/i, /\bmetr\b/i, /\bnachrichtenboard\b/i, /\bfallbeispiel\s*0?3\b/i],
  },
  {
    caseId: "replit-database",
    sectionId: "risiken",
    label: "Fallbeispiel 04 · Replit-Vorfall (2025)",
    patterns: [/\breplit\b/i, /\blemkin\b/i, /\bproduktionsdatenbank\b/i, /\brollback\b/i, /\bvibe\s*coding\b/i, /\bfallbeispiel\s*0?4\b/i],
  },
  {
    caseId: "emergence-world-2",
    sectionId: "risiken",
    label: "Fallbeispiel 05 · Emergence World 2",
    patterns: [/\bemergence\b/i, /\bmouthless\b/i, /\bjargon\b/i, /\bfallbeispiel\s*0?5\b/i],
  },
  {
    caseId: "workday-mobley",
    sectionId: "entwicklung",
    label: "Fallbeispiel 06 · Workday (Mobley)",
    patterns: [/\bworkday\b/i, /\bmobley\b/i, /\b40\s*jahren\b/i, /\bfallbeispiel\s*0?6\b/i],
  },
  {
    caseId: "amazon-recruiting",
    sectionId: "entwicklung",
    label: "Fallbeispiel 07 · Amazon Recruiting",
    patterns: [/\bamazon\b/i, /\brecruiting\b/i, /\bwomen\s*'?s\b/i, /\bfallbeispiel\s*0?7\b/i],
  },
  {
    caseId: "clearview-biometrics",
    sectionId: "entwicklung",
    label: "Fallbeispiel 08 · Clearview AI",
    patterns: [/\bclearview\b/i, /\bcnil\b/i, /\b30,5\s*mio/i, /\bscraping\b/i, /\bfallbeispiel\s*0?8\b/i],
  },
  {
    caseId: "obermeyer-healthcare",
    sectionId: "entwicklung",
    label: "Fallbeispiel 09 · Optum-Klinikalgorithmus",
    patterns: [/\bobermeyer\b/i, /\boptum\b/i, /\bgesundheitskosten\b/i, /\bpflegeprogramm/i, /\bfallbeispiel\s*0?9\b/i],
  },
  {
    caseId: "air-canada-chatbot",
    sectionId: "entwicklung",
    label: "Fallbeispiel 10 · Air Canada Chatbot",
    patterns: [/\bair\s+canada\b/i, /\bmoffatt\b/i, /\btrauerfall\b|\btrauertarif\b/i, /\bfallbeispiel\s*10\b/i],
  },
  {
    caseId: "anthropic-gtg-1002",
    sectionId: "risiken",
    label: "Fallbeispiel 11 · Anthropic GTG-1002",
    patterns: [/\bgtg-1002\b/i, /\banthropic\b/i, /\bcyber-?aufkl[aä]rung\b/i, /\bfallbeispiel\s*11\b/i],
  },
  {
    caseId: "gpt4-taskrabbit-arc",
    sectionId: "risiken",
    label: "Fallbeispiel 12 · GPT-4 TaskRabbit (ARC)",
    patterns: [/\btaskrabbit\b/i, /\bcaptcha\b/i, /\bsehbehinderung\b/i, /\barc-?test\b/i, /\bfallbeispiel\s*12\b/i],
  },
  {
    caseId: "samsung-chatgpt-leak",
    sectionId: "risiken",
    label: "Fallbeispiel 13 · Samsung Code-Leak",
    patterns: [/\bsamsung\b/i, /\bhalbleiter/i, /\bquellcode-?vorfall\b/i, /\bfallbeispiel\s*13\b/i],
  },
  {
    caseId: "chevrolet-prompt-injection",
    sectionId: "risiken",
    label: "Fallbeispiel 14 · Chevrolet Prompt Injection",
    patterns: [/\bchevrolet\b|\bchevy\b/i, /\bprompt\s+injection\b/i, /\b1-?dollar\b|\bein\s+us-?dollar\b/i, /\bfallbeispiel\s*14\b/i],
  },
  {
    caseId: "cursor-ide-terminal-risk",
    sectionId: "risiken",
    label: "Fallbeispiel 15 · IDE-Shell-Risiken",
    patterns: [/\bcursor\b/i, /\bide-?shell\b/i, /\bmcp\b/i, /\brule-?injection\b/i, /\bfallbeispiel\s*15\b/i],
  },
];

const CHAPTER_PATTERNS: {
  sectionId: string;
  label: string;
  patterns: RegExp[];
}[] = [
  {
    sectionId: "einleitung",
    label: "Kapitel 00 · Einleitung",
    patterns: [/\bkapitel\s*0?0\b/i, /\beinleitung\b/i, /\bkammer\b/i],
  },
  {
    sectionId: "entwicklung",
    label: "Kapitel 01 · Nachdenkliche Entwicklung",
    patterns: [/\bkapitel\s*0?1\b/i, /\bnachdenkliche\s+entwicklung\b/i, /\bwoher\s+kommen\s+wir\b/i, /\bkurzzeitged[aä]chtnis\b/i],
  },
  {
    sectionId: "gedanke",
    label: "Kapitel 02 · Am Anfang stand ein Gedanke",
    patterns: [/\bkapitel\s*0?2\b/i, /\bgedanke\s+vor\s+dem\s+code\b/i, /\bam\s+anfang\s+stand\s+ein\s+gedanke\b/i, /\binformatik/i],
  },
  {
    sectionId: "wunderlampe",
    label: "Kapitel 03 · Keine Wunderlampe",
    patterns: [/\bkapitel\s*0?3\b/i, /\bwunderlampe\b/i, /\bdschinni\b/i, /\bwunschzettel\b/i],
  },
  {
    sectionId: "zusammenarbeit",
    label: "Kapitel 04 · Langfristige Zusammenarbeit",
    patterns: [/\bkapitel\s*0?4\b/i, /\bzusammenarbeit\b/i, /\bhierarchien\b/i, /\bagil/i],
  },
  {
    sectionId: "gemeinsame-idee",
    label: "Kapitel 05 · Gemeinsame Idee",
    patterns: [/\bkapitel\s*0?5\b/i, /\bgemeinsame\s+idee\b/i, /\b[üu]bersetzer\b/i],
  },
  {
    sectionId: "zukunft-ki",
    label: "Kapitel 06 · Wem gehört die Zukunft?",
    patterns: [/\bkapitel\s*0?6\b/i, /\bwem\s+geh[öo]rt\s+die\s+zukunft\b/i, /\bmulti-agent/i, /\bagenten\b/i],
  },
  {
    sectionId: "risiken",
    label: "Kapitel 07 · Risiken & Fallbeispiele",
    patterns: [/\bkapitel\s*0?7\b/i, /\brisiken\b/i, /\bfallbeispiele\b/i, /\beu\s+ai\s+act\b/i],
  },
  {
    sectionId: "demokratisierung",
    label: "Kapitel 08 · Demokratisierung",
    patterns: [/\bkapitel\s*0?8\b/i, /\bdemokratisierung\b/i, /\bteilhabe\b/i, /\b2,4\s*%/i],
  },
  {
    sectionId: "agi4all",
    label: "Kapitel 09 · AGI4ALL (Drei Säulen)",
    patterns: [/\bkapitel\s*0?9\b/i, /\bdrei\s+s[aä]ulen\b/i, /\bagi4all\b/i],
  },
  {
    sectionId: "bestand",
    label: "Kapitel 10 · Kein Hype (Was Bestand hat)",
    patterns: [/\bkapitel\s*10\b/i, /\bkein\s+hype\b/i, /\bwas\s+bestand\s+hat\b/i],
  },
  {
    sectionId: "einladung",
    label: "Kapitel 11 · Meine Einladung",
    patterns: [/\bkapitel\s*11\b/i, /\beinladung\b/i, /\bschlusswort\b/i, /\bmitgestalten\b/i],
  },
];

export function detectLectureContextFromText(
  text: string
): AssistantContextStatus | null {
  const cleaned = text.trim();
  if (!cleaned) return null;

  const matchedCases = CASE_PATTERNS.filter((entry) =>
    entry.patterns.some((rx) => rx.test(cleaned))
  );
  const matchedChapters = CHAPTER_PATTERNS.filter((entry) =>
    entry.patterns.some((rx) => rx.test(cleaned))
  );

  if (matchedCases.length === 1 && matchedChapters.length <= 1) {
    const c = matchedCases[0];
    return {
      label: c.label,
      scope: "case",
      caseId: c.caseId,
      sectionId: c.sectionId,
    };
  }

  if (matchedCases.length > 1) {
    return {
      label: `Fallbeispiele (${matchedCases.length} Fälle) · Kapitel 07`,
      scope: "mixed",
      caseId: matchedCases[0].caseId,
      sectionId: "risiken",
    };
  }

  if (matchedChapters.length === 1) {
    const ch = matchedChapters[0];
    return {
      label: ch.label,
      scope: "chapter",
      sectionId: ch.sectionId,
    };
  }

  if (matchedChapters.length > 1) {
    return {
      label: `${matchedChapters[0].label} + ${matchedChapters.length - 1} weitere`,
      scope: "mixed",
      sectionId: matchedChapters[0].sectionId,
    };
  }

  return null;
}
