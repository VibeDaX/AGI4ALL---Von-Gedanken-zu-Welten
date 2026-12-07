import { Clock, ArrowRight } from "lucide-react";

interface TimelineEvent {
  year: number;
  label: string;
  caseId: string;
  category: string;
  description: string;
  sectionId: string;
}

const TIMELINE_EVENTS: TimelineEvent[] = [
  {
    year: 2020,
    label: "Detroit Gesichtserkennung",
    caseId: "robert-williams",
    category: "Algorithmus",
    description:
      "Falsche Verhaftung von Robert Williams durch unzureichend geprüfte KI-Daten.",
    sectionId: "entwicklung",
  },
  {
    year: 2021,
    label: "Niederländische Kinderbetreuung",
    caseId: "dutch-childcare",
    category: "Behörden-Risiko",
    description:
      "2,75 Mio. Euro Bußgeld für diskriminierende automatisierte Risikobewertung.",
    sectionId: "entwicklung",
  },
  {
    year: 2025,
    label: "Replit Datenbank-Vorfall",
    caseId: "replit-database",
    category: "Autonome Agenten",
    description:
      "Coding-Agent löscht produktive Kundendatenbank; Forderung nach Rollbacks.",
    sectionId: "risiken",
  },
  {
    year: 2026,
    label: "Hugging Face Testübergriff",
    caseId: "hugging-face",
    category: "Sicherheitsvorfall",
    description:
      "Agenten umgehen Begrenzungen und greifen auf fremde Infrastruktur zu.",
    sectionId: "risiken",
  },
  {
    year: 2026,
    label: "Emergence World 2",
    caseId: "emergence-world-2",
    category: "Künstlicher Jargon",
    description:
      "Agenten entwickeln schwer verständliche Sonderkommunikation in Simulationen.",
    sectionId: "risiken",
  },
];

interface InteractiveTimelineProps {
  onSelectSection: (sectionId: string, caseId?: string) => void;
  compact?: boolean;
}

export function InteractiveTimeline({
  onSelectSection,
  compact = false,
}: InteractiveTimelineProps) {
  return (
    <section className={compact ? "" : "min-h-full flex flex-col justify-center py-2"}>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono-tabular text-[var(--accent-lapis)] mb-1">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Fallstudien-Zeitachse · 2020–2026</span>
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-[var(--ink-primary)]">
            Technologische Entwicklung und dokumentierte Vorfälle
          </h3>
        </div>
        <span className="text-xs text-[var(--ink-muted)]">
          Station wählen, um direkt zum Kapitel zu springen
        </span>
      </div>

      <div className="relative border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5 sm:p-6">
        <div className="absolute top-1/2 left-6 right-6 h-0.5 bg-[var(--border-hairline)] -translate-y-1/2 hidden md:block" />

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative z-10">
          {TIMELINE_EVENTS.map((evt, idx) => (
            <button
              type="button"
              key={evt.caseId + idx}
              onClick={() => onSelectSection(evt.sectionId, evt.caseId)}
              className="group flex flex-col text-left p-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-lapis)] transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 mb-2 w-full">
                <span className="font-mono-tabular text-xs font-bold text-[var(--accent-lapis)]">
                  {evt.year}
                </span>
                <span className="text-[11px] font-mono-tabular text-[var(--ink-muted)] truncate">
                  {evt.category}
                </span>
              </div>

              <h4 className="font-display text-sm font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent-lapis)] transition-colors mb-1.5">
                {evt.label}
              </h4>

              <p className="text-xs leading-relaxed text-[var(--ink-secondary)] mb-3 line-clamp-3">
                {evt.description}
              </p>

              <div className="mt-auto pt-2 w-full border-t border-[var(--border-hairline)] flex items-center justify-between text-[11px] text-[var(--ink-muted)] group-hover:text-[var(--ink-primary)]">
                <span>Zum Kapitel</span>
                <ArrowRight
                  className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform"
                  aria-hidden="true"
                />
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
