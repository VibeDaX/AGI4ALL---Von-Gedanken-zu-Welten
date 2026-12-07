import { useCallback, useEffect, useRef, useState } from "react";

export interface ShortcutHandlers {
  onSelectTabIndex: (index: number) => void;
  onNavigatePrev: () => void;
  onNavigateNext: () => void;
  onToggleAudioPlay: () => void;
  onFocusSearch: () => void;
  onToggleVoiceControl: () => void;
  onToggleTheme: () => void;
  onToggleShortcutsHelp: () => void;
  isShortcutsHelpOpen: boolean;
  onCloseShortcutsHelp: () => void;
  onToggleAssistant: () => string;
  onToggleAssistantStt: () => string;
  onToggleAssistantLive: () => string;
  onToggleAssistantLiveMute: () => string | null;
  onSwitchAssistantMode: (mode: "chat" | "live") => string | null;
  onResetAssistant: () => string | null;
  onEscapeAction: () => boolean;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  return target.isContentEditable;
}

const TAB_LABELS = ["Übersicht", "Vortrag", "Fallbeispiele", "Analyse", "Wissen"];

export function useKeyboardShortcuts(handlers: ShortcutHandlers) {
  const [lastShortcut, setLastShortcut] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const handlersRef = useRef(handlers);

  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  const showFeedback = useCallback((label: string | null) => {
    if (!label) return;
    setLastShortcut(label);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setLastShortcut(null);
    }, 2200);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) return;

      const h = handlersRef.current;
      const lowerKey = e.key.toLowerCase();

      // Escape always works cleanly
      if (e.key === "Escape") {
        if (h.isShortcutsHelpOpen) {
          e.preventDefault();
          h.onCloseShortcutsHelp();
          return;
        }
        if (h.onEscapeAction()) {
          e.preventDefault();
          return;
        }
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        return;
      }

      // Alt+... Assistant Shortcuts work anywhere (including inside text inputs)
      if (e.altKey && !e.shiftKey) {
        if (e.code === "KeyA" || lowerKey === "a") {
          e.preventDefault();
          showFeedback(h.onToggleAssistant());
          return;
        }
        if (e.code === "KeyM" || lowerKey === "m") {
          e.preventDefault();
          showFeedback(h.onToggleAssistantStt());
          return;
        }
        if (e.code === "KeyL" || lowerKey === "l") {
          e.preventDefault();
          showFeedback(h.onToggleAssistantLive());
          return;
        }
        if (e.code === "KeyS" || lowerKey === "s") {
          const feedback = h.onToggleAssistantLiveMute();
          if (feedback) {
            e.preventDefault();
            showFeedback(feedback);
          }
          return;
        }
        if (e.code === "Digit1" || e.key === "1") {
          const feedback = h.onSwitchAssistantMode("chat");
          if (feedback) {
            e.preventDefault();
            showFeedback(feedback);
          }
          return;
        }
        if (e.code === "Digit2" || e.key === "2") {
          const feedback = h.onSwitchAssistantMode("live");
          if (feedback) {
            e.preventDefault();
            showFeedback(feedback);
          }
          return;
        }
        if (e.code === "KeyR" || lowerKey === "r") {
          const feedback = h.onResetAssistant();
          if (feedback) {
            e.preventDefault();
            showFeedback(feedback);
          }
          return;
        }
        return;
      }

      // Single-key shortcuts are ignored inside inputs, textareas, selects, sliders
      if (isEditableElement(e.target) || e.altKey) return;

      // "?" or "h" opens Shortcut Help
      if (e.key === "?" || (lowerKey === "h" && !e.shiftKey)) {
        e.preventDefault();
        h.onToggleShortcutsHelp();
        return;
      }

      if (h.isShortcutsHelpOpen) return;

      // Primary Tabs 1-5
      if (e.key >= "1" && e.key <= "5") {
        const idx = Number(e.key) - 1;
        e.preventDefault();
        h.onSelectTabIndex(idx);
        showFeedback(`Tab: ${TAB_LABELS[idx]}`);
        return;
      }

      // Directional navigation (Arrows or J/K)
      if (e.key === "ArrowRight" || lowerKey === "j") {
        e.preventDefault();
        h.onNavigateNext();
        return;
      }
      if (e.key === "ArrowLeft" || lowerKey === "k") {
        e.preventDefault();
        h.onNavigatePrev();
        return;
      }

      // Search focus "/"
      if (e.key === "/") {
        e.preventDefault();
        h.onFocusSearch();
        showFeedback("Suche fokussiert");
        return;
      }

      // Audio play/pause "P"
      if (lowerKey === "p") {
        e.preventDefault();
        h.onToggleAudioPlay();
        showFeedback("Audio umgeschaltet");
        return;
      }

      // Voice control "S"
      if (lowerKey === "s") {
        e.preventDefault();
        h.onToggleVoiceControl();
        showFeedback("Sprachsteuerung umgeschaltet");
        return;
      }

      // Dark/Light Theme "D"
      if (lowerKey === "d") {
        e.preventDefault();
        h.onToggleTheme();
        showFeedback("Farbschema gewechselt");
        return;
      }

      // Assistant quick single keys (outside inputs)
      if (lowerKey === "a") {
        e.preventDefault();
        showFeedback(h.onToggleAssistant());
        return;
      }
      if (lowerKey === "v") {
        e.preventDefault();
        showFeedback(h.onToggleAssistantStt());
        return;
      }
      if (lowerKey === "l") {
        e.preventDefault();
        showFeedback(h.onToggleAssistantLive());
        return;
      }
      if (lowerKey === "m") {
        const feedback = h.onToggleAssistantLiveMute();
        if (feedback) {
          e.preventDefault();
          showFeedback(feedback);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [showFeedback]);

  return {
    lastShortcut,
    clearShortcutFeedback: () => setLastShortcut(null),
  };
}
