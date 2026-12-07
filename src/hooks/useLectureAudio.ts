import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceName = "Charon" | "Kore" | "Fenrir" | "Zephyr" | "Puck";
export type TtsMode = "standard" | "expressive";

export interface AudioTrack {
  id: string;
  title: string;
  subtitle: string;
  text: string;
  nextTrackId?: string;
}

export const VOICE_OPTIONS: { id: VoiceName; label: string; tone: string }[] = [
  { id: "Charon", label: "Charon", tone: "Ruhig & nachdenklich" },
  { id: "Kore", label: "Kore", tone: "Klar & sachlich" },
  { id: "Fenrir", label: "Fenrir", tone: "Prägnant & direkt" },
  { id: "Zephyr", label: "Zephyr", tone: "Warm & einladend" },
  { id: "Puck", label: "Puck", tone: "Lebendig & offen" },
];

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function base64ToWavBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || "audio/wav" });
  return URL.createObjectURL(blob);
}

export function useLectureAudio(tracks: AudioTrack[]) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlCacheRef = useRef<Map<string, string>>(new Map());
  const abortRef = useRef<AbortController | null>(null);

  const [voiceName, setVoiceName] = useState<VoiceName>("Charon");
  const [mode, setMode] = useState<TtsMode>("standard");
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(true);

  const [activeTrack, setActiveTrack] = useState<AudioTrack | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [retryCountdown, setRetryCountdown] = useState<number>(0);

  const playTrackRef = useRef<(track: AudioTrack) => Promise<void>>(async () => {});

  useEffect(() => {
    if (retryCountdown <= 0) return;
    const timer = window.setInterval(() => {
      setRetryCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryCountdown]);

  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const handleLoadedMetadata = () => setDuration(audio.duration || 0);
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);

    return () => {
      audio.pause();
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      urlCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      urlCacheRef.current.clear();
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => {
      setIsPlaying(false);
      if (autoAdvance && activeTrack?.nextTrackId) {
        const next = tracks.find((t) => t.id === activeTrack.nextTrackId);
        if (next) {
          void playTrackRef.current(next);
        }
      }
    };

    audio.addEventListener("ended", handleEnded);
    return () => {
      audio.removeEventListener("ended", handleEnded);
    };
  }, [autoAdvance, activeTrack, tracks]);

  const playTrack = useCallback(
    async (track: AudioTrack) => {
      const audio = audioRef.current;
      if (!audio) return;

      if (activeTrack?.id === track.id && audio.src && !error) {
        if (audio.paused) {
          audio.playbackRate = playbackRate;
          await audio.play();
        } else {
          audio.pause();
        }
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      audio.pause();
      setActiveTrack(track);
      setError(null);
      setRetryCountdown(0);
      setCurrentTime(0);
      setDuration(0);

      const cacheKey = `${track.id}::${voiceName}::${mode}::${track.text.length}`;
      const cachedUrl = urlCacheRef.current.get(cacheKey);

      if (cachedUrl) {
        audio.src = cachedUrl;
        audio.playbackRate = playbackRate;
        try {
          await audio.play();
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : "Wiedergabe konnte nicht gestartet werden."
          );
        }
        return;
      }

      setIsLoading(true);
      try {
        const res = await fetch("/api/tts/narrate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            text: track.text,
            voiceName,
            mode,
          }),
        });

        const data = (await res.json()) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
          retryAfterSeconds?: number;
        };

        if (!res.ok || !data.audioBase64) {
          if (res.status === 429 && typeof data.retryAfterSeconds === "number") {
            setRetryCountdown(data.retryAfterSeconds);
          }
          throw new Error(
            data.error ||
              "Die Sprachausgabe konnte für diesen Abschnitt nicht erzeugt werden."
          );
        }

        const blobUrl = base64ToWavBlobUrl(
          data.audioBase64,
          data.mimeType || "audio/wav"
        );
        urlCacheRef.current.set(cacheKey, blobUrl);

        audio.src = blobUrl;
        audio.playbackRate = playbackRate;
        await audio.play();
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Fehler bei der Verbindung zum Sprachdienst."
        );
      } finally {
        if (abortRef.current === controller) {
          setIsLoading(false);
        }
      }
    },
    [activeTrack?.id, error, mode, playbackRate, voiceName]
  );

  useEffect(() => {
    playTrackRef.current = playTrack;
  }, [playTrack]);

  const togglePlayPause = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !activeTrack) return;
    if (audio.paused) {
      if (audio.src) {
        audio.playbackRate = playbackRate;
        await audio.play();
      } else {
        await playTrack(activeTrack);
      }
    } else {
      audio.pause();
    }
  }, [activeTrack, playTrack, playbackRate]);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(seconds)) return;
    audio.currentTime = seconds;
    setCurrentTime(seconds);
  }, []);

  const stopAndClose = useCallback(() => {
    abortRef.current?.abort();
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setIsLoading(false);
    setIsPlaying(false);
    setActiveTrack(null);
    setError(null);
    setRetryCountdown(0);
  }, []);

  const getCurrentDownloadUrl = useCallback((): string | null => {
    if (!activeTrack) return null;
    const cacheKey = `${activeTrack.id}::${voiceName}::${mode}::${activeTrack.text.length}`;
    return urlCacheRef.current.get(cacheKey) || null;
  }, [activeTrack, mode, voiceName]);

  return {
    voiceName,
    setVoiceName,
    mode,
    setMode,
    playbackRate,
    setPlaybackRate,
    autoAdvance,
    setAutoAdvance,
    activeTrack,
    isLoading,
    isPlaying,
    currentTime,
    duration,
    error,
    retryCountdown,
    playTrack,
    togglePlayPause,
    seekTo,
    stopAndClose,
    getCurrentDownloadUrl,
  };
}
