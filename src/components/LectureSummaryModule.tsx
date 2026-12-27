import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Loader2,
  RefreshCw,
  Sparkles,
  Volume2,
} from "lucide-react";
import {
  getSectionPlainText,
  LECTURE_META,
  LECTURE_SECTIONS,
} from "../data/lectureData";

interface SummaryThesis {
  number: string;
  title: string;
  summary: string;
  keyTakeaway: string;
  sectionId: string;
  sectionLabel: string;
}

interface LectureSummaryData {
  overallSummary: string;
  theses: SummaryThesis[];
  generatedAt: string;
}

interface LectureSummaryModuleProps {
  onJumpToSection: (sectionId: string) => void;
  onListenSummary?: (text: string) => void;
}

const VALID_SECTION_IDS = new Set(LECTURE_SECTIONS.map((s) => s.id));

export function LectureSummaryModule({
  onJumpToSection,
  onListenSummary,
}: LectureSummaryModuleProps) {
  const [summaryData, setSummaryData] = useState<LectureSummaryData | null>(
    null
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [selectedThesisIdx, setSelectedThesisIdx] = useState<number | null>(
    null
  );

  const fullLectureText = useMemo(() => {
    return [
      `${LECTURE_META.title} – ${LECTURE_META.subtitle}`,
      `Autor: ${LECTURE_META.author} (${LECTURE_META.date})`,
      ...LECTURE_SECTIONS.map((sec) => getSectionPlainText(sec)),
    ].join("\n\n");
  }, []);

  const generateSummary = async (forceRefresh = false) => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/lecture/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lectureText: fullLectureText,
          forceRefresh,
        }),
      });

      const payload = (await response.json()) as Partial<LectureSummaryData> & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          payload.error ||
            "Die KI-Zusammenfassung konnte nicht erstellt werden."
        );
      }

      if (
        !payload.overallSummary ||
        !Array.isArray(payload.theses) ||
        payload.theses.length === 0
      ) {
        throw new Error("Die Server-Antwort war unvollständig.");
      }

      setSummaryData({
        overallSummary: payload.overallSummary,
        theses: payload.theses,
        generatedAt: payload.generatedAt || "",
      });
      setSelectedThesisIdx(null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unbekannter Fehler bei der KI-Zusammenfassung.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const buildPlainSummaryText = (data: LectureSummaryData) => {
    const lines = [
      `AGI4ALL – KI-Zusammenfassung (${LECTURE_META.title})`,
      "",
      `Gesamtfazit: ${data.overallSummary}`,
      "",
      "Die fünf Kernthesen zur KI-Demokratisierung:",
      ...data.theses.map(
        (t) =>
          `${t.number}. ${t.title}\n${t.summary}\nKernaussage: ${t.keyTakeaway}`
      ),
    ];
    return lines.join("\n\n");
  };

  const handleCopy = async () => {
    if (!summaryData) return;
    try {
      await navigator.clipboard.writeText(buildPlainSummaryText(summaryData));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  return (
    <section
      id="ki-zusammenfassung"
      className="min-h-full flex flex-col justify-center py-2"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border-hairline)]">
        <div>
          <p className="text-xs font-mono-tabular text-[var(--accent-lapis)] mb-1">
            KI-Synthese · 5 Kernthesen zur KI-Demokratisierung
          </p>
          <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
            Prägnante Vortragszusammenfassung
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {summaryData && !isLoading && (
            <>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check
                      className="w-3.5 h-3.5 text-[var(--accent-lapis)]"
                      aria-hidden="true"
                    />
                    <span>Kopiert</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Kopieren</span>
                  </>
                )}
              </button>

              {onListenSummary && (
                <button
                  type="button"
                  onClick={() =>
                    onListenSummary(buildPlainSummaryText(summaryData))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Volume2
                    className="w-3.5 h-3.5 text-[var(--accent-lapis)]"
                    aria-hidden="true"
                  />
                  <span>Vorlesen</span>
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => void generateSummary(Boolean(summaryData))}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : summaryData ? (
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {isLoading
                ? "Analysiere Vortrag…"
                : summaryData
                  ? "Neu generieren"
                  : "Zusammenfassung generieren"}
            </span>
          </button>
        </div>
      </div>

      {/* Empty / Ready State */}
      {!summaryData && !isLoading && !error && (
        <div className="mt-6 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-mono-tabular text-[var(--accent-lapis)]">
              12 Kapitel · 15 Fallbeispiele · 22 Primärquellen
            </p>
            <h3 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
              Den gesamten Vortrag in fünf Kernthesen verdichten
            </h3>
            <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
              Erstellen Sie eine strukturierte KI-Zusammenfassung des
              vollständigen Vortragsmanuskripts von Andy René Schloeffel –
              unterteilt in fünf zentrale Thesen zur Demokratisierung,
              Verantwortung und menschlichen Mitgestaltung von KI.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void generateSummary(false)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Jetzt generieren</span>
          </button>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="mt-6 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-8 flex flex-col items-center justify-center text-center gap-3">
          <Loader2
            className="w-6 h-6 text-[var(--accent-lapis)] animate-spin"
            aria-hidden="true"
          />
          <p className="font-display text-base font-semibold text-[var(--ink-primary)]">
            Vortragsmanuskript wird ausgewertet…
          </p>
          <p className="text-xs text-[var(--ink-secondary)] max-w-md">
            Die fünf Kernthesen zur KI-Demokratisierung und das Gesamtfazit
            werden aus allen zwölf Abschnitten abgeleitet.
          </p>
        </div>
      )}

      {/* Error State */}
      {error && !isLoading && (
        <div className="mt-6 border border-[var(--accent-bronze)] bg-[var(--bg-elevated)] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle
              className="w-5 h-5 text-[var(--accent-bronze)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                Zusammenfassung konnte nicht geladen werden
              </p>
              <p className="text-xs text-[var(--ink-secondary)] mt-1">
                {error}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void generateSummary(false)}
            className="px-3.5 py-2 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Erneut versuchen
          </button>
        </div>
      )}

      {/* Generated Summary View */}
      {summaryData && !isLoading && (
        <div className="mt-4 space-y-4">
          {/* Overall Executive Summary */}
          <div className="border border-[var(--accent-lapis)]/45 bg-[var(--bg-elevated)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[11px] font-mono-tabular text-[var(--accent-lapis)]">
                <span>Gesamtfazit</span>
                {summaryData.generatedAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[var(--ink-muted)]">
                      Stand: {summaryData.generatedAt} Uhr
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-[var(--ink-primary)]">
                {summaryData.overallSummary}
              </p>
            </div>

            {/* Thesis quick focus buttons */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedThesisIdx(null)}
                className={`px-2.5 py-1 text-xs font-mono-tabular border transition-colors cursor-pointer whitespace-nowrap ${
                  selectedThesisIdx === null
                    ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-bold"
                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                }`}
              >
                Alle 5
              </button>
              {summaryData.theses.map((t, idx) => (
                <button
                  key={t.number + idx}
                  type="button"
                  onClick={() => setSelectedThesisIdx(idx)}
                  className={`px-2 py-1 text-xs font-mono-tabular border transition-colors cursor-pointer ${
                    selectedThesisIdx === idx
                      ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-bold"
                      : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {t.number}
                </button>
              ))}
            </div>
          </div>

          {/* Either 5-column overview grid OR focused single thesis card */}
          {selectedThesisIdx === null ? (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {summaryData.theses.map((thesis, idx) => {
                const targetSectionId = VALID_SECTION_IDS.has(thesis.sectionId)
                  ? thesis.sectionId
                  : "demokratisierung";
                return (
                  <article
                    key={thesis.number + idx}
                    className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 flex flex-col justify-between hover:border-[var(--accent-lapis)]/60 transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-mono-tabular text-xs font-bold text-[var(--accent-lapis)]">
                          These {thesis.number}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedThesisIdx(idx)}
                          className="text-[11px] font-mono-tabular text-[var(--ink-muted)] hover:text-[var(--accent-lapis)] cursor-pointer"
                        >
                          Fokus
                        </button>
                      </div>

                      <h3 className="font-display text-sm font-semibold text-[var(--ink-primary)] leading-snug mb-2">
                        {thesis.title}
                      </h3>

                      <p className="text-xs leading-relaxed text-[var(--ink-secondary)] mb-3">
                        {thesis.summary}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-2">
                      <p className="text-[11px] italic text-[var(--ink-primary)] leading-snug">
                        „{thesis.keyTakeaway}“
                      </p>
                      <button
                        type="button"
                        onClick={() => onJumpToSection(targetSectionId)}
                        className="inline-flex items-center gap-1 text-[11px] font-mono-tabular text-[var(--accent-lapis)] hover:underline underline-offset-4 cursor-pointer"
                      >
                        <span className="truncate">{thesis.sectionLabel}</span>
                        <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            (() => {
              const thesis = summaryData.theses[selectedThesisIdx];
              if (!thesis) return null;
              const targetSectionId = VALID_SECTION_IDS.has(thesis.sectionId)
                ? thesis.sectionId
                : "demokratisierung";
              return (
                <article className="border border-[var(--accent-lapis)] bg-[var(--bg-surface)] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
                    <div className="flex items-center gap-2 text-xs font-mono-tabular">
                      <span className="text-[var(--accent-lapis)] font-bold">
                        Kernthese {thesis.number} / 05
                      </span>
                      <span aria-hidden="true" className="text-[var(--ink-muted)]">
                        ·
                      </span>
                      <span className="text-[var(--ink-muted)]">
                        Bezug: {thesis.sectionLabel}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedThesisIdx(null)}
                      className="text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                    >
                      Zurück zur 5er-Übersicht
                    </button>
                  </div>

                  <h3 className="font-display text-xl sm:text-2xl font-semibold text-[var(--ink-primary)]">
                    {thesis.title}
                  </h3>

                  <p className="text-sm sm:text-base leading-relaxed text-[var(--ink-secondary)] max-w-3xl">
                    {thesis.summary}
                  </p>

                  <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-4">
                    <p className="font-display italic text-sm sm:text-base text-[var(--accent-lapis)]">
                      „{thesis.keyTakeaway}“
                    </p>
                    <button
                      type="button"
                      onClick={() => onJumpToSection(targetSectionId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>Im Vortragskapitel lesen</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })()
          )}
        </div>
      )}
    </section>
  );
}
