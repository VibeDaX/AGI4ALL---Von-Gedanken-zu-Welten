import { ArrowUpRight, Loader2, Pause, Volume2 } from "lucide-react";
import { CaseStudy } from "../data/lectureData";

interface CaseStudyCardProps {
  study: CaseStudy;
  isActiveAudio: boolean;
  isAudioLoading: boolean;
  isAudioPlaying: boolean;
  onListen: (study: CaseStudy) => void;
  compact?: boolean;
}

export function CaseStudyCard({
  study,
  isActiveAudio,
  isAudioLoading,
  isAudioPlaying,
  onListen,
  compact = false,
}: CaseStudyCardProps) {
  return (
    <article
      id={`case-${study.id}`}
      className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)] font-mono-tabular mb-2">
            <span>{study.number}</span>
            <span aria-hidden="true">·</span>
            <span>{study.categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{study.contextMeta}</span>
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-[var(--ink-primary)] leading-snug">
            {study.title}
          </h3>
        </div>

        <button
          type="button"
          onClick={() => onListen(study)}
          disabled={isActiveAudio && isAudioLoading}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] hover:text-[var(--accent-lapis)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isActiveAudio && isAudioLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : isActiveAudio && isAudioPlaying ? (
            <Pause className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>
            {isActiveAudio && isAudioLoading
              ? "Lädt…"
              : isActiveAudio && isAudioPlaying
                ? "Pause"
                : "Fallbeispiel anhören"}
          </span>
        </button>
      </div>

      {!compact && (
        <div className="mt-5 space-y-4 text-[0.98rem] leading-relaxed text-[var(--ink-primary)]">
          {study.paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>
      )}

      <p className="mt-5 pt-4 border-t border-[var(--border-hairline)] text-[0.96rem] leading-relaxed text-[var(--ink-secondary)] font-display italic">
        {study.takeaway}
      </p>

      <div className="mt-5 pt-4 border-t border-[var(--border-hairline)]">
        <p className="text-xs font-medium text-[var(--ink-muted)] mb-2.5">
          Dokumentierte Quellen
        </p>
        <ul className="space-y-2">
          {study.sources.map((src) => (
            <li key={src.url} className="text-xs sm:text-sm leading-snug">
              <a
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-baseline gap-1.5 text-[var(--accent-lapis)] hover:underline underline-offset-4"
              >
                <span className="font-medium">
                  {src.publisher}: {src.label}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0 translate-y-0.5" aria-hidden="true" />
              </a>
              <span className="text-[var(--ink-muted)]"> — {src.date}</span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
