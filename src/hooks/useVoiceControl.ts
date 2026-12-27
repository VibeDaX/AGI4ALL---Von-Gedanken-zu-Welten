import { useCallback, useEffect, useRef, useState } from "react";
import { LECTURE_SECTIONS } from "../data/lectureData";

export type VoicePrimaryTab =
  | "overview"
  | "lecture"
  | "cases"
  | "analytics"
  | "knowledge";

export type VoiceAnalyticsSubTab = "radar" | "summary" | "charts" | "timeline";
export type VoiceKnowledgeSubTab =
  | "glossary"
  | "quiz"
  | "sources"
  | "notebook"
  | "dossier";

export interface VoiceCommandActions {
  onSelectPrimaryTab: (tab: VoicePrimaryTab) => void;
  onSelectAnalyticsSubTab: (sub: VoiceAnalyticsSubTab) => void;
  onSelectKnowledgeSubTab: (sub: VoiceKnowledgeSubTab) => void;
  onGoToSection: (sectionId: string, pageIndex?: number) => void;
  onNextPageOrChapter: () => void;
  onPrevPageOrChapter: () => void;
  onNextChapter: () => void;
  onPrevChapter: () => void;
  onPlayCurrent: () => void;
  onPauseAudio: () => void;
  onSetTheme: (theme: "dark" | "light") => void;
  onToggleTheme: () => void;
}

