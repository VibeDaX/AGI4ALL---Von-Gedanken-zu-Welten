import { Keyboard, X } from "lucide-react";

interface ShortcutItem {
  keys: string[];
  description: string;
}

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const WEBSITE_SHORTCUTS: ShortcutItem[] = [
  { keys: ["1", "–", "5"], description: "Zwischen Haupttabs wechseln (Übersicht bis Wissen)" },
  { keys: ["←", "→"], description: "Kapitel, Vortragsseite oder Fallbeispiel blättern" },
  { keys: ["J", "/", "K"], description: "Nächste bzw. vorherige Seite oder Fallbeispiel" },
  { keys: ["P"], description: "Audio-Vorlesung starten oder pausieren" },
  { keys: ["/"], description: "Vortragssuche in der Kopfzeile fokussieren" },
  { keys: ["S"], description: "Sprachsteuerung (Navigation per Mikrofon) an/aus" },
  { keys: ["D"], description: "Farbschema wechseln (Dark / Light)" },
  { keys: ["?", "/", "H"], description: "Diese Tastaturkürzel-Übersicht öffnen" },
  { keys: ["Esc"], description: "Offenes Fenster oder Eingabe schließen" },
];

const ASSISTANT_SHORTCUTS: ShortcutItem[] = [
  { keys: ["A", "oder", "Alt+A"], description: "Vortrags-Assistent öffnen oder schließen" },
  { keys: ["V", "oder", "Alt+M"], description: "Spracheingabe (STT-Diktat) starten / übernehmen" },
  { keys: ["L", "oder", "Alt+L"], description: "Liveunterhaltung per Sprache starten / beenden" },
  { keys: ["M", "oder", "Alt+S"], description: "Mikrofon während der Liveunterhaltung stummschalten" },
  { keys: ["Alt+1", "Alt+2"], description: "Zwischen Text & Diktat und Liveunterhaltung wechseln" },
  { keys: ["Alt+R"], description: "Unterhaltung im Assistenten zurücksetzen" },
];

function ShortcutRow({ item }: { item: ShortcutItem }) {
  return (
    <div className="py-2.5 border-b border-[var(--border-hairline)] last:border-b-0 flex items-center justify-between gap-4">
      <span className="text-xs sm:text-[13px] text-[var(--ink-secondary)]">
        {item.description}
      </span>
      <div className="flex items-center gap-1 shrink-0">
        {item.keys.map((key, idx) =>
          key === "–" || key === "/" || key === "oder" ? (
            <span
              key={`${key}-${idx}`}
              className="text-[11px] text-[var(--ink-muted)] px-0.5"
            >
              {key}
            </span>
          ) : (
            <kbd
              key={`${key}-${idx}`}
              className="px-2 py-0.5 text-[11px] font-mono-tabular font-semibold border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] whitespace-nowrap"
            >
              {key}
            </kbd>
          )
        )}
      </div>
    </div>
  );
}

export function KeyboardShortcutsModal({
  isOpen,
  onClose,
}: KeyboardShortcutsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[86dvh] flex flex-col border border-[var(--accent-lapis)] bg-[var(--bg-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Keyboard
              className="w-4 h-4 text-[var(--accent-lapis)] shrink-0"
              aria-hidden="true"
            />
            <h2
              id="shortcuts-modal-title"
              className="font-display text-base sm:text-lg font-semibold text-[var(--ink-primary)] truncate"
            >
              Tastaturkürzel für Website & Assistent
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tastaturkürzel schließen"
            className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-6">
          <section>
            <h3 className="text-[11px] font-mono-tabular uppercase tracking-wider text-[var(--accent-lapis)] mb-2">
              Webseitensteuerung
            </h3>
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-1">
              {WEBSITE_SHORTCUTS.map((item, idx) => (
                <ShortcutRow key={idx} item={item} />
              ))}
            </div>
          </section>

          <section>
            <h3 className="text-[11px] font-mono-tabular uppercase tracking-wider text-[var(--accent-lapis)] mb-2">
              Vortrags-Assistent (Text, STT & Liveunterhaltung)
            </h3>
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-1">
              {ASSISTANT_SHORTCUTS.map((item, idx) => (
                <ShortcutRow key={idx} item={item} />
              ))}
            </div>
          </section>

          <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
            Hinweis: Einzeltasten wirken außerhalb von Textfeldern. Tastenkürzel mit{" "}
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono-tabular border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]">
              Alt
            </kbd>{" "}
            funktionieren jederzeit – auch während der Eingabe im Assistenten.
          </p>
        </div>
      </div>
    </div>
  );
}
