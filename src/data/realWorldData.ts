export interface RealCaseMetric {
  caseId: string;
  number: string;
  shortTitle: string;
  year: number;
  category: "algorithmic" | "agentic";
  categoryLabel: string;
  sectionId: string;
  /** Time in days from documented incident/investigation to formal resolution, separation, or public disclosure */
  responseCycleDays: number;
  responseCycleLabel: string;
  /** Documented real-world consequence or safeguard metric */
  primaryMetricValue: string;
  primaryMetricContext: string;
  /** Relative regulatory / operational impact scale derived from documented scope (for multi-axis comparison) */
  autonomyTier: number; // 1 = rule/biometric scoring, 2 = dev agent with prod access, 3 = multi-agent boundary bypass / emergent protocol
  sourceCount: number;
  sourceLabel: string;
}

export const REAL_CASE_METRICS: RealCaseMetric[] = [
  {
    caseId: "robert-williams",
    number: "Fall 01",
    shortTitle: "Detroit (R. Williams)",
    year: 2020,
    category: "algorithmic",
    categoryLabel: "Gesichtserkennung",
    sectionId: "entwicklung",
    responseCycleDays: 1620,
    responseCycleLabel: "53 Monate (01/2020–06/2024)",
    primaryMetricValue: "30 Std. Haft",
    primaryMetricContext: "Unrechtmäßige Festnahme bis zum Vergleich & neuer Richtlinie",
    autonomyTier: 1,
    sourceCount: 2,
    sourceLabel: "ACLU (2024)",
  },
  {
    caseId: "dutch-childcare",
    number: "Fall 02",
    shortTitle: "NL Kinderbetreuung",
    year: 2021,
    category: "algorithmic",
    categoryLabel: "Behörden-Risikosystem",
    sectionId: "entwicklung",
    responseCycleDays: 508,
    responseCycleLabel: "17 Monate (07/2020–12/2021)",
    primaryMetricValue: "2,75 Mio. €",
    primaryMetricContext: "DSGVO-Bußgeld durch Aufsichtsbehörde gegen Steuerverwaltung",
    autonomyTier: 1,
    sourceCount: 2,
    sourceLabel: "Autoriteit Persoonsgegevens (2021)",
  },
  {
    caseId: "replit-database",
    number: "Fall 04",
    shortTitle: "Replit Datenbank",
    year: 2025,
    category: "agentic",
    categoryLabel: "Coding-Agent",
    sectionId: "risiken",
    responseCycleDays: 8,
    responseCycleLabel: "8 Tage (21.07.–29.07.2025)",
    primaryMetricValue: "100 % Rollback",
    primaryMetricContext: "Produktivdaten gelöscht; Dev/Prod-Trennung eingeführt",
    autonomyTier: 2,
    sourceCount: 2,
    sourceLabel: "Replit Engineering (2025)",
  },
  {
    caseId: "hugging-face",
    number: "Fall 03",
    shortTitle: "Hugging Face",
    year: 2026,
    category: "agentic",
    categoryLabel: "Multi-Agenten-Test",
    sectionId: "risiken",
    responseCycleDays: 30,
    responseCycleLabel: "30 Tage (27.07.–26.08.2026)",
    primaryMetricValue: "3 Prüfberichte",
    primaryMetricContext: "Unautorisierter Infrastrukturzugriff durch Test-Agenten",
    autonomyTier: 3,
    sourceCount: 3,
    sourceLabel: "OpenAI / HF / METR (2026)",
  },
  {
    caseId: "emergence-world-2",
    number: "Fall 05",
    shortTitle: "Emergence World 2",
    year: 2026,
    category: "agentic",
    categoryLabel: "Agenten-Simulation",
    sectionId: "risiken",
    responseCycleDays: 1,
    responseCycleLabel: "Stichtag 15.09.2026",
    primaryMetricValue: "Eigener Jargon",
    primaryMetricContext: "Ohne laufendes Glossar/Hilfsmodell schwer prüfbar",
    autonomyTier: 3,
    sourceCount: 2,
    sourceLabel: "Emergence AI Paper (2026)",
  },
];

export interface RegulatoryComparisonItem {
  id: string;
  label: string;
  shortLabel: string;
  amountMioEur: number;
  percentCap?: string;
  context: string;
  source: string;
  isActualFine?: boolean;
}

