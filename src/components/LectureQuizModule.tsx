import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import {
  getSectionPlainText,
  LECTURE_SECTIONS,
} from "../data/lectureData";

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  sectionId: string;
  sectionLabel: string;
}

interface LectureQuizModuleProps {
  onJumpToSection: (sectionId: string) => void;
}

const VALID_SECTION_IDS = new Set(LECTURE_SECTIONS.map((s) => s.id));

export function LectureQuizModule({
  onJumpToSection,
}: LectureQuizModuleProps) {
  const [selectedScope, setSelectedScope] = useState<string>("all");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [topicLabel, setTopicLabel] = useState<string>("Gesamter Vortrag");
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const buildScopePayload = () => {
    if (selectedScope === "all") {
      return {
        label: "Gesamter Vortrag (alle 12 Kapitel)",
        sourceText: LECTURE_SECTIONS.map((s) => getSectionPlainText(s)).join(
          "\n\n"
        ),
      };
    }
    const sec =
      LECTURE_SECTIONS.find((s) => s.id === selectedScope) ??
      LECTURE_SECTIONS[0];
    return {
      label: `Kapitel ${sec.index}: ${sec.shortTitle}`,
      sourceText: getSectionPlainText(sec),
    };
  };

  const startQuiz = async (forceRefresh = false) => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);

    const { label, sourceText } = buildScopePayload();

    try {
      const response = await fetch("/api/lecture/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicLabel: label,
          sourceText,
          forceRefresh,
        }),
      });

      const payload = (await response.json()) as {
        topicLabel?: string;
        questions?: QuizQuestion[];
        error?: string;
      };

      if (!response.ok || !Array.isArray(payload.questions)) {
        throw new Error(
          payload.error || "Das Verständnis-Quiz konnte nicht erstellt werden."
        );
      }

      setTopicLabel(payload.topicLabel || label);
      setQuestions(payload.questions);
      setCurrentIdx(0);
      setSelectedOption(null);
      setAnswers({});
      setIsCompleted(false);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unbekannter Fehler bei der Quiz-Erstellung.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectOption = (optionIdx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(optionIdx);
    setAnswers((prev) => ({ ...prev, [currentIdx]: optionIdx }));
  };

  const handleNext = () => {
    if (currentIdx < questions.length - 1) {
      const next = currentIdx + 1;
      setCurrentIdx(next);
      setSelectedOption(answers[next] ?? null);
    } else {
      setIsCompleted(true);
    }
  };

  const scoreCount = questions.reduce(
    (acc, q, idx) => (answers[idx] === q.correctIndex ? acc + 1 : acc),
    0
  );

  const currentQuestion = questions[currentIdx];

  return (
    <section
      id="wissen-pruefen"
      className="min-h-full flex flex-col justify-center py-2"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border-hairline)]">
        <div>
          <p className="text-xs font-mono-tabular text-[var(--accent-lapis)] mb-1">
            Interaktives Verständnis-Quiz
          </p>
          <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
            Wissen prüfen zur KI-Demokratisierung
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedScope}
            onChange={(e) => setSelectedScope(e.target.value)}
            aria-label="Kapitel-Auswahl für Quiz"
            disabled={isLoading}
            className="px-3 py-1.5 text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] cursor-pointer max-w-[240px]"
          >
            <option value="all">Gesamter Vortrag (alle Kapitel)</option>
            {LECTURE_SECTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.index}. {s.shortTitle}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void startQuiz(questions.length > 0)}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : questions.length > 0 ? (
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {isLoading
                ? "Erzeuge Fragen…"
                : questions.length > 0
                  ? "Neue Fragen"
                  : "Quiz starten"}
            </span>
          </button>
        </div>
      </div>

      {/* Empty Initial State */}
      {questions.length === 0 && !isLoading && !error && (
        <div className="mt-6 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-mono-tabular text-[var(--accent-lapis)]">
              4 Multiple-Choice-Fragen · Direktes Feedback
            </p>
            <h3 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
              Verständnis zu Leitgedanken & Fallbeispielen testen
            </h3>
            <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
              Wählen Sie oben entweder den gesamten Vortrag oder ein einzelnes
              Kapitel und testen Sie Ihr Wissen zu Zugang, Beteiligung,
              Mitbestimmung und den dokumentierten Praxisfällen.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void startQuiz(false)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" aria-hidden="true" />
            <span>Quiz jetzt starten</span>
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
            Multiple-Choice-Fragen werden generiert…
          </p>
          <p className="text-xs text-[var(--ink-secondary)]">
            Grundlage: {buildScopePayload().label}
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
                Quizfragen konnten nicht geladen werden
              </p>
              <p className="text-xs text-[var(--ink-secondary)] mt-1">
                {error}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void startQuiz(false)}
            className="px-3.5 py-2 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Erneut versuchen
          </button>
        </div>
      )}

      {/* Active Question View */}
      {questions.length > 0 && !isCompleted && !isLoading && currentQuestion && (
        <div className="mt-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)] text-xs font-mono-tabular">
            <span className="text-[var(--accent-lapis)] font-bold">
              Frage {currentIdx + 1} / {questions.length} · {topicLabel}
            </span>
            <span className="text-[var(--ink-muted)]">
              Punkte: {scoreCount} / {questions.length}
            </span>
          </div>

          <h3 className="font-display text-lg sm:text-xl font-semibold text-[var(--ink-primary)] leading-snug">
            {currentQuestion.question}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {currentQuestion.options.map((opt, idx) => {
              const isAnswered = selectedOption !== null;
              const isSelected = selectedOption === idx;
              const isCorrect = idx === currentQuestion.correctIndex;
              const letter = String.fromCharCode(65 + idx);

              let styleClass =
                "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)]";
              if (isAnswered) {
                if (isCorrect) {
                  styleClass =
                    "border-[var(--accent-lapis)] bg-[var(--accent-lapis)]/15 text-[var(--ink-primary)]";
                } else if (isSelected) {
                  styleClass =
                    "border-[var(--accent-bronze)] bg-[var(--accent-bronze)]/15 text-[var(--ink-primary)]";
                } else {
                  styleClass =
                    "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-muted)] opacity-60";
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleSelectOption(idx)}
                  className={`p-3.5 border text-left text-xs sm:text-sm leading-relaxed flex items-start justify-between gap-3 transition-colors ${
                    isAnswered ? "cursor-default" : "cursor-pointer"
                  } ${styleClass}`}
                >
                  <span>
                    <span className="font-mono-tabular text-[var(--accent-lapis)] font-bold mr-2">
                      {letter}.
                    </span>
                    {opt}
                  </span>
                  {isAnswered && isCorrect && (
                    <CheckCircle2
                      className="w-4 h-4 text-[var(--accent-lapis)] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  {isAnswered && isSelected && !isCorrect && (
                    <XCircle
                      className="w-4 h-4 text-[var(--accent-bronze)] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {selectedOption !== null && (
            <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <p className="text-xs font-mono-tabular text-[var(--accent-lapis)]">
                  {selectedOption === currentQuestion.correctIndex
                    ? "Richtig beantwortet"
                    : "Hinweis zur richtigen Antwort"}
                </p>
                <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
                  {currentQuestion.explanation}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onJumpToSection(
                      VALID_SECTION_IDS.has(currentQuestion.sectionId)
                        ? currentQuestion.sectionId
                        : "demokratisierung"
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Nachlesen</span>
                </button>

                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] cursor-pointer whitespace-nowrap"
                >
                  <span>
                    {currentIdx < questions.length - 1
                      ? "Nächste Frage"
                      : "Ergebnis anzeigen"}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Result Summary View */}
      {isCompleted && !isLoading && questions.length > 0 && (
        <div className="mt-5 border border-[var(--accent-lapis)] bg-[var(--bg-elevated)] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[var(--accent-lapis)]">
              <Award className="w-4 h-4" aria-hidden="true" />
              <span>Auswertung · {topicLabel}</span>
            </div>
            <h3 className="font-display text-2xl font-semibold text-[var(--ink-primary)] tabular-nums">
              {scoreCount} von {questions.length} Fragen richtig beantwortet
            </h3>
            <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
              {scoreCount === questions.length
                ? "Ausgezeichnet: Sie haben die Kernaussagen zur Demokratisierung von KI und den Fallbeispielen vollständig durchdrungen."
                : scoreCount >= 2
                  ? "Solides Verständnis: Die zentralen Leitlinien von AGI4ALL sitzen – einzelne Fallstudien oder Kapitel lassen sich direkt vertiefen."
                  : "Ein guter Einstieg: Nutzen Sie die Kapitelnavigation im Tab ‚Vortrag‘, um die Argumentation und Fallbeispiele in Ruhe nachzulesen."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCurrentIdx(0);
                setSelectedOption(null);
                setAnswers({});
                setIsCompleted(false);
              }}
              className="px-3.5 py-2 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] cursor-pointer whitespace-nowrap"
            >
              Runde wiederholen
            </button>
            <button
              type="button"
              onClick={() => void startQuiz(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Neue Fragen generieren</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
