import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowUpRight,
  AudioLines,
  BookOpen,
  FolderOpen,
  Keyboard,
  Layers,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import {
  CASE_STUDIES,
  getCaseStudyPlainText,
  getSectionPlainText,
  LECTURE_META,
  LECTURE_SECTIONS,
} from "../data/lectureData";
import { useLiveLectureSession } from "../hooks/useLiveLectureSession";
import {
  AssistantContextStatus,
  detectLectureContextFromText,
} from "../utils/lectureContextDetector";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  source?: "text" | "stt" | "live";
}

export interface LectureAssistantHandle {
  toggleOpen: () => string;
  toggleStt: () => string;
  toggleLive: () => string;
  toggleLiveMute: () => string | null;
  switchMode: (nextMode: "chat" | "live") => string | null;
  resetChat: () => string | null;
  handleEscape: () => boolean;
}

interface LectureAssistantChatProps {
  isAudioDockOpen: boolean;
  onInterruptExternalAudio?: () => void;
  onOpenShortcuts?: () => void;
  onNavigateToContext?: (target: { sectionId?: string; caseId?: string }) => void;
}

const DEFAULT_CONTEXT: AssistantContextStatus = {
  label: "Gesamter Vortrag (12 Kapitel & 15 Fälle)",
  scope: "all",
};

type AssistantMode = "chat" | "live";
type SttState = "idle" | "recording" | "transcribing";

const STARTER_PROMPTS = [
  "Was bedeuten die drei Säulen von AGI4ALL?",
  "Warum steht der Gedanke vor dem Code?",
  "Was zeigt der Replit-Vorfall von 2025?",
];

const VOICE_OPTIONS = [
  { id: "Charon", label: "Charon (ruhig)" },
  { id: "Kore", label: "Kore (klar)" },
  { id: "Fenrir", label: "Fenrir (markant)" },
  { id: "Zephyr", label: "Zephyr (warm)" },
  { id: "Puck", label: "Puck (lebendig)" },
];

const INITIAL_WELCOME: ChatMessage = {
  id: "welcome",
  role: "assistant",
  text: "Willkommen. Ich bin Ihr Vortrags-Assistent für „AGI4ALL – Von Gedanken zu Welten“. Schreiben oder diktieren Sie Fragen – oder starten Sie direkt eine Liveunterhaltung per Sprache.",
};

function pickSupportedRecorderMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return "";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      if (commaIdx === -1) {
        reject(new Error("Audiodaten konnten nicht kodiert werden."));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () =>
      reject(new Error("Fehler beim Lesen der Sprachaufnahme."));
    reader.readAsDataURL(blob);
  });
}

