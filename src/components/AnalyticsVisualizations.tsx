import {
  Search,
  X,
  BarChart3,
  PieChart,
  TrendingUp,
  Sparkles,
  ArrowRight,
  LayoutGrid,
} from "lucide-react";
import { useState, useMemo } from "react";
import { LECTURE_SECTIONS, LectureSection } from "../data/lectureData";
import { REAL_CASE_METRICS } from "../data/realWorldData";
import {
  CaseComparisonChart,
  ParticipationAndRegulationChart,
} from "./RealWorldCharts";

interface LectureSearchProps {
  onSelectSection: (sectionId: string, query?: string) => void;
}

export function LectureSearch({ onSelectSection }: LectureSearchProps) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q.length < 2) return [];

    const matches: { section: LectureSection; snippet: string }[] = [];
    for (const sec of LECTURE_SECTIONS) {
      let found = false;
      let snippet = "";
      if (sec.title.toLowerCase().includes(q)) {
        found = true;
        snippet = sec.title;
      } else {
        for (const block of sec.blocks) {
          const t = block.text || "";
          if (t.toLowerCase().includes(q)) {
            found = true;
            const idx = t.toLowerCase().indexOf(q);
            const start = Math.max(0, idx - 40);
            const end = Math.min(t.length, idx + 80);
            snippet =
              (start > 0 ? "..." : "") +
              t.slice(start, end) +
              (end < t.length ? "..." : "");
            break;
          }
        }
      }
      if (found) {
        matches.push({ section: sec, snippet });
      }
    }
    return matches;
  }, [query]);

  return (
    <div className="relative">
      <div className="flex items-center gap-2 px-3 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
        <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
        <input
          type="text"
          data-lecture-search-input="true"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Vortrag durchsuchen..."
          title="Vortrag durchsuchen (/)"
          className="bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none w-28 sm:w-44"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setIsOpen(false);
            }}
            className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {isOpen && results.length > 0 && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 max-h-80 overflow-y-auto border border-[var(--border-hairline)] bg-[var(--bg-elevated)] shadow-lg z-50 p-2 divide-y divide-[var(--border-hairline)]">
          <div className="px-3 py-2 text-[10px] font-mono-tabular text-[var(--ink-muted)]">
            {results.length} Fundstelle{results.length === 1 ? "" : "n"} für „{query}“
          </div>
          {results.map(({ section, snippet }) => (
            <button
              key={section.id}
              type="button"
              onClick={() => {
                onSelectSection(section.id, query.trim());
                setIsOpen(false);
              }}
              className="w-full text-left p-3 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--ink-primary)] mb-1">
                <span>
                  Kapitel {section.index}: {section.shortTitle}
                </span>
              </div>
              <p className="text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                {snippet}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface AnalyticsVisualizationsProps {
  highlightKeyword: string | null;
  onSelectKeyword: (kw: string | null) => void;
  onJumpToSection?: (sectionId: string) => void;
  onSelectCase?: (caseId: string) => void;
}

const XY_POINTS = [
  {
    caseId: "robert-williams",
    label: "2020 · Detroit",
    x: 10,
    autonomyY: 78,
    cycleY: 14,
    metric: "1.620 Tage (53 Mon.)",
    autonomy: "Stufe 1/3 · Gesichtserkennung",
    sectionId: "entwicklung",
  },
  {
    caseId: "dutch-childcare",
    label: "2021 · NL",
    x: 32,
    autonomyY: 72,
    cycleY: 42,
    metric: "508 Tage (2,75 Mio. €)",
    autonomy: "Stufe 1/3 · Risikosystem",
    sectionId: "entwicklung",
  },
  {
    caseId: "replit-database",
    label: "2025 · Replit",
    x: 56,
    autonomyY: 44,
    cycleY: 76,
    metric: "8 Tage bis Dev/Prod-Trennung",
    autonomy: "Stufe 2/3 · Coding-Agent",
    sectionId: "risiken",
  },
  {
    caseId: "hugging-face",
    label: "2026 · HF",
    x: 76,
    autonomyY: 20,
    cycleY: 64,
    metric: "30 Tage bis Offenlegung",
    autonomy: "Stufe 3/3 · Multi-Agenten",
    sectionId: "risiken",
  },
  {
    caseId: "emergence-world-2",
    label: "2026 · EW2",
    x: 92,
    autonomyY: 16,
    cycleY: 86,
    metric: "Stichtag 15.09.2026",
    autonomy: "Stufe 3/3 · Eigener Jargon",
    sectionId: "risiken",
  },
];

export function AnalyticsVisualizations({
  highlightKeyword,
  onSelectKeyword,
  onJumpToSection,
  onSelectCase,
}: AnalyticsVisualizationsProps) {
  const [activeTab, setActiveTab] = useState<
    "grid" | "pie" | "bar" | "trend"
  >("grid");
  const [selectedXyId, setSelectedXyId] = useState<string>(XY_POINTS[2].caseId);

  const keywords = [
    { label: "Demokratisierung", count: 14, color: "var(--accent-lapis)" },
    { label: "Selbstbestimmung", count: 11, color: "#7ba3ff" },
    { label: "Fallbeispiele", count: 5, color: "#e07a5f" },
    { label: "Agenten", count: 9, color: "#9333ea" },
    { label: "Verantwortung", count: 8, color: "#38bdf8" },
  ];

  const matchingSections = useMemo(() => {
    if (!highlightKeyword) return [];
    const q = highlightKeyword.toLowerCase();
    return LECTURE_SECTIONS.filter(
      (sec) =>
        sec.title.toLowerCase().includes(q) ||
        sec.blocks.some((b) => (b.text || "").toLowerCase().includes(q))
    ).slice(0, 6);
  }, [highlightKeyword]);

  const totalCount = keywords.reduce((acc, k) => acc + k.count, 0);
  let cumulativeAngle = 0;

  const selectedXy =
    XY_POINTS.find((p) => p.caseId === selectedXyId) ?? XY_POINTS[0];

  return (
    <section
      id="visualisierungen"
      className="min-h-full flex flex-col justify-start py-1"
    >
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
        <div>
          <p className="text-xs font-mono-tabular text-[var(--ink-muted)] mb-1">
            Analytische Schaugrafiken & Realdaten-Vergleiche
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--ink-primary)]">
            Fallstudien, Realzahlen & Schlüsselbegriffe im Vergleich
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
          <button
            type="button"
            onClick={() => setActiveTab("grid")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === "grid"
                ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-bold"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Vergleichs-Ansicht (4)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("trend")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === "trend"
                ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-bold"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>XY-Realdaten</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("pie")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === "pie"
                ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-bold"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            <PieChart className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tortendiagramm</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("bar")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === "bar"
                ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-bold"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Balkendiagramm</span>
          </button>
        </div>
      </div>

      {/* Multi-Chart Grid comparing real-world figures side by side */}
      {activeTab === "grid" && (
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
            <CaseComparisonChart
              onSelectCase={(caseId, secId) => {
                if (onSelectCase) {
                  onSelectCase(caseId);
                } else {
                  onJumpToSection?.(secId);
                }
              }}
            />
          </div>

          <div className="lg:col-span-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 flex flex-col justify-between">
            <ParticipationAndRegulationChart />
          </div>
        </div>
      )}

      {/* Single-Chart Detailed Views */}
      {activeTab !== "grid" && (
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 flex flex-col justify-center">
            {activeTab === "pie" && (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-8">
                <div className="relative w-48 h-48 shrink-0">
                  <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                    {keywords.map((kw) => {
                      const percentage = kw.count / totalCount;
                      const strokeDasharray = `${percentage * 282.74} 282.74`;
                      const strokeDashoffset = -cumulativeAngle * 282.74;
                      cumulativeAngle += percentage;
                      const isSelected = highlightKeyword === kw.label;

                      return (
                        <circle
                          key={kw.label}
                          cx="50"
                          cy="50"
                          r="45"
                          fill="transparent"
                          stroke={kw.color}
                          strokeWidth={isSelected ? "14" : "10"}
                          strokeDasharray={strokeDasharray}
                          strokeDashoffset={strokeDashoffset}
                          onClick={() =>
                            onSelectKeyword(isSelected ? null : kw.label)
                          }
                          className="cursor-pointer transition-all hover:opacity-90"
                          aria-label={`${kw.label}: ${kw.count}`}
                        />
                      );
                    })}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                    <span className="font-display text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
                      {totalCount}
                    </span>
                    <span className="text-[10px] font-mono-tabular text-[var(--ink-muted)]">
                      Schlüsselworte
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 w-full sm:w-auto">
                  <p className="text-xs font-medium text-[var(--ink-muted)] mb-2">
                    Klicken zum Filtern
                  </p>
                  {keywords.map((kw) => (
                    <button
                      key={kw.label}
                      type="button"
                      onClick={() =>
                        onSelectKeyword(
                          highlightKeyword === kw.label ? null : kw.label
                        )
                      }
                      className={`flex items-center gap-3 w-full text-left px-3 py-1.5 transition-colors cursor-pointer border ${
                        highlightKeyword === kw.label
                          ? "bg-[var(--bg-surface)] border-[var(--accent-lapis)]"
                          : "border-transparent hover:bg-[var(--bg-surface)]"
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: kw.color }}
                      />
                      <span className="text-xs font-medium text-[var(--ink-primary)] flex-1">
                        {kw.label}
                      </span>
                      <span className="text-xs font-mono-tabular text-[var(--ink-muted)] tabular-nums">
                        {kw.count}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "bar" && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                  <span>Schlüsselbegriff-Prävalenz</span>
                  <span>Erwähnungen im Vortrag</span>
                </div>
                {keywords.map((kw) => {
                  const maxCount = 15;
                  const pct = (kw.count / maxCount) * 100;
                  const isSelected = highlightKeyword === kw.label;

                  return (
                    <div key={kw.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            onSelectKeyword(
                              highlightKeyword === kw.label ? null : kw.label
                            )
                          }
                          className="font-medium text-[var(--ink-primary)] hover:underline cursor-pointer"
                        >
                          {kw.label}
                        </button>
                        <span className="font-mono-tabular text-[var(--ink-muted)] tabular-nums">
                          {kw.count}
                        </span>
                      </div>
                      <div
                        className="h-3 bg-[var(--bg-surface)] overflow-hidden cursor-pointer"
                        onClick={() =>
                          onSelectKeyword(
                            highlightKeyword === kw.label ? null : kw.label
                          )
                        }
                      >
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: kw.color,
                            opacity: !highlightKeyword || isSelected ? 1 : 0.35,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === "trend" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                  <span>
                    XY-Realverlauf: Autonomiegrad vs. Aufklärungsdauer (2020–2026)
                  </span>
                  <span className="font-mono-tabular">Punkt anklicken</span>
                </div>

                <div className="relative h-52 border-b border-l border-[var(--border-hairline)] p-4 flex items-end justify-between">
                  <svg
                    className="absolute inset-0 w-full h-full p-4 overflow-visible"
                    preserveAspectRatio="none"
                    viewBox="0 0 100 100"
                  >
                    <polyline
                      fill="none"
                      stroke="var(--accent-lapis)"
                      strokeWidth="2.5"
                      points={XY_POINTS.map((p) => `${p.x},${p.autonomyY}`).join(
                        " "
                      )}
                    />
                    <polyline
                      fill="none"
                      stroke="var(--accent-bronze)"
                      strokeWidth="2"
                      strokeDasharray="3 3"
                      points={XY_POINTS.map((p) => `${p.x},${p.cycleY}`).join(
                        " "
                      )}
                    />
                    {XY_POINTS.map((p) => {
                      const active = p.caseId === selectedXyId;
                      return (
                        <g
                          key={p.caseId}
                          onClick={() => setSelectedXyId(p.caseId)}
                          className="cursor-pointer"
                        >
                          <circle
                            cx={p.x}
                            cy={p.autonomyY}
                            r={active ? "5" : "3.5"}
                            fill="var(--accent-lapis)"
                          />
                          <circle
                            cx={p.x}
                            cy={p.cycleY}
                            r={active ? "4.5" : "3"}
                            fill="var(--accent-bronze)"
                          />
                        </g>
                      );
                    })}
                  </svg>

                  {XY_POINTS.map((p) => (
                    <button
                      key={p.caseId}
                      type="button"
                      onClick={() => setSelectedXyId(p.caseId)}
                      className={`z-10 text-[10px] font-mono-tabular cursor-pointer transition-colors ${
                        p.caseId === selectedXyId
                          ? "text-[var(--accent-lapis)] font-bold underline underline-offset-4"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--ink-secondary)]">
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-1 bg-[var(--accent-lapis)] inline-block" />
                      Autonomiestufe (1→3)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-1 bg-[var(--accent-bronze)] inline-block border-t border-dashed border-[var(--accent-bronze)]" />
                      Reaktionsgeschwindigkeit (1.620→8 Tage)
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Insight Column */}
          <div className="lg:col-span-5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-4">
            {activeTab === "trend" ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular text-[var(--accent-lapis)]">
                  <span>Ausgewählter Real-Vorfall</span>
                  <span>{selectedXy.label}</span>
                </div>
                <h3 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
                  {
                    REAL_CASE_METRICS.find((c) => c.caseId === selectedXy.caseId)
                      ?.shortTitle
                  }
                </h3>
                <div className="grid grid-cols-2 gap-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5">
                  <div>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      Aufklärungs-/Reaktionszeit
                    </p>
                    <p className="font-mono-tabular text-sm font-bold text-[var(--accent-lapis)] tabular-nums mt-0.5">
                      {selectedXy.metric}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      Systemklasse
                    </p>
                    <p className="text-xs font-medium text-[var(--ink-primary)] mt-0.5">
                      {selectedXy.autonomy}
                    </p>
                  </div>
                </div>
                <p className="text-xs sm:text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {
                    REAL_CASE_METRICS.find((c) => c.caseId === selectedXy.caseId)
                      ?.primaryMetricContext
                  }
                </p>
                {onJumpToSection && (
                  <button
                    type="button"
                    onClick={() => onJumpToSection(selectedXy.sectionId)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[var(--accent-lapis)] text-[var(--accent-lapis)] bg-[var(--bg-elevated)] hover:bg-[var(--accent-lapis)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer"
                  >
                    <span>Im Kapitel nachlesen</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-lapis)] font-mono-tabular">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Interaktive Hervorhebung</span>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
                    Begriffe erkunden und im Text verfolgen
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    Klicken Sie auf einen Schlüsselbegriff im Diagramm, um relevante
                    Passagen im Vortrag zu markieren und direkt anzuspringen.
                  </p>
                </div>

                {highlightKeyword ? (
                  <div className="p-4 border border-[var(--accent-lapis)] bg-[var(--bg-elevated)] space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-mono-tabular text-[var(--ink-muted)] block">
                          Aktiver Filter
                        </span>
                        <span className="text-sm font-bold text-[var(--accent-lapis)]">
                          {highlightKeyword}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectKeyword(null)}
                        className="px-2.5 py-1 text-xs border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:text-[var(--accent-lapis)] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Filter aufheben
                      </button>
                    </div>

                    {onJumpToSection && matchingSections.length > 0 && (
                      <div className="pt-2 border-t border-[var(--border-hairline)]">
                        <p className="text-[11px] text-[var(--ink-muted)] mb-2">
                          Passende Kapitel direkt öffnen:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {matchingSections.map((sec) => (
                            <button
                              key={sec.id}
                              type="button"
                              onClick={() => onJumpToSection(sec.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] hover:text-[var(--accent-lapis)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span className="font-mono-tabular text-[var(--accent-lapis)]">
                                {sec.index}
                              </span>
                              <span>{sec.shortTitle}</span>
                              <ArrowRight className="w-3 h-3" aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs text-[var(--ink-muted)]">
                    Kein Begriff ausgewählt. Wählen Sie links einen Begriff, um
                    Fundstellen im Vortrag zu markieren.
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
