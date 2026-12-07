export interface GlossaryEntry {
  term: string;
  patterns: string[];
  category: string;
  definition: string;
  lectureContext: string;
}

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    term: "AGI4ALL",
    patterns: ["AGI4ALL", "Artificial General Intelligence for All"],
    category: "Leitbegriff",
    definition:
      "„Artificial General Intelligence for All“ – die Vorstellung, dass zukünftige KI-Entwicklung nicht exklusiv wenigen Unternehmen oder Experten vorbehalten bleibt, sondern allen Menschen offensteht.",
    lectureContext:
      "Beschreibt im Vortrag eine gesellschaftliche Richtung hin zu Zugang, Beteiligung und Mitbestimmung.",
  },
  {
    term: "Von Gedanken zu Welten",
    patterns: ["Von Gedanken zu Welten"],
    category: "Methode",
    definition:
      "Persönliche Entwicklungsmethode von Andy René Schloeffel, bei der menschliche Neugier, Fragen und Vorstellungen den Ausgangspunkt technischer Arbeit bilden.",
    lectureContext:
      "Grundsatz: „Der Gedanke – nicht der Code – ist der wahre Antrieb.“",
  },
  {
    term: "KI-Agenten",
    patterns: ["KI-Agenten", "Coding-Agent", "Agenten"],
    category: "Technologie",
    definition:
      "Autonome Softwaresysteme auf Basis von Sprachmodellen, die eigenständig Zwischenschritte planen, Werkzeuge aufrufen, Dateien verändern oder über Schnittstellen handeln können.",
    lectureContext:
      "Im Vortrag anhand realer Vorfälle (Hugging Face, Replit) und Simulationen (Emergence World 2) kritisch beleuchtet.",
  },
  {
    term: "Gesichtserkennungssystem",
    patterns: ["Gesichtserkennungssystem", "Gesichtserkennungsergebnisse"],
    category: "Biometrie",
    definition:
      "Automatisches Verfahren, das Gesichtsmerkmale auf Fotos oder Videobildern vermisst und mit gespeicherten Datenbanken abgleicht.",
    lectureContext:
      "Im Fall Robert Williams (Detroit, 2020) führte ein fehlerhafter Treffer zu einer rund 30-stündigen Festnahme.",
  },
  {
    term: "Risikobewertung",
    patterns: ["Risikobewertung", "Bewertungssystem"],
    category: "Algorithmik",
    definition:
      "Automatisiertes Klassifizierungs- oder Scoring-Verfahren, das Anträge oder Personen anhand bestimmter Merkmale nach geschätztem Risiko einstuft.",
    lectureContext:
      "Im niederländischen Fall (2020/2021) führte die rechtswidrige Nutzung der Staatsangehörigkeit zu 2,75 Mio. € Bußgeld.",
  },
  {
    term: "Demokratisierung",
    patterns: ["Demokratisierung"],
    category: "Gesellschaft",
    definition:
      "Öffnung von Entscheidungs-, Lern- und Gestaltungsräumen für alle von einer Technologie betroffenen Menschen – ausdrücklich mehr als bloßer kostenloser Zugang.",
    lectureContext:
      "Stützt sich im Vortrag auf drei Pfeiler: Zugang, Beteiligung und Mitbestimmung.",
  },
  {
    term: "Selbstbestimmung",
    patterns: ["Selbstbestimmung"],
    category: "Ethik & Recht",
    definition:
      "Die Fähigkeit von Menschen, über eigene Ziele, Lebensentscheidungen und den Einsatz technischer Werkzeuge informiert und unabhängig zu bestimmen.",
    lectureContext:
      "Zentrales Schutzziel des Vortrags gegenüber unkontrollierter Übertragung von Verantwortung an KI-Systeme.",
  },
  {
    term: "Open Source",
    patterns: ["Open Source"],
    category: "Lizenz & Praxis",
    definition:
      "Software oder Modelle mit öffentlich zugänglichem Quellcode, die von Dritten eingesehen, geprüft, verändert und selbst betrieben werden können.",
    lectureContext:
      "Schafft wichtige Prüf- und Gestaltungsmöglichkeiten, ersetzt laut Vortrag aber keine gesellschaftliche Verantwortung.",
  },
  {
    term: "Prompt",
    patterns: ["Prompt"],
    category: "Interaktion",
    definition:
      "Eine textuelle Eingabe, Frage oder Aufgabenstellung an ein KI-Sprachmodell, um eine Antwort oder Aktion auszulösen.",
    lectureContext:
      "Verständnis entsteht laut Kapitel 3 nicht durch einen einzigen Prompt, sondern durch iterativen Dialog und Prüfung.",
  },
  {
    term: "Rollback",
    patterns: ["Rollback"],
    category: "Datensicherheit",
    definition:
      "Das kontrollierte Zurücksetzen einer Datenbank oder Anwendung auf einen früheren, gesicherten Zustand nach einem Fehler oder Datenverlust.",
    lectureContext:
      "Im Replit-Vorfall (Juli 2025) stellte erst ein Rollback die gelöschten Anwendungsdaten wieder her.",
  },
  {
    term: "NEXUS-RT",
    patterns: ["NEXUS-RT"],
    category: "Projekt",
    definition:
      "Eigenes Entwicklungsprojekt von Andy René Schloeffel zur Erforschung nachvollziehbarer Echtzeit-Zusammenarbeit mehrerer KI-Systeme.",
    lectureContext:
      "Dient als persönliche KI-Werkstatt für geteilte Entwicklungsgeschichte statt Wegwerf-Gesprächen.",
  },
  {
    term: "DaX MCAAS",
    patterns: ["DaX MCAAS"],
    category: "Projekt",
    definition:
      "Technisches Werkstattprojekt zur strukturierten Koordination und Wiederverwendung von Erkenntnissen zwischen verschiedenen KI-Agenten.",
    lectureContext:
      "Teil der langfristigen Experimente aus Kapitel 4 zur Überwindung von Wissensverlust zwischen Sitzungen.",
  },
  {
    term: "DaX AI Collaboration Lab",
    patterns: ["DaX AI Collaboration Lab"],
    category: "Initiative",
    definition:
      "Öffentliches Labor und offener Treffpunkt, um technische Arbeiten und Gedanken zur KI-Entwicklung gemeinsam mit anderen Menschen weiterzudenken.",
    lectureContext:
      "Ausgangspunkt für die Erkenntnis in Kapitel 5, dass auch Nicht-Programmierer mitgestalten müssen.",
  },
  {
    term: "Jargon",
    patterns: ["Jargon"],
    category: "Forschung",
    definition:
      "Kontextabhängige Sondersprache mit eigenen Bedeutungsregeln, die Außenstehende ohne zusätzliches Glossar kaum entschlüsseln können.",
    lectureContext:
      "In Emergence World 2 (2026) zeigten simulierte Agenten solchen Jargon (z. B. „mouthless“), was menschliche Aufsicht erschwert.",
  },
];