function formatSeconds(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export const LectureAssistantChat = forwardRef<
  LectureAssistantHandle,
  LectureAssistantChatProps
>(function LectureAssistantChat(
  {
    isAudioDockOpen,
    onInterruptExternalAudio,
    onOpenShortcuts,
    onNavigateToContext,
  },
  ref
) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [mode, setMode] = useState<AssistantMode>("chat");
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_WELCOME]);
  const [input, setInput] = useState<string>("");
  const [isSending, setIsSending] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // STT state
  const [sttState, setSttState] = useState<SttState>("idle");
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [autoSendStt, setAutoSendStt] = useState<boolean>(false);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const sttStreamRef = useRef<MediaStream | null>(null);
  const sttChunksRef = useRef<Blob[]>([]);
  const sttCancelRef = useRef<boolean>(false);
  const sttTimerRef = useRef<number | null>(null);
  const autoSendSttRef = useRef<boolean>(autoSendStt);

  // Context indicator state
  const [activeContext, setActiveContext] =
    useState<AssistantContextStatus>(DEFAULT_CONTEXT);

  const activeLiveUserMsgIdRef = useRef<string | null>(null);
  const activeLiveAssistantMsgIdRef = useRef<string | null>(null);
  const liveTurnBufferRef = useRef<string>("");

  useEffect(() => {
    autoSendSttRef.current = autoSendStt;
  }, [autoSendStt]);

  const fullLectureText = useMemo(() => {
    const embeddedCaseIds = new Set<string>();
    for (const sec of LECTURE_SECTIONS) {
      for (const b of sec.blocks) {
        if (b.caseId) embeddedCaseIds.add(b.caseId);
      }
    }
    const extraCases = Object.values(CASE_STUDIES)
      .filter((c) => !embeddedCaseIds.has(c.id))
      .map((c) => getCaseStudyPlainText(c));

    return [
      `${LECTURE_META.title} – ${LECTURE_META.subtitle}`,
      `Autor: ${LECTURE_META.author} (${LECTURE_META.date})`,
      ...LECTURE_SECTIONS.map((s) => getSectionPlainText(s)),
      ...(extraCases.length > 0
        ? ["Ergänzende dokumentierte Fallbeispiele (06–15):", ...extraCases]
        : []),
    ].join("\n\n");
  }, []);

  const handleUserTranscriptChunk = useCallback((chunk: string) => {
    if (!chunk) return;
    if (activeLiveAssistantMsgIdRef.current) {
      liveTurnBufferRef.current = "";
    }
    activeLiveAssistantMsgIdRef.current = null;
    liveTurnBufferRef.current += chunk;
    const detected = detectLectureContextFromText(liveTurnBufferRef.current);
    if (detected) {
      setActiveContext(detected);
    }

    const currentId = activeLiveUserMsgIdRef.current;

    if (currentId) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === currentId ? { ...m, text: `${m.text}${chunk}` } : m
        )
      );
    } else {
      const nextId = `live-u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      activeLiveUserMsgIdRef.current = nextId;
      setMessages((prev) => [
        ...prev,
        {
          id: nextId,
          role: "user",
          text: chunk.trimStart(),
          source: "live",
        },
      ]);
    }
  }, []);

  const handleAssistantTranscriptChunk = useCallback((chunk: string) => {
    if (!chunk) return;
    if (activeLiveUserMsgIdRef.current) {
      liveTurnBufferRef.current = "";
    }
    activeLiveUserMsgIdRef.current = null;
    liveTurnBufferRef.current += chunk;
    const detected = detectLectureContextFromText(liveTurnBufferRef.current);
    if (detected) {
      setActiveContext(detected);
    }

    const currentId = activeLiveAssistantMsgIdRef.current;

    if (currentId) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === currentId ? { ...m, text: `${m.text}${chunk}` } : m
        )
      );
    } else {
      const nextId = `live-a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      activeLiveAssistantMsgIdRef.current = nextId;
      setMessages((prev) => [
        ...prev,
        {
          id: nextId,
          role: "assistant",
          text: chunk.trimStart(),
          source: "live",
        },
      ]);
    }
  }, []);

  const handleLiveTurnComplete = useCallback(() => {
    activeLiveUserMsgIdRef.current = null;
    activeLiveAssistantMsgIdRef.current = null;
    liveTurnBufferRef.current = "";
  }, []);

  const live = useLiveLectureSession({
    lectureText: fullLectureText,
    onUserTranscriptChunk: handleUserTranscriptChunk,
    onAssistantTranscriptChunk: handleAssistantTranscriptChunk,
    onTurnComplete: handleLiveTurnComplete,
    onBeforeStart: onInterruptExternalAudio,
  });

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, isSending, live.connectionState]);

  const cleanupSttCapture = useCallback(() => {
    if (sttTimerRef.current !== null) {
      window.clearInterval(sttTimerRef.current);
      sttTimerRef.current = null;
    }
    if (sttStreamRef.current) {
      for (const track of sttStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore
        }
      }
      sttStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    sttChunksRef.current = [];
    setRecordingSeconds(0);
  }, []);

  useEffect(() => {
    return () => {
      cleanupSttCapture();
    };
  }, [cleanupSttCapture]);

  const sendQuestion = useCallback(
    async (questionText: string, source: "text" | "stt" = "text") => {
      const cleaned = questionText.trim();
      if (!cleaned || isSending) return;

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        text: cleaned,
        source,
      };

      let snapshotMessages: ChatMessage[] = [];
      setMessages((prev) => {
        snapshotMessages = [...prev, userMsg];
        return snapshotMessages;
      });
      setInput("");
      setError(null);
      setIsSending(true);

      const prelimContext = detectLectureContextFromText(cleaned);
      setActiveContext(prelimContext ?? DEFAULT_CONTEXT);

      try {
        const response = await fetch("/api/lecture/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lectureText: fullLectureText,
            messages: snapshotMessages
              .filter((m) => m.id !== "welcome")
              .map((m) => ({ role: m.role, text: m.text })),
          }),
        });

        const payload = (await response.json()) as {
          reply?: string;
          context?: AssistantContextStatus;
          error?: string;
        };

        if (!response.ok || !payload.reply) {
          throw new Error(
            payload.error ||
              "Der Vortrags-Assistent konnte keine Antwort liefern."
          );
        }

        if (payload.context?.label) {
          setActiveContext(payload.context);
        } else {
          const fallbackCtx = detectLectureContextFromText(
            `${cleaned} ${payload.reply}`
          );
          setActiveContext(fallbackCtx ?? DEFAULT_CONTEXT);
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: payload.reply!,
          },
        ]);
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : "Verbindungsfehler beim Vortrags-Assistenten.";
        setError(msg);
      } finally {
        setIsSending(false);
      }
    },
    [fullLectureText, isSending]
  );

  const startSttRecording = async () => {
    if (sttState !== "idle" || isSending) return;

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError(
        "Spracheingabe (STT) wird von diesem Browser leider nicht unterstützt."
      );
      return;
    }

    if (live.connectionState === "active" || live.connectionState === "connecting") {
      live.stopSession();
    }
    onInterruptExternalAudio?.();
    setError(null);
    sttCancelRef.current = false;
    sttChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      sttStreamRef.current = stream;

      const mimeType = pickSupportedRecorderMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          sttChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const recordedMime = recorder.mimeType || mimeType || "audio/webm";
        const recordedBlob = new Blob(sttChunksRef.current, {
          type: recordedMime,
        });
        const wasCancelled = sttCancelRef.current;
        cleanupSttCapture();

        if (wasCancelled || recordedBlob.size < 400) {
          setSttState("idle");
          return;
        }

        setSttState("transcribing");
        try {
          const audioBase64 = await blobToBase64(recordedBlob);
          const response = await fetch("/api/lecture/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              audioBase64,
              mimeType: recordedMime,
            }),
          });

          const payload = (await response.json()) as {
            transcript?: string;
            error?: string;
          };

          if (!response.ok) {
            throw new Error(
              payload.error || "Sprache konnte nicht transkribiert werden."
            );
          }

          const transcript = (payload.transcript || "").trim();
          if (!transcript) {
            setError(
              "Keine verständliche Sprache erkannt. Bitte erneut versuchen."
            );
            setSttState("idle");
            return;
          }

          setSttState("idle");
          if (autoSendSttRef.current) {
            void sendQuestion(transcript, "stt");
          } else {
            setInput((prev) =>
              prev.trim() ? `${prev.trim()} ${transcript}` : transcript
            );
            window.setTimeout(() => inputRef.current?.focus(), 40);
          }
        } catch (err: unknown) {
          const msg =
            err instanceof Error
              ? err.message
              : "Fehler bei der Spracherkennung (STT).";
          setError(msg);
          setSttState("idle");
        }
      };

      recorder.start(250);
      setRecordingSeconds(0);
      setSttState("recording");
      sttTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => {
          const next = prev + 1;
          if (next >= 60 && mediaRecorderRef.current?.state === "recording") {
            mediaRecorderRef.current.stop();
          }
          return next;
        });
      }, 1000);
    } catch (err: unknown) {
      cleanupSttCapture();
      setSttState("idle");
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Mikrofonzugriff wurde verweigert. Bitte in den Browser-Einstellungen erlauben."
          : "Mikrofon konnte für die Spracheingabe nicht gestartet werden.";
      setError(msg);
    }
  };

  const stopSttRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  };

  const cancelSttRecording = () => {
    sttCancelRef.current = true;
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    } else {
      cleanupSttCapture();
      setSttState("idle");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input, "text");
  };

  const handleReset = () => {
    activeLiveUserMsgIdRef.current = null;
    activeLiveAssistantMsgIdRef.current = null;
    liveTurnBufferRef.current = "";
    setActiveContext(DEFAULT_CONTEXT);
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        text: "Unterhaltung zurückgesetzt. Stellen Sie eine neue Frage per Text, Diktat oder Liveunterhaltung.",
      },
    ]);
    setError(null);
    live.clearLiveError();
  };

  const handleClosePanel = () => {
    if (sttState === "recording") {
      cancelSttRecording();
    }
    if (live.connectionState === "active" || live.connectionState === "connecting") {
      live.stopSession();
    }
    setIsOpen(false);
  };

  const handleSwitchMode = (nextMode: AssistantMode) => {
    if (nextMode === "live" && sttState === "recording") {
      cancelSttRecording();
    }
    setMode(nextMode);
  };

  useImperativeHandle(ref, () => ({
    toggleOpen: () => {
      if (isOpen) {
        handleClosePanel();
        return "Vortrags-Assistent geschlossen";
      }
      setIsOpen(true);
      if (mode === "chat") {
        window.setTimeout(() => inputRef.current?.focus(), 60);
      }
      return "Vortrags-Assistent geöffnet";
    },
    toggleStt: () => {
      setIsOpen(true);
      setMode("chat");
      if (sttState === "recording") {
        stopSttRecording();
        return "STT-Aufnahme beendet & transkribiert";
      }
      if (sttState === "transcribing") {
        return "Transkription läuft bereits…";
      }
      void startSttRecording();
      return "STT-Spracheingabe gestartet";
    },
    toggleLive: () => {
      setIsOpen(true);
      setMode("live");
      if (sttState === "recording") {
        cancelSttRecording();
      }
      if (
        live.connectionState === "active" ||
        live.connectionState === "connecting"
      ) {
        live.stopSession();
        return "Liveunterhaltung beendet";
      }
      void live.startSession();
      return "Liveunterhaltung gestartet";
    },
    toggleLiveMute: () => {
      if (live.connectionState !== "active") {
        return null;
      }
      const nextMuted = !live.isMuted;
      live.toggleMute();
      return nextMuted
        ? "Live-Mikrofon stummgeschaltet"
        : "Live-Mikrofon eingeschaltet";
    },
    switchMode: (nextMode) => {
      if (!isOpen) {
        setIsOpen(true);
      }
      handleSwitchMode(nextMode);
      if (nextMode === "chat") {
        window.setTimeout(() => inputRef.current?.focus(), 60);
        return "Assistent: Text & Diktat";
      }
      return "Assistent: Liveunterhaltung";
    },
    resetChat: () => {
      if (!isOpen) return null;
      handleReset();
      return "Assistent-Chat zurückgesetzt";
    },
    handleEscape: () => {
      if (!isOpen) return false;
      if (sttState === "recording") {
        cancelSttRecording();
        return true;
      }
      handleClosePanel();
      return true;
    },
  }));

  const bottomOffsetClass = isAudioDockOpen ? "bottom-20" : "bottom-5";
  const isLiveRunning =
    live.connectionState === "active" || live.connectionState === "connecting";

  return (
    <>
      {/* Floating Trigger Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Vortrags-Assistent öffnen (Alt+A)"
          title="Vortrags-Assistent öffnen (A / Alt+A)"
          className={`fixed right-5 ${bottomOffsetClass} z-40 inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] shadow-xl transition-all whitespace-nowrap shrink-0 cursor-pointer`}
        >
          <MessageSquare className="w-4 h-4" aria-hidden="true" />
          <span>Vortrags-Assistent</span>
        </button>
      )}

      {/* Floating Chat & Voice Panel */}
      {isOpen && (
        <aside
          aria-label="Vortrags-Assistent"
          className={`fixed right-4 sm:right-6 ${bottomOffsetClass} z-50 w-[calc(100vw-2rem)] sm:w-[420px] h-[520px] max-h-[calc(100dvh-6.5rem)] flex flex-col border border-[var(--accent-lapis)] bg-[var(--bg-surface)] shadow-2xl`}
        >
          {/* Header */}
          <div className="shrink-0 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
            <div className="px-4 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                  <Sparkles
                    className="w-3.5 h-3.5 text-[var(--accent-lapis)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>Vortrags-Assistent</span>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {onOpenShortcuts && (
                  <button
                    type="button"
                    onClick={onOpenShortcuts}
                    aria-label="Tastaturkürzel anzeigen"
                    title="Tastaturkürzel (?)"
                    className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
                  >
                    <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Unterhaltung zurücksetzen"
                  title="Unterhaltung zurücksetzen (Alt+R)"
                  className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleClosePanel}
                  aria-label="Vortrags-Assistent schließen"
                  title="Schließen (Esc / Alt+A)"
                  className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Dynamic Context Status Bar */}
            <div
              aria-live="polite"
              className="px-4 py-1.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 flex items-center justify-between gap-2 text-[11px]"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                {activeContext.scope === "case" ? (
                  <FolderOpen
                    className="w-3 h-3 text-[var(--accent-bronze)] shrink-0"
                    aria-hidden="true"
                  />
                ) : activeContext.scope === "chapter" ? (
                  <BookOpen
                    className="w-3 h-3 text-[var(--accent-lapis)] shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Layers
                    className="w-3 h-3 text-[var(--ink-muted)] shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="text-[var(--ink-muted)] shrink-0">Kontext:</span>
                <span
                  className={`truncate font-mono-tabular ${
                    activeContext.scope !== "all"
                      ? "text-[var(--ink-primary)] font-medium"
                      : "text-[var(--ink-secondary)]"
                  }`}
                  title={activeContext.label}
                >
                  {activeContext.label}
                </span>
              </div>

              {onNavigateToContext &&
                (activeContext.caseId || activeContext.sectionId) && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigateToContext({
                        caseId: activeContext.caseId,
                        sectionId: activeContext.sectionId,
                      })
                    }
                    className="inline-flex items-center gap-0.5 text-[11px] text-[var(--accent-lapis)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Öffnen</span>
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
            </div>

            {/* Mode Switch Tabs */}
            <div className="px-4 py-2 border-t border-[var(--border-hairline)] flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSwitchMode("chat")}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === "chat"
                    ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-semibold"
                    : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Text & Diktat (STT)</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode("live")}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === "live"
                    ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-semibold"
                    : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <AudioLines className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Liveunterhaltung{live.connectionState === "active" ? " (Aktiv)" : ""}
                </span>
              </button>
            </div>
          </div>

          {/* Shared Conversation Log */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                {msg.source && msg.source !== "text" && (
                  <span className="mb-0.5 text-[10px] font-mono-tabular uppercase tracking-wider text-[var(--ink-muted)]">
                    {msg.source === "live" ? "Live-Sprache" : "Per Diktat (STT)"}
                  </span>
                )}
                <div
                  className={`max-w-[86%] px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-medium"
                      : "bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--ink-primary)]"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {/* Starter Prompts when conversation has just begun */}
            {mode === "chat" && messages.length === 1 && !isSending && (
              <div className="pt-1 space-y-1.5">
                <p className="text-[11px] font-mono-tabular text-[var(--ink-muted)]">
                  Beispielfragen:
                </p>
                {STARTER_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendQuestion(q, "text")}
                    className="block w-full text-left px-3 py-2 text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-[var(--accent-lapis)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {isSending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 px-3.5 py-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs text-[var(--ink-secondary)]">
                  <Loader2
                    className="w-3.5 h-3.5 animate-spin text-[var(--accent-lapis)]"
                    aria-hidden="true"
                  />
                  <span>Durchsucht Vortragsmanuskript…</span>
                </div>
              </div>
            )}

            {(error || live.liveError) && (
              <div className="p-3 border border-[var(--accent-bronze)] bg-[var(--bg-elevated)] text-xs text-[var(--accent-bronze)]">
                {mode === "live" ? live.liveError || error : error || live.liveError}
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Bottom Deck: Text + STT Mode */}
          {mode === "chat" && (
            <div className="shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
              {isLiveRunning && (
                <div className="px-3 py-1.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
                  <span>Liveunterhaltung läuft im Hintergrund</span>
                  <button
                    type="button"
                    onClick={live.stopSession}
                    className="text-[var(--accent-bronze)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Beenden
                  </button>
                </div>
              )}

              {sttState === "recording" ? (
                <div className="p-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-center justify-center w-6 h-6 bg-[var(--accent-bronze)] text-[var(--bg-surface)] shrink-0">
                      <Mic className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[var(--ink-primary)] truncate">
                        Sprachaufnahme aktiv…
                      </p>
                      <p className="text-[11px] font-mono-tabular text-[var(--ink-muted)]">
                        {formatSeconds(recordingSeconds)} / 01:00
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={cancelSttRecording}
                      className="px-2.5 py-1.5 text-xs border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Abbruch
                    </button>
                    <button
                      type="button"
                      onClick={stopSttRecording}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>Übernehmen</span>
                    </button>
                  </div>
                </div>
              ) : sttState === "transcribing" ? (
                <div className="p-3.5 flex items-center justify-center gap-2 text-xs text-[var(--ink-secondary)]">
                  <Loader2
                    className="w-4 h-4 animate-spin text-[var(--accent-lapis)]"
                    aria-hidden="true"
                  />
                  <span>Sprachaufnahme wird mit Gemini transkribiert…</span>
                </div>
              ) : (
                <div className="p-3 space-y-2">
                  <form
                    onSubmit={handleSubmit}
                    className="flex items-center gap-2"
                  >
                    <input
                      ref={inputRef}
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder="Frage stellen oder per Mikrofon diktieren..."
                      aria-label="Frage an den Vortrags-Assistenten"
                      disabled={isSending}
                      className="flex-1 min-w-0 px-3 py-2 text-xs border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent-lapis)]"
                    />
                    <button
                      type="button"
                      onClick={() => void startSttRecording()}
                      disabled={isSending}
                      aria-label="Frage per Sprache diktieren (STT)"
                      title="Frage einsprechen (V / Alt+M)"
                      className="p-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] hover:text-[var(--accent-lapis)] disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                    >
                      <Mic className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="submit"
                      disabled={!input.trim() || isSending}
                      aria-label="Frage senden"
                      className="p-2 bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                    >
                      <Send className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </form>

                  <label className="inline-flex items-center gap-2 text-[11px] text-[var(--ink-muted)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoSendStt}
                      onChange={(e) => setAutoSendStt(e.target.checked)}
                      className="accent-[var(--accent-lapis)]"
                    />
                    <span>Diktierte Fragen nach Transkription direkt absenden</span>
                  </label>
                </div>
              )}
            </div>
          )}

          {/* Bottom Deck: Liveunterhaltung Mode */}
          {mode === "live" && (
            <div className="shrink-0 p-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] space-y-3">
              {live.connectionState === "idle" ||
              live.connectionState === "error" ? (
                <>
                  <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                    Sprechen Sie in Echtzeit auf Deutsch mit dem Vortrags-Assistenten. Ihre Fragen und Antworten erscheinen oben als Live-Transkript.
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-[11px] text-[var(--ink-muted)] min-w-0">
                      <span className="shrink-0">Stimme:</span>
                      <select
                        value={live.voiceName}
                        onChange={(e) => live.setVoiceName(e.target.value)}
                        aria-label="Stimme für Liveunterhaltung"
                        className="px-2 py-1 text-xs border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-lapis)]"
                      >
                        {VOICE_OPTIONS.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <button
                      type="button"
                      onClick={() => void live.startSession()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Live-Gespräch starten</span>
                    </button>
                  </div>
                </>
              ) : live.connectionState === "connecting" ? (
                <div className="py-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                    <Loader2
                      className="w-4 h-4 animate-spin text-[var(--accent-lapis)] shrink-0"
                      aria-hidden="true"
                    />
                    <span>Live-Sitzung wird aufgebaut…</span>
                  </div>
                  <button
                    type="button"
                    onClick={live.stopSession}
                    className="px-3 py-1.5 text-xs border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Abbrechen
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                        {live.isMuted
                          ? "Mikrofon stummgeschaltet"
                          : live.isAssistantSpeaking
                          ? "Assistent antwortet…"
                          : "Hört zu – sprechen Sie einfach los"}
                      </p>
                      <p className="text-[11px] font-mono-tabular text-[var(--ink-muted)] truncate">
                        Stimme: {live.voiceName} · Sie können jederzeit einhaken
                      </p>
                    </div>

                    {/* Real Mic / Output Level Bars */}
                    <div
                      className="flex items-end gap-0.5 h-5 shrink-0"
                      aria-hidden="true"
                    >
                      {[0.35, 0.65, 1, 0.8, 0.5, 0.9, 0.45].map((scale, idx) => {
                        const effectiveLevel = live.isMuted
                          ? 0.08
                          : live.isAssistantSpeaking
                          ? 0.45 + ((idx % 3) * 0.18)
                          : Math.max(0.12, Math.min(1, live.micLevel * 1.4));
                        const heightPct = Math.round(
                          Math.max(18, Math.min(100, effectiveLevel * scale * 100))
                        );
                        return (
                          <span
                            key={idx}
                            className={`w-1 transition-all duration-75 ${
                              live.isMuted
                                ? "bg-[var(--border-hairline)]"
                                : live.isAssistantSpeaking
                                ? "bg-[var(--accent-bronze)]"
                                : "bg-[var(--accent-lapis)]"
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={live.toggleMute}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        live.isMuted
                          ? "border-[var(--accent-bronze)] bg-[var(--bg-surface)] text-[var(--accent-bronze)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)]"
                      }`}
                    >
                      {live.isMuted ? (
                        <>
                          <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Mikrofon ein</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Stummschalten</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={live.stopSession}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[var(--accent-bronze)] bg-[var(--accent-bronze)] text-[var(--bg-surface)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <PhoneOff className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Beenden</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      )}
    </>
  );
});
