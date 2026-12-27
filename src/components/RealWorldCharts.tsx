import { useMemo, useState } from "react";
import { ArrowRight, BarChart3, Scale, Users } from "lucide-react";
import {
  getChapterRealInsight,
  PARTICIPATION_BENCHMARKS,
  REAL_CASE_METRICS,
  REGULATORY_COMPARISONS,
} from "../data/realWorldData";
import { LECTURE_SECTIONS } from "../data/lectureData";

interface CaseComparisonChartProps {
  selectedCaseId?: string;
  onSelectCase?: (caseId: string, sectionId: string) => void;
  compact?: boolean;
}

export function CaseComparisonChart({
  selectedCaseId,
  onSelectCase,
  compact = false,
}: CaseComparisonChartProps) {
  const [metricView, setMetricView] = useState<"cycle" | "tier">("cycle");

  const maxCycleLog = Math.log10(1620 + 1);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-[var(--accent-lapis)]">
            <BarChart3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Reale Fallstudien · 2020–2026</span>
          </div>
          {!compact && (
            <h3 className="font-display text-lg font-semibold text-[var(--ink-primary)] mt-0.5">
              Dokumentierte Reaktionszeiten & Vorfallfolgen
            </h3>
          )}
        </div>

        <div className="flex items-center gap-1 p-0.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
          <button
            type="button"
            onClick={() => setMetricView("cycle")}
            className={`px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              metricView === "cycle"
                ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            Aufklärungsdauer
          </button>
          <button
            type="button"
            onClick={() => setMetricView("tier")}
            className={`px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              metricView === "tier"
                ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            Autonomiegrad
          </button>
        </div>
      </div>

      <div
        className={`space-y-2 ${
          !compact ? "max-h-[340px] overflow-y-auto pr-1" : ""
        }`}
      >
        {(compact ? REAL_CASE_METRICS.slice(0, 5) : REAL_CASE_METRICS).map((item) => {
          const isSelected = selectedCaseId === item.caseId;
          const pct =
            metricView === "cycle"
              ? Math.max(
                  10,
                  Math.round(
                    (Math.log10(item.responseCycleDays + 1) / maxCycleLog) * 100
                  )
                )
              : Math.round((item.autonomyTier / 3) * 100);

          const rightValue =
            metricView === "cycle"
              ? item.responseCycleLabel.split(" (")[0]
              : `Stufe ${item.autonomyTier}/3 · ${item.primaryMetricValue}`;

          return (
            <button
              key={item.caseId}
              type="button"
              onClick={() => onSelectCase?.(item.caseId, item.sectionId)}
              className={`w-full text-left p-2.5 border transition-colors cursor-pointer ${
                isSelected
                  ? "border-[var(--accent-lapis)] bg-[var(--bg-surface)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-elevated)]/70 hover:border-[var(--accent-lapis)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs mb-1">
                <span className="font-medium text-[var(--ink-primary)] truncate">
                  <span className="font-mono-tabular text-[var(--accent-lapis)] mr-1.5">
                    {item.year}
                  </span>
                  {item.shortTitle}
                </span>
                <span className="font-mono-tabular text-[11px] text-[var(--ink-secondary)] shrink-0 tabular-nums">
                  {rightValue}
                </span>
              </div>

              <div className="h-2 bg-[var(--bg-canvas)] overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${pct}%`,
                    backgroundColor:
                      item.category === "agentic"
                        ? "var(--accent-bronze)"
                        : "var(--accent-lapis)",
                  }}
                />
              </div>

              <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
                <span className="truncate">{item.primaryMetricValue} — {item.categoryLabel}</span>
                <span className="font-mono-tabular shrink-0">{item.sourceLabel}</span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)] pt-1">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 inline-block bg-[var(--accent-lapis)]" />
            <span>Algorithmisch (2020–21)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 inline-block bg-[var(--accent-bronze)]" />
            <span>Autonome Agenten (2025–26)</span>
          </span>
        </div>
        {metricView === "cycle" && (
          <span className="font-mono-tabular">Log-Skala (1–1.620 Tage)</span>
        )}
      </div>
    </div>
  );
}

interface ParticipationAndRegulationChartProps {
  compact?: boolean;
}

export function ParticipationAndRegulationChart({
  compact = false,
}: ParticipationAndRegulationChartProps) {
  const [mode, setMode] = useState<"participation" | "regulation">(
    "participation"
  );
  const [regionIdx, setRegionIdx] = useState<number>(0);

  const benchmark = PARTICIPATION_BENCHMARKS[regionIdx];
  const maxFine = 35.0;

  // Donut stroke math (r = 38 => circumference ~ 238.76)
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const devStroke = (benchmark.developersPct / 100) * circumference;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-[var(--accent-lapis)]">
            {mode === "participation" ? (
              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {mode === "participation"
                ? "Zugangsvergleich · Realdaten"
                : "Sanktionsrahmen · Realdaten"}
            </span>
          </div>
          {!compact && (
            <h3 className="font-display text-lg font-semibold text-[var(--ink-primary)] mt-0.5">
              {mode === "participation"
                ? "Wer programmiert vs. Wen KI betrifft"
                : "Reales Bußgeld vs. EU AI Act Obergrenzen"}
            </h3>
          )}
        </div>

        <div className="flex items-center gap-1 p-0.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
          <button
            type="button"
            onClick={() => setMode("participation")}
            className={`px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === "participation"
                ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            Teilhabe-Lücke
          </button>
          <button
            type="button"
            onClick={() => setMode("regulation")}
            className={`px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === "regulation"
                ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            EU AI Act (€)
          </button>
        </div>
      </div>

      {mode === "participation" ? (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5">
            {PARTICIPATION_BENCHMARKS.map((b, idx) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setRegionIdx(idx)}
                className={`px-2.5 py-1 text-[11px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  regionIdx === idx
                    ? "border-[var(--accent-lapis)] bg-[var(--bg-surface)] text-[var(--accent-lapis)] font-semibold"
                    : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]"
                }`}
              >
                {b.scope}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5">
            <div className="relative w-24 h-24 shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="transparent"
                  stroke="var(--border-hairline)"
                  strokeWidth="12"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="transparent"
                  stroke="var(--accent-bronze)"
                  strokeWidth="12"
                  strokeDasharray={`${circumference - devStroke} ${circumference}`}
                  strokeDashoffset={-devStroke}
                />
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="transparent"
                  stroke="var(--accent-lapis)"
                  strokeWidth="14"
                  strokeDasharray={`${Math.max(4, devStroke)} ${circumference}`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="font-mono-tabular text-sm font-bold text-[var(--accent-lapis)] tabular-nums">
                  {benchmark.developersPct}%
                </span>
                <span className="text-[9px] text-[var(--ink-muted)]">Code</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[var(--ink-primary)]">
                  <span className="w-2.5 h-2.5 bg-[var(--accent-lapis)] shrink-0" />
                  <span>{benchmark.developersLabel}</span>
                </span>
                <span className="font-mono-tabular font-semibold text-[var(--accent-lapis)] tabular-nums">
                  {benchmark.developersValue} ({benchmark.developersPct}%)
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[var(--ink-primary)]">
                  <span className="w-2.5 h-2.5 bg-[var(--accent-bronze)] shrink-0" />
                  <span>{benchmark.nonDevelopersLabel}</span>
                </span>
                <span className="font-mono-tabular font-semibold text-[var(--ink-primary)] tabular-nums">
                  {benchmark.nonDevelopersValue} ({benchmark.nonDevelopersPct}%)
                </span>
              </div>

              <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)] pt-1.5 border-t border-[var(--border-hairline)]">
                {benchmark.takeaway}
              </p>
            </div>
          </div>

          <p className="text-[10px] font-mono-tabular text-[var(--ink-muted)]">
            Quelle: {benchmark.source}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {REGULATORY_COMPARISONS.map((item) => {
            const widthPct = Math.max(8, (item.amountMioEur / maxFine) * 100);
            return (
              <div
                key={item.id}
                className="p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[var(--ink-primary)] truncate">
                    {item.label}
                  </span>
                  <span className="font-mono-tabular font-bold text-[var(--accent-lapis)] shrink-0 tabular-nums">
                    {item.amountMioEur.toFixed(2).replace(".", ",")} Mio. €
                  </span>
                </div>
                <div className="h-2.5 bg-[var(--bg-canvas)] overflow-hidden">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: item.isActualFine
                        ? "var(--accent-bronze)"
                        : "var(--accent-lapis)",
                    }}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
                  <span className="truncate">
                    {item.percentCap ? `${item.percentCap} · ` : ""}
                    {item.context}
                  </span>
                  <span className="font-mono-tabular shrink-0">{item.source}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface ChapterContextChartProps {
  sectionId: string;
  onSelectCaseInLecture?: (sectionId: string) => void;
}

export function ChapterContextChart({
  sectionId,
  onSelectCaseInLecture,
}: ChapterContextChartProps) {
  const insight = useMemo(() => getChapterRealInsight(sectionId), [sectionId]);
  const currentSec =
    LECTURE_SECTIONS.find((s) => s.id === sectionId) ?? LECTURE_SECTIONS[0];
  const avgMinutes = useMemo(() => {
    const sum = LECTURE_SECTIONS.reduce((acc, s) => acc + s.readingMinutes, 0);
    return (sum / LECTURE_SECTIONS.length).toFixed(1);
  }, []);

  return (
    <div className="space-y-3 p-1">
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[var(--accent-lapis)]">
          <span>Kapitel-Kontext · Realdaten</span>
          <span className="tabular-nums">
            {currentSec.readingMinutes} Min. (Ø {avgMinutes})
          </span>
        </div>

        <h4 className="font-display text-sm font-semibold text-[var(--ink-primary)] leading-snug">
          {insight.headline}
        </h4>

        <div className="space-y-2 pt-1">
          {insight.comparisonPairs.map((pair) => (
            <div key={pair.label} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[var(--ink-secondary)] truncate">
                  {pair.label}
                </span>
                <span className="font-mono-tabular font-semibold text-[var(--ink-primary)] shrink-0 tabular-nums">
                  {pair.valueText}
                </span>
              </div>
              <div className="h-2 bg-[var(--bg-canvas)] overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.max(8, pair.ratioPct))}%`,
                    backgroundColor: pair.accent
                      ? "var(--accent-lapis)"
                      : "var(--accent-bronze)",
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)] pt-2 border-t border-[var(--border-hairline)]">
          {insight.summary}
        </p>
        <p className="text-[10px] font-mono-tabular text-[var(--ink-muted)]">
          Quelle: {insight.sourceNote}
        </p>
      </div>

      {onSelectCaseInLecture && (
        <button
          type="button"
          onClick={() => onSelectCaseInLecture(sectionId)}
          className="w-full inline-flex items-center justify-between px-3 py-2 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] transition-colors cursor-pointer"
        >
          <span>Alle Realdaten im Analyse-Dashboard vergleichen</span>
          <ArrowRight className="w-3.5 h-3.5 text-[var(--accent-lapis)]" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