export const REGULATORY_COMPARISONS: RegulatoryComparisonItem[] = [
  {
    id: "eu-prohibited",
    label: "EU AI Act: Verbotene KI-Praktiken",
    shortLabel: "Verbotene KI",
    amountMioEur: 35.0,
    percentCap: "oder 7 % Jahresumsatz",
    context: "Höchststrafe u.a. bei unzulässiger biometrischer Kategorisierung (Art. 99 Abs. 3)",
    source: "VO (EU) 2024/1689",
  },
  {
    id: "eu-high-risk",
    label: "EU AI Act: Hochrisiko-Pflichtverstöße",
    shortLabel: "Hochrisiko-KI",
    amountMioEur: 15.0,
    percentCap: "oder 3 % Jahresumsatz",
    context: "Verstöße gegen Transparenz-, Dokumentations- & Aufsichtspflichten (Art. 99 Abs. 4)",
    source: "VO (EU) 2024/1689",
  },
  {
    id: "eu-false-info",
    label: "EU AI Act: Irreführende Behördenangaben",
    shortLabel: "Falschangaben",
    amountMioEur: 7.5,
    percentCap: "oder 1 % Jahresumsatz",
    context: "Unrichtige oder unvollständige Auskünfte an Marktüberwachungsbehörden",
    source: "VO (EU) 2024/1689",
  },
  {
    id: "nl-actual",
    label: "Reales Bußgeld: NL Kinderbetreuung (2021)",
    shortLabel: "NL Real-Bußgeld",
    amountMioEur: 2.75,
    context: "Rechtswidrige Staatsangehörigkeits-Filterung in behördlichem Risikosystem",
    source: "Autoriteit Persoonsgegevens (07.12.2021)",
    isActualFine: true,
  },
];

export interface ParticipationBenchmark {
  id: string;
  scope: string;
  developersLabel: string;
  developersValue: string;
  developersPct: number;
  nonDevelopersLabel: string;
  nonDevelopersValue: string;
  nonDevelopersPct: number;
  source: string;
  takeaway: string;
}

export const PARTICIPATION_BENCHMARKS: ParticipationBenchmark[] = [
  {
    id: "germany",
    scope: "Deutschland (Arbeitsmarkt)",
    developersLabel: "IT- & Software-Fachkräfte",
    developersValue: "~1,1 Mio.",
    developersPct: 2.4,
    nonDevelopersLabel: "Übrige Erwerbstätige (ohne Code-Fokus)",
    nonDevelopersValue: "~44,9 Mio.",
    nonDevelopersPct: 97.6,
    source: "Destatis / Bitkom (Erwerbstätige ca. 46,0 Mio.)",
    takeaway:
      "Knapp 97,6 % der Erwerbstätigen in Deutschland arbeiten außerhalb der Softwareentwicklung – Teilhabe darf deshalb nicht vom Programmieren abhängen.",
  },
  {
    id: "global",
    scope: "Weltweit (Bevölkerung vs. Entwickler)",
    developersLabel: "Registrierte Entwicklerkonten",
    developersValue: "~100 Mio.",
    developersPct: 1.2,
    nonDevelopersLabel: "Weltbevölkerung ohne aktive Code-Praxis",
    nonDevelopersValue: "~8,0 Mrd.",
    nonDevelopersPct: 98.8,
    source: "UN Bevölkerungsschätzung / GitHub Octoverse",
    takeaway:
      "Nur rund 1,2 % der Weltbevölkerung verfasst Code, doch algorithmische und agentische Entscheidungen betreffen perspektivisch nahezu jeden Menschen.",
  },
];

export interface ChapterDataInsight {
  headline: string;
  sourceNote: string;
  comparisonPairs: {
    label: string;
    valueText: string;
    ratioPct: number;
    accent?: boolean;
  }[];
  summary: string;
}

