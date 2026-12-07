import { Fragment, useMemo, useState } from "react";
import { BookMarked, Search, X } from "lucide-react";
import { GLOSSARY_ENTRIES, GlossaryEntry } from "../data/glossaryData";

interface GlossaryPopoverTermProps {
  matchedText: string;
  entry: GlossaryEntry;
  isHighlighted?: boolean;
}

function GlossaryPopoverTerm({
  matchedText,
  entry,
  isHighlighted,
}: GlossaryPopoverTermProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    placeBelow: boolean;
  } | null>(null);

  const openPopover = (target: HTMLElement) => {
    const rect = target.getBoundingClientRect();
    const placeBelow = rect.top < 220;
    const clampedLeft = Math.min(
      window.innerWidth - 170,
      Math.max(170, rect.left + rect.width / 2)
    );
    setCoords({
      top: placeBelow ? rect.bottom + 8 : rect.top - 8,
      left: clampedLeft,
      placeBelow,
    });
    setOpen(true);
  };

  return (
    <span
      className="relative inline-block"
      onMouseEnter={(e) => openPopover(e.currentTarget)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          if (open) {
            setOpen(false);
          } else {
            openPopover(e.currentTarget);
          }
        }}
        onFocus={(e) => openPopover(e.currentTarget)}
        onBlur={() => setOpen(false)}
        aria-expanded={open}
        className={`inline text-left font-inherit underline decoration-dotted decoration-[var(--accent-lapis)] underline-offset-4 hover:text-[var(--accent-lapis)] transition-colors cursor-help ${
          isHighlighted
            ? "bg-[var(--accent-lapis)]/20 text-[var(--ink-primary)] px-0.5"
            : ""
        }`}
      >
        {matchedText}
      </button>

      {open && coords && (
        <span
          role="tooltip"
          style={{
            position: "fixed",
            left: `${coords.left}px`,
            top: `${coords.top}px`,
            transform: coords.placeBelow
              ? "translate(-50%, 0)"
              : "translate(-50%, -100%)",
          }}
          className="w-72 sm:w-80 z-50 border border-[var(--accent-lapis)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] p-4 shadow-2xl text-left block pointer-events-none"
        >
          <span className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular text-[var(--accent-lapis)] mb-1">
            <span>{entry.category}</span>
            <span>Glossar</span>
          </span>
          <span className="block font-display text-sm font-semibold text-[var(--ink-primary)] mb-1.5">
            {entry.term}
          </span>
          <span className="block text-xs leading-relaxed text-[var(--ink-secondary)] mb-2">
            {entry.definition}
          </span>
          <span className="block text-[11px] leading-relaxed text-[var(--ink-muted)] pt-2 border-t border-[var(--border-hairline)]">
            {entry.lectureContext}
          </span>
        </span>
      )}
    </span>
  );
}

interface GlossaryAnnotatedTextProps {
  text: string;
  highlightKeyword?: string | null;
}

const ALL_PATTERNS: { pattern: string; entry: GlossaryEntry }[] = GLOSSARY_ENTRIES.flatMap(
  (entry) => entry.patterns.map((pattern) => ({ pattern, entry }))
).sort((a, b) => b.pattern.length - a.pattern.length);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function GlossaryAnnotatedText({
  text,
  highlightKeyword,
}: GlossaryAnnotatedTextProps) {
  const parts = useMemo(() => {
    const patternStrings = ALL_PATTERNS.map((p) => escapeRegex(p.pattern));
    if (highlightKeyword && highlightKeyword.trim().length >= 2) {
      patternStrings.unshift(escapeRegex(highlightKeyword.trim()));
    }

    const regex = new RegExp(`(${patternStrings.join("|")})`, "gi");
    const tokens = text.split(regex);
    const seenTermsInParagraph = new Set<string>();

    return tokens.map((token, idx) => {
      if (!token) return null;

      const lower = token.toLowerCase();
      const isSearchHighlight =
        Boolean(highlightKeyword) &&
        lower.includes(highlightKeyword!.trim().toLowerCase());

      const glossaryMatch = ALL_PATTERNS.find(
        (p) => p.pattern.toLowerCase() === lower
      );

      if (glossaryMatch && !seenTermsInParagraph.has(glossaryMatch.entry.term)) {
        seenTermsInParagraph.add(glossaryMatch.entry.term);
        return (
          <GlossaryPopoverTerm
            key={`${idx}-${token}`}
            matchedText={token}
            entry={glossaryMatch.entry}
            isHighlighted={isSearchHighlight}
          />
        );
      }

      if (isSearchHighlight) {
        return (
          <mark
            key={`${idx}-${token}`}
            className="bg-[var(--accent-lapis)]/25 text-[var(--ink-primary)] px-0.5 underline decoration-[var(--accent-lapis)] underline-offset-2"
          >
            {token}
          </mark>
        );
      }

      return <Fragment key={`${idx}-${token}`}>{token}</Fragment>;
    });
  }, [text, highlightKeyword]);

  return <>{parts}</>;
}

export function GlossaryWidget() {
  const [filter, setFilter] = useState("");
  const [selectedTerm, setSelectedTerm] = useState<GlossaryEntry>(
    GLOSSARY_ENTRIES[0]
  );

  const filteredEntries = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return GLOSSARY_ENTRIES;
    return GLOSSARY_ENTRIES.filter(
      (e) =>
        e.term.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.definition.toLowerCase().includes(q)
    );
  }, [filter]);

  return (
    <section
      id="glossar"
      className="min-h-full flex flex-col justify-center py-2"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[var(--border-hairline)]">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono-tabular text-[var(--accent-lapis)] mb-1">
            <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Wissensbestand · {GLOSSARY_ENTRIES.length} Fachbegriffe</span>
          </div>
          <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
            Interaktives Glossar zum Vortrag
          </h2>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
          <Search
            className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0"
            aria-hidden="true"
          />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Begriff filtern..."
            aria-label="Glossar durchsuchen"
            className="bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none w-44"
          />
          {filter && (
            <button
              type="button"
              onClick={() => setFilter("")}
              aria-label="Glossarfilter zurücksetzen"
              className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 flex flex-wrap gap-1.5 content-start">
          {filteredEntries.map((entry) => {
            const isSelected = selectedTerm.term === entry.term;
            return (
              <button
                key={entry.term}
                type="button"
                onClick={() => setSelectedTerm(entry)}
                className={`px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer text-left whitespace-nowrap ${
                  isSelected
                    ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                    : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)]"
                }`}
              >
                {entry.term}
              </button>
            );
          })}
          {filteredEntries.length === 0 && (
            <p className="text-xs text-[var(--ink-muted)]">
              Keine passenden Begriffe im Wissensbestand gefunden.
            </p>
          )}
        </div>

        <div className="lg:col-span-7 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-3 mb-4 text-xs font-mono-tabular">
              <span className="text-[var(--accent-lapis)]">
                {selectedTerm.category}
              </span>
              <span className="text-[var(--ink-muted)]">
                Eintrag aus Wissensbestand
              </span>
            </div>
            <h3 className="font-display text-2xl font-semibold text-[var(--ink-primary)] mb-3">
              {selectedTerm.term}
            </h3>
            <p className="text-sm sm:text-base leading-relaxed text-[var(--ink-primary)] mb-4">
              {selectedTerm.definition}
            </p>
          </div>
          <div className="pt-4 border-t border-[var(--border-hairline)]">
            <p className="text-xs font-medium text-[var(--ink-muted)] mb-1">
              Einordnung im Vortrag
            </p>
            <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
              {selectedTerm.lectureContext}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
