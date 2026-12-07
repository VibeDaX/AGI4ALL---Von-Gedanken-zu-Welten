import { Check, Mic, X } from "lucide-react";
import { VoiceCommandHistoryItem } from "../hooks/useVoiceControl";

interface VoiceCommandFeedbackPanelProps {
  isListening: boolean;
  history: VoiceCommandHistoryItem[];
  isAudioDockOpen: boolean;
  onClear: () => void;
}

export function VoiceCommandFeedbackPanel({
  isListening,
  history,
  isAudioDockOpen,
  onClear,
}: VoiceCommandFeedbackPanelProps) {
  if (!isListening && history.length === 0) {
    return null;
  }

  const bottomOffsetClass = isAudioDockOpen ? "bottom-20" : "bottom-5";

  return (
    <aside
      aria-label="Verlauf erkannter Sprachbefehle"
      aria-live="polite"
      className={`fixed left-4 sm:left-6 ${bottomOffsetClass} z-30 w-[min(320px,calc(100vw-11.5rem))] sm:w-[320px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-sm shadow-lg transition-all`}
    >
      <div className="px-3 py-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Mic
            className={`w-3 h-3 shrink-0 ${
              isListening
                ? "text-[var(--accent-lapis)] animate-pulse"
                : "text-[var(--ink-muted)]"
            }`}
            aria-hidden="true"
          />
          <span className="text-[11px] font-mono-tabular uppercase tracking-wider text-[var(--ink-secondary)] truncate">
            {isListening ? "Sprachsteuerung · Verlauf" : "Letzte Sprachbefehle"}
          </span>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Sprachbefehl-Verlauf ausblenden"
            title="Verlauf leeren"
            className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3 h-3" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="px-3 py-2 space-y-1.5">
        {history.length === 0 ? (
          <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
            Bereit. Sagen Sie z. B. „Tab Analyse“, „Kapitel 4“ oder „Weiter“.
          </p>
        ) : (
          history.map((item, idx) => (
            <div
              key={item.id}
              className={`flex items-start justify-between gap-2 text-[11px] leading-snug ${
                idx === 0
                  ? "border-l-2 border-[var(--accent-lapis)] pl-2 text-[var(--ink-primary)]"
                  : idx === 1
                    ? "pl-2.5 text-[var(--ink-secondary)]"
                    : "pl-2.5 text-[var(--ink-muted)]"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 min-w-0">
                  {idx === 0 && (
                    <Check
                      className="w-3 h-3 text-[var(--accent-lapis)] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="font-medium truncate">{item.action}</span>
                </div>
                <p className="text-[10px] text-[var(--ink-muted)] truncate">
                  „{item.spoken}“
                </p>
              </div>
              <span className="text-[10px] font-mono-tabular text-[var(--ink-muted)] shrink-0">
                {item.timestamp}
              </span>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