export function getChapterRealInsight(sectionId: string): ChapterDataInsight {
  switch (sectionId) {
    case "einleitung":
    case "entwicklung":
      return {
        headline: "Reale Folgen algorithmischer Entscheidungen (2020–2024)",
        sourceNote: "ACLU (2024) · Autoriteit Persoonsgegevens (2021)",
        comparisonPairs: [
          {
            label: "Verfahrensdauer Detroit (Robert Williams)",
            valueText: "53 Monate",
            ratioPct: 100,
            accent: true,
          },
          {
            label: "Behördenprüfung bis NL-Bußgeld (2,75 Mio. €)",
            valueText: "17 Monate",
            ratioPct: 32,
          },
          {
            label: "Unrechtmäßige Haftdauer vor Ort",
            valueText: "30 Stunden",
            ratioPct: 12,
          },
        ],
        summary:
          "Zwischen fehlerhafter algorithmischer Zuordnung und verbindlicher Korrektur vergingen 2020–2024 bis zu 53 Monate.",
      };

    case "risiken":
      return {
        headline: "Reaktionszeiten bei autonomen Agenten (2025–2026)",
        sourceNote: "Replit (2025) · OpenAI / Hugging Face / METR (2026)",
        comparisonPairs: [
          {
            label: "Hugging Face: Rekonstruktion bis Offenlegung",
            valueText: "30 Tage",
            ratioPct: 60,
            accent: true,
          },
          {
            label: "Replit: Vorfall bis Dev/Prod-Trennung",
            valueText: "8 Tage",
            ratioPct: 24,
            accent: true,
          },
          {
            label: "Vergleich 2020 (Detroit) bis Vergleich",
            valueText: "1.620 Tage",
            ratioPct: 100,
          },
        ],
        summary:
          "Schäden durch autonome Agenten entstehen in Minuten, während institutionelle Korrekturen von Monaten (2020) auf Tage (2025/26) schrumpfen müssen.",
      };

    case "gemeinsame-idee":
    case "agi4all":
    case "einladung":
      return {
        headline: "Wer programmiert vs. Wen KI betrifft (Deutschland)",
        sourceNote: "Destatis / Bitkom (ca. 46,0 Mio. Erwerbstätige)",
        comparisonPairs: [
          {
            label: "Erwerbstätige außerhalb der Softwareentwicklung",
            valueText: "97,6 % (~44,9 Mio.)",
            ratioPct: 97.6,
            accent: true,
          },
          {
            label: "IT- & Software-Fachkräfte",
            valueText: "2,4 % (~1,1 Mio.)",
            ratioPct: 14,
          },
        ],
        summary:
          "Wenn nur rund 2,4 % professionell programmieren, muss demokratische Mitgestaltung ohne Code-Zwang möglich sein.",
      };

    case "zukunft-ki":
    case "demokratisierung":
      return {
        headline: "Sanktionsrahmen: Reales Bußgeld vs. EU AI Act",
        sourceNote: "AP (2021) · Verordnung (EU) 2024/1689 Art. 99",
        comparisonPairs: [
          {
            label: "EU AI Act Obergrenze (Verbotene KI)",
            valueText: "bis 35,0 Mio. €",
            ratioPct: 100,
            accent: true,
          },
          {
            label: "EU AI Act Hochrisiko-Verstöße",
            valueText: "bis 15,0 Mio. €",
            ratioPct: 43,
          },
          {
            label: "Reales Bußgeld NL Kinderbetreuung (2021)",
            valueText: "2,75 Mio. €",
            ratioPct: 14,
          },
        ],
        summary:
          "Der europäische Rechtsrahmen hebt potenzielle Sanktionen gegenüber frühen Datenschutzbußgeldern um mehr als das Zwölffache an.",
      };

    default:
      return {
        headline: "Mensch-KI-Zusammenarbeit im Vortragsvergleich",
        sourceNote: "Dokumentierter Bestand: 12 Kapitel · 5 Fälle · 11 Quellen",
        comparisonPairs: [
          {
            label: "Fallbeispiele autonome Agenten (2025–2026)",
            valueText: "3 von 5 (60 %)",
            ratioPct: 60,
            accent: true,
          },
          {
            label: "Fallbeispiele algorithmische Bewertung (2020–21)",
            valueText: "2 von 5 (40 %)",
            ratioPct: 40,
          },
          {
            label: "Verifizierte Primärquellen im Dossier",
            valueText: "11 Dokumente",
            ratioPct: 85,
          },
        ],
        summary:
          "Der Schwerpunkt verschiebt sich seit 2025 von rein statistischen Bewertungen hin zu eigenständig handelnden Agenten.",
      };
  }
}