export interface VoiceCommandHistoryItem {
  id: string;
  spoken: string;
  action: string;
  timestamp: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const GERMAN_NUMERALS: Record<string, number> = {
  null: 0,
  "0": 0,
  "00": 0,
  eins: 1,
  ein: 1,
  erste: 1,
  ersten: 1,
  "1": 1,
  "01": 1,
  zwei: 2,
  zweite: 2,
  zweiten: 2,
  "2": 2,
  "02": 2,
  drei: 3,
  dritte: 3,
  dritten: 3,
  "3": 3,
  "03": 3,
  vier: 4,
  vierte: 4,
  vierten: 4,
  "4": 4,
  "04": 4,
  fünf: 5,
  fuenf: 5,
  fünfte: 5,
  fuenfte: 5,
  "5": 5,
  "05": 5,
  sechs: 6,
  sechste: 6,
  sechsten: 6,
  "6": 6,
  "06": 6,
  sieben: 7,
  siebte: 7,
  siebten: 7,
  "7": 7,
  "07": 7,
  acht: 8,
  achte: 8,
  achten: 8,
  "8": 8,
  "08": 8,
  neun: 9,
  neunte: 9,
  neunten: 9,
  "9": 9,
  "09": 9,
  zehn: 10,
  zehnte: 10,
  zehnten: 10,
  "10": 10,
  elf: 11,
  elfte: 11,
  elften: 11,
  "11": 11,
};

function parseChapterNumber(normalized: string): number | null {
  const digitMatch = normalized.match(/\bkapitel\s+(\d{1,2})\b/);
  if (digitMatch) {
    const num = Number(digitMatch[1]);
    if (num >= 0 && num < LECTURE_SECTIONS.length) return num;
  }

  for (const [word, num] of Object.entries(GERMAN_NUMERALS)) {
    if (
      normalized.includes(`kapitel ${word}`) ||
      normalized.includes(`${word} kapitel`)
    ) {
      if (num >= 0 && num < LECTURE_SECTIONS.length) return num;
    }
  }

  return null;
}

export function useVoiceControl(actions: VoiceCommandActions) {
  const [isSupported] = useState<boolean>(
    () => getSpeechRecognitionConstructor() !== null
  );
  const [isListening, setIsListening] = useState<boolean>(false);
  const [lastCommand, setLastCommand] = useState<string | null>(null);
  const [commandHistory, setCommandHistory] = useState<VoiceCommandHistoryItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const actionsRef = useRef<VoiceCommandActions>(actions);
  actionsRef.current = actions;

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldKeepListeningRef = useRef<boolean>(false);
  const feedbackTimerRef = useRef<number | null>(null);

  const showFeedback = useCallback((label: string, spokenPhrase?: string) => {
    setLastCommand(label);
    if (spokenPhrase) {
      const timeLabel = new Date().toLocaleTimeString("de-DE", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setCommandHistory((prev) => [
        {
          id: `vc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          spoken: spokenPhrase.trim(),
          action: label,
          timestamp: timeLabel,
        },
        ...prev.slice(0, 2),
      ]);
    }
    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setLastCommand(null);
    }, 3200);
  }, []);

  const stopListening = useCallback(() => {
    shouldKeepListeningRef.current = false;
    setIsListening(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already stopped
      }
      recognitionRef.current = null;
    }
  }, []);

  const handleTranscript = useCallback(
    (rawTranscript: string) => {
      const normalized = rawTranscript
        .toLowerCase()
        .replace(/[.,!?;:„“"']/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      if (!normalized) return;

      const act = actionsRef.current;
      const cleanSpoken = rawTranscript.trim();

      // 1. Stop voice control hands-free
      if (
        normalized.includes("sprachsteuerung aus") ||
        normalized.includes("mikrofon aus") ||
        normalized.includes("zuhören beenden")
      ) {
        stopListening();
        showFeedback("Sprachsteuerung beendet", cleanSpoken);
        return;
      }

      // 2. Theme toggles
      if (
        normalized.includes("helles design") ||
        normalized.includes("lichtmodus") ||
        normalized.includes("light mode") ||
        normalized.includes("tagmodus") ||
        normalized === "hell"
      ) {
        act.onSetTheme("light");
        showFeedback("Heller Modus aktiviert", cleanSpoken);
        return;
      }
      if (
        normalized.includes("dunkles design") ||
        normalized.includes("dunkelmodus") ||
        normalized.includes("dark mode") ||
        normalized.includes("nachtmodus") ||
        normalized === "dunkel"
      ) {
        act.onSetTheme("dark");
        showFeedback("Dunkler Modus aktiviert", cleanSpoken);
        return;
      }
      if (
        normalized.includes("theme wechseln") ||
        normalized.includes("design wechseln") ||
        normalized.includes("farbe wechseln")
      ) {
        act.onToggleTheme();
        showFeedback("Farbschema gewechselt", cleanSpoken);
        return;
      }

      // 3. Relative navigation (next / previous chapter or page)
      if (
        normalized.includes("nächstes kapitel") ||
        normalized.includes("nächster abschnitt")
      ) {
        act.onNextChapter();
        showFeedback("Nächstes Kapitel", cleanSpoken);
        return;
      }
      if (
        normalized.includes("vorheriges kapitel") ||
        normalized.includes("letztes kapitel") ||
        normalized.includes("kapitel zurück")
      ) {
        act.onPrevChapter();
        showFeedback("Vorheriges Kapitel", cleanSpoken);
        return;
      }
      if (
        normalized.includes("nächste seite") ||
        normalized === "weiter" ||
        normalized.includes("seite weiter")
      ) {
        act.onNextPageOrChapter();
        showFeedback("Nächste Seite", cleanSpoken);
        return;
      }
      if (
        normalized.includes("vorherige seite") ||
        normalized === "zurück" ||
        normalized.includes("seite zurück")
      ) {
        act.onPrevPageOrChapter();
        showFeedback("Vorherige Seite", cleanSpoken);
        return;
      }

      // 4. Explicit chapter by number
      const chapterNum = parseChapterNumber(normalized);
      if (chapterNum !== null) {
        const target = LECTURE_SECTIONS[chapterNum];
        act.onGoToSection(target.id, 0);
        showFeedback(`Kapitel ${target.index}: ${target.shortTitle}`, cleanSpoken);
        return;
      }

      // 5. Sub-tabs (before generic primary tabs to catch specific views)
      if (
        normalized.includes("wissensradar") ||
        normalized.includes("wissens radar") ||
        normalized.includes("radar")
      ) {
        act.onSelectPrimaryTab("analytics");
        act.onSelectAnalyticsSubTab("radar");
        showFeedback("Tab: Analyse · Wissens-Radar", cleanSpoken);
        return;
      }
      if (
        normalized.includes("zusammenfassung") ||
        normalized.includes("kernthesen")
      ) {
        act.onSelectPrimaryTab("analytics");
        act.onSelectAnalyticsSubTab("summary");
        showFeedback("Tab: Analyse · KI-Zusammenfassung", cleanSpoken);
        return;
      }
      if (
        normalized.includes("schaugrafik") ||
        normalized.includes("diagramm") ||
        normalized.includes("tortendiagramm") ||
        normalized.includes("realdaten") ||
        normalized.includes("zahlenvergleich")
      ) {
        act.onSelectPrimaryTab("analytics");
        act.onSelectAnalyticsSubTab("charts");
        showFeedback("Tab: Analyse · Realdaten & Grafiken", cleanSpoken);
        return;
      }
      if (
        normalized.includes("zeitachse") ||
        normalized.includes("timeline")
      ) {
        act.onSelectPrimaryTab("analytics");
        act.onSelectAnalyticsSubTab("timeline");
        showFeedback("Tab: Analyse · Zeitachse", cleanSpoken);
        return;
      }
      if (normalized.includes("glossar") || normalized.includes("begriffe")) {
        act.onSelectPrimaryTab("knowledge");
        act.onSelectKnowledgeSubTab("glossary");
        showFeedback("Tab: Wissen · Glossar", cleanSpoken);
        return;
      }
      if (
        normalized.includes("quiz") ||
        normalized.includes("wissen prüfen") ||
        normalized.includes("prüfung")
      ) {
        act.onSelectPrimaryTab("knowledge");
        act.onSelectKnowledgeSubTab("quiz");
        showFeedback("Tab: Wissen · Quiz", cleanSpoken);
        return;
      }
      if (normalized.includes("quellen") || normalized.includes("primärquellen")) {
        act.onSelectPrimaryTab("knowledge");
        act.onSelectKnowledgeSubTab("sources");
        showFeedback("Tab: Wissen · Primärquellen", cleanSpoken);
        return;
      }
      if (normalized.includes("notizbuch") || normalized.includes("notizen")) {
        act.onSelectPrimaryTab("knowledge");
        act.onSelectKnowledgeSubTab("notebook");
        showFeedback("Tab: Wissen · Notizbuch", cleanSpoken);
        return;
      }
      if (
        normalized.includes("bürgerdossier") ||
        normalized.includes("buergerdossier") ||
        normalized.includes("dossier") ||
        normalized.includes("vom menschen")
      ) {
        act.onSelectPrimaryTab("knowledge");
        act.onSelectKnowledgeSubTab("dossier");
        showFeedback("Tab: Wissen · Bürgerdossier", cleanSpoken);
        return;
      }

      // 6. Primary Tabs
      if (
        normalized.includes("übersicht") ||
        normalized.includes("startseite") ||
        normalized === "start" ||
        normalized === "home"
      ) {
        act.onSelectPrimaryTab("overview");
        showFeedback("Tab: Übersicht", cleanSpoken);
        return;
      }
      if (
        normalized.includes("vortrag lesen") ||
        normalized === "vortrag" ||
        normalized.includes("zum vortrag")
      ) {
        act.onSelectPrimaryTab("lecture");
        showFeedback("Tab: Vortrag", cleanSpoken);
        return;
      }
      if (
        normalized.includes("fallbeispiel") ||
        normalized.includes("fallstudie") ||
        normalized.includes("beispiele")
      ) {
        act.onSelectPrimaryTab("cases");
        showFeedback("Tab: Fallbeispiele", cleanSpoken);
        return;
      }
      if (normalized.includes("analyse")) {
        act.onSelectPrimaryTab("analytics");
        showFeedback("Tab: Analyse", cleanSpoken);
        return;
      }
      if (normalized === "wissen" || normalized.includes("tab wissen")) {
        act.onSelectPrimaryTab("knowledge");
        showFeedback("Tab: Wissen", cleanSpoken);
        return;
      }

      // 7. Audio playback controls
      if (
        normalized.includes("vorlesen") ||
        normalized.includes("abspielen") ||
        normalized.includes("anhören")
      ) {
        act.onPlayCurrent();
        showFeedback("Wiedergabe gestartet", cleanSpoken);
        return;
      }
      if (
        normalized === "pause" ||
        normalized === "stopp" ||
        normalized.includes("anhalten") ||
        normalized.includes("wiedergabe stoppen")
      ) {
        act.onPauseAudio();
        showFeedback("Wiedergabe pausiert", cleanSpoken);
        return;
      }

      // 8. Chapter match by section title or shortTitle
      const matchedSection = LECTURE_SECTIONS.find(
        (sec) =>
          normalized.includes(sec.shortTitle.toLowerCase()) ||
          normalized.includes(sec.id.toLowerCase())
      );
      if (matchedSection) {
        act.onGoToSection(matchedSection.id, 0);
        showFeedback(
          `Kapitel ${matchedSection.index}: ${matchedSection.shortTitle}`,
          cleanSpoken
        );
        return;
      }

      showFeedback(`Nicht erkannt: „${cleanSpoken}“`);
    },
    [showFeedback, stopListening]
  );

  const startSession = useCallback(() => {
    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      setError("Spracherkennung wird von diesem Browser nicht unterstützt.");
      return;
    }

    setError(null);
    shouldKeepListeningRef.current = true;

    const recognition = new Ctor();
    recognition.lang = "de-DE";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal && result[0]) {
          handleTranscript(result[0].transcript);
        }
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setError("Mikrofonzugriff wurde blockiert.");
        stopListening();
      } else if (event.error === "audio-capture") {
        setError("Kein Mikrofon gefunden.");
        stopListening();
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        setError(`Sprachfehler: ${event.error}`);
      }
    };

    recognition.onend = () => {
      if (shouldKeepListeningRef.current) {
        try {
          recognition.start();
        } catch {
          shouldKeepListeningRef.current = false;
          setIsListening(false);
        }
      } else {
        setIsListening(false);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
      showFeedback("Sprachsteuerung aktiv (z.B. „Kapitel 3“ oder „Tab Analyse“)");
    } catch {
      shouldKeepListeningRef.current = false;
      setIsListening(false);
      setError("Sprachsteuerung konnte nicht gestartet werden.");
    }
  }, [handleTranscript, showFeedback, stopListening]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
      showFeedback("Sprachsteuerung deaktiviert");
    } else {
      startSession();
    }
  }, [isListening, showFeedback, startSession, stopListening]);

  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      if (feedbackTimerRef.current) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  const clearHistory = useCallback(() => {
    setCommandHistory([]);
  }, []);

  return {
    isSupported,
    isListening,
    lastCommand,
    commandHistory,
    error,
    toggleListening,
    stopListening,
    clearHistory,
  };
}
