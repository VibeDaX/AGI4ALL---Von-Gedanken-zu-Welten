import {
  Download,
  Loader2,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from "lucide-react";
import {
  AudioTrack,
  formatTime,
  TtsMode,
  VOICE_OPTIONS,
  VoiceName,
} from "../hooks/useLectureAudio";

interface AudioDockProps {
  activeTrack: AudioTrack | null;
  isLoading: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  error: string | null;
  retryCountdown: number;
  voiceName: VoiceName;
  mode: TtsMode;
  playbackRate: number;
  autoAdvance: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  downloadUrl: string | null;
  isPlayingAmbient: boolean;
  onTogglePlay: () => void;
  onSeek: (seconds: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onChangeRate: (rate: number) => void;
  onToggleAutoAdvance: () => void;
  onRetry: () => void;
  onToggleAmbient: () => void;
}

export function AudioDock({
  activeTrack,
  isLoading,
  isPlaying,
  currentTime,
  duration,
  error,
  retryCountdown,
  voiceName,
  mode,
  playbackRate,
  autoAdvance,
  hasPrev,
  hasNext,
  downloadUrl,
  isPlayingAmbient,
  onTogglePlay,
  onSeek,
  onPrev,
  onNext,
  onClose,
  onChangeRate,
  onToggleAutoAdvance,
  onRetry,
  onToggleAmbient,
}: AudioDockProps) {
  if (!activeTrack) return null;

  const voiceLabel =
    VOICE_OPTIONS.find((v) => v.id === voiceName)?.label ?? voiceName;
  const rates = [0.9, 1, 1.15, 1.25];
  const nextRate = rates[(rates.indexOf(playbackRate) + 1) % rates.length];

  return (
    <aside
      aria-label="Audio-Wiedergabe"
      className="shrink-0 z-40 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)]/95 backdrop-blur-sm"
    >
      <div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-2.5 flex items-center justify-between gap-4">
        {/* Track Info */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="hidden sm:flex w-9 h-9 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--accent-lapis)] shrink-0">
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--ink-primary)] truncate">
              {activeTrack.title}
            </p>
            <p
              className={`text-xs truncate ${
                error ? "text-[var(--accent-bronze)]" : "text-[var(--ink-muted)]"
              }`}
              title={error || undefined}
            >
              {isLoading
                ? "Sprachausgabe wird erzeugt…"
                : error
                  ? error
                  : `${activeTrack.subtitle} · Stimme: ${voiceLabel} · ${
                      mode === "expressive" ? "Ausdrucksstark" : "Standard"
                    }`}
            </p>
          </div>
        </div>

        {/* Transport & Scrubber */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {error ? (
            <button
              type="button"
              onClick={onRetry}
              disabled={retryCountdown > 0}
              className="px-3 py-1.5 text-xs font-medium border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
            >
              {retryCountdown > 0
                ? `Warten (${retryCountdown}s)`
                : "Erneut versuchen"}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onPrev}
                disabled={!hasPrev || isLoading}
                aria-label="Vorheriges Kapitel"
                className="p-2 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-35 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
              >
                <SkipBack className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                disabled={isLoading}
                aria-label={isPlaying ? "Pause" : "Abspielen"}
                className="w-10 h-10 flex items-center justify-center bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)] shrink-0 cursor-pointer"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : isPlaying ? (
                  <Pause className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 ml-0.5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onNext}
                disabled={!hasNext || isLoading}
                aria-label="Nächstes Kapitel"
                className="p-2 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-35 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
              >
                <SkipForward className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          )}

          {/* Progress Scrubber & Time Remaining (desktop/tablet) */}
          <div className="hidden md:flex items-center gap-2.5 ml-2">
            <span className="text-xs font-mono-tabular text-[var(--ink-muted)] w-11 text-right">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.5}
              value={Math.min(currentTime, duration || 100)}
              onChange={(e) => onSeek(Number(e.target.value))}
              disabled={!duration || isLoading}
              aria-label="Wiedergabeposition"
              className="w-32 lg:w-40 accent-[var(--accent-lapis)] cursor-pointer"
            />
            <span
              className="text-xs font-mono-tabular text-[var(--ink-muted)] w-20 text-left"
              title="Restliche Wiedergabezeit"
            >
              -{formatTime(Math.max(0, duration - currentTime))}
            </span>
          </div>
        </div>

        {/* Utility controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleAmbient}
            aria-pressed={isPlayingAmbient}
            aria-label="Sanfte Klanglandschaft im Hintergrund umschalten"
            title="Atmosphärische Klanglandschaft"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isPlayingAmbient
                ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            <Music className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">
              {isPlayingAmbient ? "Klang aktiv" : "Klanglandschaft"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeRate(nextRate)}
            aria-label={`Abspielgeschwindigkeit ${playbackRate}x ändern`}
            className="hidden sm:inline-flex px-2.5 py-1.5 text-xs font-mono-tabular border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-surface)] transition-colors whitespace-nowrap shrink-0"
          >
            {playbackRate}×
          </button>

          <button
            type="button"
            onClick={onToggleAutoAdvance}
            aria-pressed={autoAdvance}
            className={`hidden lg:inline-flex px-2.5 py-1.5 text-xs border transition-colors whitespace-nowrap shrink-0 ${
              autoAdvance
                ? "border-[var(--accent-lapis)] text-[var(--accent-lapis)] bg-[var(--bg-surface)]"
                : "border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            }`}
          >
            Auto-Weiter
          </button>

          {downloadUrl && !isLoading && (
            <a
              href={downloadUrl}
              download={`${activeTrack.id}.wav`}
              aria-label="Audiodatei als WAV herunterladen"
              className="hidden sm:inline-flex p-2 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Audio-Leiste schließen"
            className="p-2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
