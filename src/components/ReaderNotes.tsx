import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Plus, Trash2 } from "lucide-react";
import { LECTURE_SECTIONS } from "../data/lectureData";

interface NoteEntry {
  id: string;
  sectionTitle: string;
  text: string;
  createdAt: string;
}

const STORAGE_KEY = "agi4all-reader-notes-v1";
const NOTES_PER_PAGE = 2;

export function ReaderNotes() {
  const [notes, setNotes] = useState<NoteEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as NoteEntry[]) : [];
    } catch {
      return [];
    }
  });
  const [sectionTitle, setSectionTitle] = useState<string>(
    LECTURE_SECTIONS[0].shortTitle
  );
  const [draft, setDraft] = useState<string>("");
  const [page, setPage] = useState<number>(0);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // Ignore storage quota errors
    }
  }, [notes]);

  const totalPages = Math.max(1, Math.ceil(notes.length / NOTES_PER_PAGE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleNotes = notes.slice(
    safePage * NOTES_PER_PAGE,
    (safePage + 1) * NOTES_PER_PAGE
  );

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    const entry: NoteEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sectionTitle,
      text: cleaned,
      createdAt: new Date().toLocaleDateString("de-DE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }),
    };
    setNotes((prev) => [entry, ...prev]);
    setDraft("");
    setPage(0);
  };

  const handleDelete = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const handleExport = () => {
    const content = notes
      .map((n) => `[${n.createdAt}] Kapitel: ${n.sectionTitle}\n${n.text}\n`)
      .join("\n---\n\n");
    const blob = new Blob(
      [
        `AGI4ALL – Eigene Gedanken und Fragen zum Vortrag\n================================================\n\n${content}`,
      ],
      { type: "text/plain;charset=utf-8" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agi4all-notizen.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section id="notizen" className="min-h-full flex flex-col justify-center py-2">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5">
          <p className="text-xs text-[var(--ink-muted)] font-mono-tabular mb-1.5">
            Persönliches Notizbuch · Lokal gespeichert
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] leading-tight">
            Eigene Gedanken und Fragen festhalten
          </h2>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-[var(--ink-secondary)]">
            Dieser Vortrag versteht sich als Einladung zum Mitdenken, Mitlernen
            und Mitgestalten. Halten Sie hier Ihre Beobachtungen, kritischen
            Rückfragen oder Ideen fest – gespeichert nur in Ihrem Browser.
          </p>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <form
            onSubmit={handleAddNote}
            className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label
                htmlFor="note-section-select"
                className="text-xs font-medium text-[var(--ink-secondary)]"
              >
                Bezug zum Abschnitt
              </label>
              <select
                id="note-section-select"
                value={sectionTitle}
                onChange={(e) => setSectionTitle(e.target.value)}
                className="px-3 py-1.5 text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
              >
                {LECTURE_SECTIONS.map((s) => (
                  <option key={s.id} value={s.shortTitle}>
                    {s.index}. {s.shortTitle}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="note-textarea" className="sr-only">
                Eigene Notiz oder Frage
              </label>
              <textarea
                id="note-textarea"
                rows={2}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Welche Frage stellt sich Ihnen zu Zugang, Beteiligung oder Mitbestimmung?"
                className="w-full p-3 text-sm leading-relaxed border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                disabled={!draft.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] disabled:opacity-45 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Notiz speichern</span>
              </button>

              {notes.length > 0 && (
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Als Textdatei exportieren ({notes.length})</span>
                </button>
              )}
            </div>
          </form>

          {notes.length > 0 ? (
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
              <ul className="divide-y divide-[var(--border-hairline)]">
                {visibleNotes.map((note) => (
                  <li
                    key={note.id}
                    className="p-4 flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)] font-mono-tabular mb-1">
                        <span>{note.sectionTitle}</span>
                        <span aria-hidden="true">·</span>
                        <span>{note.createdAt}</span>
                      </div>
                      <p className="text-sm leading-relaxed text-[var(--ink-primary)] line-clamp-2">
                        {note.text}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(note.id)}
                      aria-label="Notiz löschen"
                      className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--accent-bronze)] transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
              {totalPages > 1 && (
                <div className="px-4 py-2 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs font-mono-tabular text-[var(--ink-muted)]">
                  <span>
                    Seite {safePage + 1} / {totalPages}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                      disabled={safePage === 0}
                      aria-label="Vorherige Notizen"
                      className="p-1 border border-[var(--border-hairline)] disabled:opacity-35 hover:border-[var(--accent-lapis)] cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPage((p) => Math.min(totalPages - 1, p + 1))
                      }
                      disabled={safePage >= totalPages - 1}
                      aria-label="Nächste Notizen"
                      className="p-1 border border-[var(--border-hairline)] disabled:opacity-35 hover:border-[var(--accent-lapis)] cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-[var(--ink-muted)]">
              Noch keine eigenen Notizen gespeichert.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
