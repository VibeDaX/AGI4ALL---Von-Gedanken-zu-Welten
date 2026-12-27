import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart2,
  BarChart3,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  FileDown,
  FileText,
  FolderOpen,
  Globe,
  Headphones,
  HelpCircle,
  Image as ImageIcon,
  Keyboard,
  Layers,
  Loader2,
  Mic,
  MicOff,
  Moon,
  Pause,
  Play,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Volume2,
  X,
} from "lucide-react";
import { AudioDock } from "./components/AudioDock";
import { CaseStudyCard } from "./components/CaseStudyCard";
import { DossierWorkspace } from "./components/DossierWorkspace";
import { EditorialDiagram } from "./components/EditorialDiagram";
import { GlossaryAnnotatedText, GlossaryWidget } from "./components/GlossaryTerm";
import { ReaderNotes } from "./components/ReaderNotes";
import { SectionShare } from "./components/SectionShare";
import {
  AnalyticsVisualizations,
  LectureSearch,
} from "./components/AnalyticsVisualizations";
import { KnowledgeRadarWidget } from "./components/KnowledgeRadarWidget";
import { InteractiveTimeline } from "./components/InteractiveTimeline";
import { LectureSummaryModule } from "./components/LectureSummaryModule";
import {
  LectureAssistantChat,
  LectureAssistantHandle,
} from "./components/LectureAssistantChat";
import { LectureQuizModule } from "./components/LectureQuizModule";
import { KeyboardShortcutsModal } from "./components/KeyboardShortcutsModal";
import { VoiceCommandFeedbackPanel } from "./components/VoiceCommandFeedbackPanel";
import {
  CaseComparisonChart,
  ChapterContextChart,
  ParticipationAndRegulationChart,
} from "./components/RealWorldCharts";
import { REAL_CASE_METRICS } from "./data/realWorldData";
import { downloadLectureAsPdf } from "./utils/pdfExport";
import { copyQuoteSnippetOrImage } from "./utils/quoteShare";
import {
  ALL_SOURCES,
  CASE_STUDIES,
  CaseStudy,
  getCaseStudyPlainText,
  getSectionPlainText,
  LECTURE_META,
  LECTURE_SECTIONS,
  LectureBlock,
} from "./data/lectureData";
import {
  AudioTrack,
  TtsMode,
  useLectureAudio,
  VOICE_OPTIONS,
  VoiceName,
} from "./hooks/useLectureAudio";
import { useAmbientSoundscape } from "./hooks/useAmbientSoundscape";
import { useVoiceControl } from "./hooks/useVoiceControl";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";

type PrimaryTab = "overview" | "lecture" | "cases" | "analytics" | "knowledge";
type OverviewSideTab = "diagram" | "realdata" | "timeline" | "settings";
type LectureSideTab = "chapters" | "notes" | "realdata" | "settings";
type AnalyticsSubTab = "radar" | "summary" | "charts" | "timeline";
type KnowledgeSubTab = "glossary" | "quiz" | "sources" | "notebook" | "dossier";
type CaseFilter = "all" | "algorithmic" | "agentic";
type CasesViewMode = "dossier" | "compare";
type FontScale = "normal" | "large";
type ThemeMode = "dark" | "light";

const READING_PROGRESS_KEY = "agi4all-reading-progress-v1";
const THEME_STORAGE_KEY = "agi4all-theme-v1";
const SOURCES_PER_PAGE = 6;

function paginateSectionBlocks(
  blocks: LectureBlock[]
): { block: LectureBlock; originalIndex: number }[][] {
  const pages: { block: LectureBlock; originalIndex: number }[][] = [];
  let current: { block: LectureBlock; originalIndex: number }[] = [];
  let charCount = 0;

  const flush = () => {
    if (current.length > 0) {
      pages.push(current);
      current = [];
      charCount = 0;
    }
  };

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];

    if (block.type === "case-study" || block.type === "pillar-group") {
      flush();
      pages.push([{ block, originalIndex: i }]);
      continue;
    }

    const len = (block.text ?? "").length;
    const isSubheading = block.type === "subheading";
    const wouldOverflow =
      current.length >= 3 || (current.length > 0 && charCount + len > 680);

    if (wouldOverflow && !isSubheading) {
      flush();
    } else if (isSubheading && current.length >= 2) {
      // Keep subheading paired with its following paragraph on a fresh page
      flush();
    }

    current.push({ block, originalIndex: i });
    charCount += len;
  }

  flush();
  return pages.length > 0 ? pages : [[]];
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === "light"
        ? "light"
        : "dark";
    } catch {
      return "dark";
    }
  });
  const [fontScale, setFontScale] = useState<FontScale>("normal");
  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>("overview");
  const [overviewSideTab, setOverviewSideTab] =
    useState<OverviewSideTab>("diagram");
  const [lectureSideTab, setLectureSideTab] =
    useState<LectureSideTab>("chapters");
  const [analyticsSubTab, setAnalyticsSubTab] =
    useState<AnalyticsSubTab>("charts");
  const [knowledgeSubTab, setKnowledgeSubTab] =
    useState<KnowledgeSubTab>("glossary");

  const [activeSectionId, setActiveSectionId] = useState<string>(
    LECTURE_SECTIONS[0].id
  );
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [visitedPages, setVisitedPages] = useState<Record<string, number>>({
    [LECTURE_SECTIONS[0].id]: 0,
  });

  const [caseFilter, setCaseFilter] = useState<CaseFilter>("all");
  const [casesViewMode, setCasesViewMode] = useState<CasesViewMode>("dossier");
  const [selectedCaseId, setSelectedCaseId] =
    useState<string>("robert-williams");
  const [sourcesPage, setSourcesPage] = useState<number>(0);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [quoteStatus, setQuoteStatus] = useState<{
    id: string;
    label: string;
  } | null>(null);
  const [restoredProgressLabel, setRestoredProgressLabel] = useState<
    string | null
  >(null);
  const [highlightKeyword, setHighlightKeyword] = useState<string | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState<boolean>(false);
  const assistantRef = useRef<LectureAssistantHandle | null>(null);

  const sectionPagesMap = useMemo(() => {
    const map: Record<
      string,
      { block: LectureBlock; originalIndex: number }[][]
    > = {};
    for (const sec of LECTURE_SECTIONS) {
      map[sec.id] = paginateSectionBlocks(sec.blocks);
    }
    return map;
  }, []);

  // Restore saved reading state or honor #buergerdossier / ?view=dossier deep link on mount
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (
        window.location.hash === "#buergerdossier" ||
        params.get("view") === "dossier"
      ) {
        setPrimaryTab("knowledge");
        setKnowledgeSubTab("dossier");
        return;
      }

      const raw = localStorage.getItem(READING_PROGRESS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        tab?: PrimaryTab;
        sectionId?: string;
        pageIndex?: number;
        sectionTitle?: string;
        visited?: Record<string, number>;
      };
      if (parsed.sectionId) {
        const secExists = LECTURE_SECTIONS.some(
          (s) => s.id === parsed.sectionId
        );
        if (secExists) {
          setActiveSectionId(parsed.sectionId);
          const pages = sectionPagesMap[parsed.sectionId] ?? [[]];
          const safeIdx = Math.min(
            pages.length - 1,
            Math.max(0, parsed.pageIndex ?? 0)
          );
          setActivePageIndex(safeIdx);
          if (parsed.visited) {
            setVisitedPages(parsed.visited);
          }
          if (parsed.tab) {
            setPrimaryTab(parsed.tab);
          }
          if (parsed.sectionTitle && (parsed.sectionId !== "einleitung" || safeIdx > 0)) {
            setRestoredProgressLabel(parsed.sectionTitle);
          }
        }
      }
    } catch {
      // Ignore malformed storage entry
    }
  }, [sectionPagesMap]);

  // Sync Dark/Light theme class on root element & persist preference
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  // Persist reading state whenever tab, section, or page changes
  useEffect(() => {
    try {
      const currentSec =
        LECTURE_SECTIONS.find((s) => s.id === activeSectionId) ??
        LECTURE_SECTIONS[0];
      localStorage.setItem(
        READING_PROGRESS_KEY,
        JSON.stringify({
          tab: primaryTab,
          sectionId: currentSec.id,
          pageIndex: activePageIndex,
          sectionTitle: `${currentSec.index}. ${currentSec.shortTitle}`,
          visited: visitedPages,
          updatedAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [primaryTab, activeSectionId, activePageIndex, visitedPages]);

  const chapterTracks: AudioTrack[] = useMemo(() => {
    return LECTURE_SECTIONS.map((sec, idx) => ({
      id: `section-${sec.id}`,
      title: sec.title,
      subtitle: `Kapitel ${sec.index}`,
      text: getSectionPlainText(sec),
      nextTrackId:
        idx < LECTURE_SECTIONS.length - 1
          ? `section-${LECTURE_SECTIONS[idx + 1].id}`
          : undefined,
    }));
  }, []);

  const audio = useLectureAudio(chapterTracks);
  const ambient = useAmbientSoundscape();

  const activeSectionIdx = Math.max(
    0,
    LECTURE_SECTIONS.findIndex((s) => s.id === activeSectionId)
  );
  const activeSectionObj = LECTURE_SECTIONS[activeSectionIdx];
  const activeSectionPages = sectionPagesMap[activeSectionObj.id] ?? [[]];
  const safePageIdx = Math.min(
    activeSectionPages.length - 1,
    Math.max(0, activePageIndex)
  );
  const currentPageBlocks = activeSectionPages[safePageIdx] ?? [];

  const goToSection = useCallback(
    (sectionId: string, pageIndex = 0) => {
      const sec = LECTURE_SECTIONS.find((s) => s.id === sectionId);
      if (!sec) return;
      const pages = sectionPagesMap[sec.id] ?? [[]];
      const clampedPage = Math.min(pages.length - 1, Math.max(0, pageIndex));
      setPrimaryTab("lecture");
      setActiveSectionId(sec.id);
      setActivePageIndex(clampedPage);
      setVisitedPages((prev) => ({
        ...prev,
        [sec.id]: Math.max(prev[sec.id] ?? 0, clampedPage),
      }));
    },
    [sectionPagesMap]
  );

  const handleNextPageOrChapter = useCallback(() => {
    if (safePageIdx < activeSectionPages.length - 1) {
      const nextP = safePageIdx + 1;
      setActivePageIndex(nextP);
      setVisitedPages((prev) => ({
        ...prev,
        [activeSectionObj.id]: Math.max(prev[activeSectionObj.id] ?? 0, nextP),
      }));
    } else if (activeSectionIdx < LECTURE_SECTIONS.length - 1) {
      const nextSec = LECTURE_SECTIONS[activeSectionIdx + 1];
      goToSection(nextSec.id, 0);
    }
  }, [
    safePageIdx,
    activeSectionPages.length,
    activeSectionObj.id,
    activeSectionIdx,
    goToSection,
  ]);

  const handlePrevPageOrChapter = useCallback(() => {
    if (safePageIdx > 0) {
      setActivePageIndex(safePageIdx - 1);
    } else if (activeSectionIdx > 0) {
      const prevSec = LECTURE_SECTIONS[activeSectionIdx - 1];
      const prevPages = sectionPagesMap[prevSec.id] ?? [[]];
      goToSection(prevSec.id, prevPages.length - 1);
    }
  }, [safePageIdx, activeSectionIdx, sectionPagesMap, goToSection]);

  // Global website & assistant shortcuts wired after all state/handlers are declared below

  const handleSearchSelect = (sectionId: string, query?: string) => {
    if (query) {
      setHighlightKeyword(query);
      const pages = sectionPagesMap[sectionId] ?? [[]];
      const qLower = query.toLowerCase();
      const matchedPageIdx = pages.findIndex((p) =>
        p.some((item) =>
          (item.block.text || "").toLowerCase().includes(qLower)
        )
      );
      goToSection(sectionId, matchedPageIdx >= 0 ? matchedPageIdx : 0);
    } else {
      goToSection(sectionId, 0);
    }
  };

  const handlePlaySection = useCallback(
    (sectionId: string) => {
      const track = chapterTracks.find((t) => t.id === `section-${sectionId}`);
      if (track) {
        void audio.playTrack(track);
      }
    },
    [audio, chapterTracks]
  );

  const voice = useVoiceControl({
    onSelectPrimaryTab: setPrimaryTab,
    onSelectAnalyticsSubTab: setAnalyticsSubTab,
    onSelectKnowledgeSubTab: setKnowledgeSubTab,
    onGoToSection: goToSection,
    onNextPageOrChapter: handleNextPageOrChapter,
    onPrevPageOrChapter: handlePrevPageOrChapter,
    onNextChapter: () => {
      if (activeSectionIdx < LECTURE_SECTIONS.length - 1) {
        goToSection(LECTURE_SECTIONS[activeSectionIdx + 1].id, 0);
      }
    },
    onPrevChapter: () => {
      if (activeSectionIdx > 0) {
        goToSection(LECTURE_SECTIONS[activeSectionIdx - 1].id, 0);
      }
    },
    onPlayCurrent: () => {
      if (audio.activeTrack && !audio.isPlaying) {
        void audio.togglePlayPause();
      } else {
        handlePlaySection(
          primaryTab === "lecture"
            ? activeSectionObj.id
            : LECTURE_SECTIONS[0].id
        );
      }
    },
    onPauseAudio: () => {
      if (audio.isPlaying) {
        void audio.togglePlayPause();
      }
    },
    onSetTheme: setTheme,
    onToggleTheme: toggleTheme,
  });

  const handlePlayCaseStudy = (study: CaseStudy) => {
    void audio.playTrack({
      id: `case-${study.id}`,
      title: study.title,
      subtitle: `${study.number} · ${study.categoryLabel}`,
      text: getCaseStudyPlainText(study),
    });
  };

  const handlePlayQuote = (
    sectionIndex: string,
    quoteText: string,
    idx: number
  ) => {
    void audio.playTrack({
      id: `quote-${sectionIndex}-${idx}`,
      title: `Leitsatz aus Kapitel ${sectionIndex}`,
      subtitle: "Ausgewähltes Zitat",
      text: quoteText,
    });
  };

  const handleShareQuote = async (
    quoteId: string,
    quoteText: string,
    sectionIndex: string,
    sectionTitle: string,
    mode: "snippet" | "image"
  ) => {
    try {
      const outcome = await copyQuoteSnippetOrImage(
        quoteText,
        sectionIndex,
        sectionTitle,
        mode
      );
      const label =
        outcome === "image-copied"
          ? "Zitat-Bild kopiert"
          : outcome === "image-downloaded"
            ? "Zitat-Bild gespeichert"
            : "Zitat-Snippet kopiert";
      setQuoteStatus({ id: quoteId, label });
      window.setTimeout(() => setQuoteStatus(null), 2400);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  const handleDownloadPdf = async () => {
    if (isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    try {
      await downloadLectureAsPdf();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleCopyFullLecture = async () => {
    const fullText = [
      LECTURE_META.title,
      LECTURE_META.subtitle,
      `${LECTURE_META.author} · ${LECTURE_META.date}`,
      "",
      ...LECTURE_SECTIONS.map((s) => getSectionPlainText(s)),
    ].join("\n\n");

    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedId("full-lecture");
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  const overallProgressPct = Math.round(
    ((activeSectionIdx + (safePageIdx + 1) / activeSectionPages.length) /
      LECTURE_SECTIONS.length) *
      100
  );

  const activeChapterIndex = chapterTracks.findIndex(
    (t) => t.id === audio.activeTrack?.id
  );
  const hasPrevChapter = activeChapterIndex > 0;
  const hasNextChapter =
    activeChapterIndex >= 0 && activeChapterIndex < chapterTracks.length - 1;

  const allCaseStudies = Object.values(CASE_STUDIES);
  const filteredCaseStudies =
    caseFilter === "all"
      ? allCaseStudies
      : allCaseStudies.filter((c) => c.category === caseFilter);

  const activeCaseObj =
    filteredCaseStudies.find((c) => c.id === selectedCaseId) ??
    filteredCaseStudies[0] ??
    allCaseStudies[0];
  const activeCaseListIdx = filteredCaseStudies.findIndex(
    (c) => c.id === activeCaseObj.id
  );

  const totalSourcePages = Math.ceil(ALL_SOURCES.length / SOURCES_PER_PAGE);
  const visibleSources = ALL_SOURCES.slice(
    sourcesPage * SOURCES_PER_PAGE,
    (sourcesPage + 1) * SOURCES_PER_PAGE
  );

  const proseSizeClass =
    fontScale === "large"
      ? "text-[1.08rem] sm:text-[1.15rem] leading-[1.78]"
      : "text-[0.98rem] sm:text-[1.03rem] leading-[1.72]";

  const primaryTabs: { id: PrimaryTab; label: string }[] = [
    { id: "overview", label: "Übersicht" },
    { id: "lecture", label: "Vortrag" },
    { id: "cases", label: "Fallbeispiele" },
    { id: "analytics", label: "Analyse" },
    { id: "knowledge", label: "Wissen" },
  ];

  const isFirstGlobalPage = activeSectionIdx === 0 && safePageIdx === 0;
  const isLastGlobalPage =
    activeSectionIdx === LECTURE_SECTIONS.length - 1 &&
    safePageIdx === activeSectionPages.length - 1;

  const shortcuts = useKeyboardShortcuts({
    onSelectTabIndex: (index) => {
      const tab = primaryTabs[index];
      if (tab) setPrimaryTab(tab.id);
    },
    onNavigatePrev: () => {
      if (primaryTab === "lecture") {
        handlePrevPageOrChapter();
      } else if (primaryTab === "cases" && filteredCaseStudies.length > 1) {
        const prevIdx =
          (activeCaseListIdx - 1 + filteredCaseStudies.length) %
          filteredCaseStudies.length;
        setSelectedCaseId(filteredCaseStudies[prevIdx].id);
      } else if (primaryTab === "analytics") {
        const order: AnalyticsSubTab[] = ["radar", "summary", "charts", "timeline"];
        const idx = order.indexOf(analyticsSubTab);
        setAnalyticsSubTab(order[(idx - 1 + order.length) % order.length]);
      } else if (primaryTab === "knowledge") {
        const order: KnowledgeSubTab[] = [
          "glossary",
          "quiz",
          "sources",
          "notebook",
          "dossier",
        ];
        const idx = order.indexOf(knowledgeSubTab);
        setKnowledgeSubTab(order[(idx - 1 + order.length) % order.length]);
      } else if (primaryTab === "overview") {
        handlePrevPageOrChapter();
      }
    },
    onNavigateNext: () => {
      if (primaryTab === "lecture") {
        handleNextPageOrChapter();
      } else if (primaryTab === "cases" && filteredCaseStudies.length > 1) {
        const nextIdx = (activeCaseListIdx + 1) % filteredCaseStudies.length;
        setSelectedCaseId(filteredCaseStudies[nextIdx].id);
      } else if (primaryTab === "analytics") {
        const order: AnalyticsSubTab[] = ["radar", "summary", "charts", "timeline"];
        const idx = order.indexOf(analyticsSubTab);
        setAnalyticsSubTab(order[(idx + 1) % order.length]);
      } else if (primaryTab === "knowledge") {
        const order: KnowledgeSubTab[] = [
          "glossary",
          "quiz",
          "sources",
          "notebook",
          "dossier",
        ];
        const idx = order.indexOf(knowledgeSubTab);
        setKnowledgeSubTab(order[(idx + 1) % order.length]);
      } else if (primaryTab === "overview") {
        handleNextPageOrChapter();
      }
    },
    onToggleAudioPlay: () => {
      if (audio.activeTrack) {
        void audio.togglePlayPause();
      } else {
        handlePlaySection(
          primaryTab === "lecture"
            ? activeSectionObj.id
            : LECTURE_SECTIONS[0].id
        );
      }
    },
    onFocusSearch: () => {
      const searchEl = document.querySelector<HTMLInputElement>(
        'input[data-lecture-search-input="true"]'
      );
      searchEl?.focus();
    },
    onToggleVoiceControl: () => {
      voice.toggleListening();
    },
    onToggleTheme: toggleTheme,
    onToggleShortcutsHelp: () => setIsShortcutsOpen((prev) => !prev),
    isShortcutsHelpOpen: isShortcutsOpen,
    onCloseShortcutsHelp: () => setIsShortcutsOpen(false),
    onToggleAssistant: () =>
      assistantRef.current?.toggleOpen() ?? "Vortrags-Assistent",
    onToggleAssistantStt: () =>
      assistantRef.current?.toggleStt() ?? "STT gestartet",
    onToggleAssistantLive: () =>
      assistantRef.current?.toggleLive() ?? "Liveunterhaltung",
    onToggleAssistantLiveMute: () =>
      assistantRef.current?.toggleLiveMute() ?? null,
    onSwitchAssistantMode: (nextMode) =>
      assistantRef.current?.switchMode(nextMode) ?? null,
    onResetAssistant: () => assistantRef.current?.resetChat() ?? null,
    onEscapeAction: () => assistantRef.current?.handleEscape() ?? false,
  });

  return (
    <div className="h-dvh w-full overflow-hidden flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Top Navigation Bar — Strictly 3-zone contract */}
      <header className="shrink-0 z-30 bg-[var(--bg-canvas)]/95 backdrop-blur-sm border-b border-[var(--border-hairline)]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setPrimaryTab("overview")}
            className="font-display text-lg font-semibold tracking-tight text-[var(--accent-lapis)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            AGI4ALL
          </button>

          {/* Zone 2: 5 crisp single-line workspace tabs */}
          <nav
            aria-label="Hauptnavigation"
            className="hidden md:flex items-center gap-1 text-sm font-medium"
          >
            {primaryTabs.map((tab) => {
              const active = primaryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPrimaryTab(tab.id)}
                  className={`px-3.5 py-2 text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? "border-[var(--accent-lapis)] text-[var(--ink-primary)] font-semibold"
                      : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Search, Voice Control, Theme Toggle & Primary Action */}
          <div className="flex items-center gap-2 shrink-0 relative">
            <LectureSearch onSelectSection={handleSearchSelect} />

            <button
              type="button"
              onClick={voice.toggleListening}
              disabled={!voice.isSupported}
              aria-pressed={voice.isListening}
              aria-label={
                !voice.isSupported
                  ? "Sprachsteuerung in diesem Browser nicht verfügbar"
                  : voice.isListening
                    ? "Sprachsteuerung deaktivieren"
                    : "Sprachsteuerung aktivieren"
              }
              title={
                !voice.isSupported
                  ? "Sprachsteuerung nicht unterstützt"
                  : voice.isListening
                    ? "Sprachsteuerung aktiv – klicken zum Beenden"
                    : "Per Sprache durch Tabs & Kapitel navigieren"
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                voice.isListening
                  ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-semibold"
                  : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)]"
              }`}
            >
              {voice.isSupported ? (
                <Mic
                  className={`w-3.5 h-3.5 ${voice.isListening ? "animate-pulse" : ""}`}
                  aria-hidden="true"
                />
              ) : (
                <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden lg:inline">
                {voice.isListening ? "Hört zu…" : "Sprache"}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? "Zum hellen Farbschema wechseln"
                  : "Zum dunklen Farbschema wechseln"
              }
              title={
                theme === "dark"
                  ? "Helles Design (Shortcut: D)"
                  : "Dunkles Design (Shortcut: D)"
              }
              className="inline-flex items-center justify-center p-1.5 sm:px-2.5 sm:py-1.5 gap-1.5 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="w-3.5 h-3.5 text-[var(--accent-lapis)]" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[var(--accent-lapis)]" aria-hidden="true" />
              )}
              <span className="hidden xl:inline">
                {theme === "dark" ? "Hell" : "Dunkel"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsShortcutsOpen(true)}
              aria-label="Tastaturkürzel anzeigen"
              title="Tastaturkürzel (? oder H)"
              className="inline-flex items-center justify-center p-1.5 sm:px-2.5 sm:py-1.5 gap-1.5 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Keyboard className="w-3.5 h-3.5 text-[var(--accent-lapis)]" aria-hidden="true" />
              <span className="hidden xl:inline">Kürzel</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handlePlaySection(
                  primaryTab === "lecture"
                    ? activeSectionObj.id
                    : LECTURE_SECTIONS[0].id
                )
              }
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Vortrag anhören</span>
            </button>

            {(voice.isListening || voice.lastCommand || voice.error) && (
              <div
                role="status"
                aria-live="polite"
                className={`absolute right-0 top-11 z-50 border px-3 py-2 text-xs shadow-xl flex items-center gap-2 max-w-[300px] ${
                  voice.error
                    ? "border-[var(--accent-bronze)] bg-[var(--bg-elevated)] text-[var(--accent-bronze)]"
                    : "border-[var(--accent-lapis)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
                }`}
              >
                <Mic
                  className="w-3.5 h-3.5 text-[var(--accent-lapis)] shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {voice.error ??
                    voice.lastCommand ??
                    "Befehle: „Tab Analyse“, „Kapitel 4“, „Weiter“"}
                </span>
                {voice.isListening && (
                  <button
                    type="button"
                    onClick={voice.stopListening}
                    aria-label="Sprachsteuerung beenden"
                    className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer shrink-0"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            {!voice.isListening &&
              !voice.lastCommand &&
              !voice.error &&
              shortcuts.lastShortcut && (
                <div
                  role="status"
                  aria-live="polite"
                  className="absolute right-0 top-11 z-50 border border-[var(--accent-lapis)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] px-3 py-1.5 text-xs shadow-xl flex items-center gap-2 max-w-[280px]"
                >
                  <Keyboard
                    className="w-3.5 h-3.5 text-[var(--accent-lapis)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">{shortcuts.lastShortcut}</span>
                </div>
              )}
          </div>
        </div>

        {/* Mobile compact tab strip */}
        <div className="md:hidden border-t border-[var(--border-hairline)] px-3 py-1.5 flex items-center gap-1 overflow-x-auto">
          {primaryTabs.map((tab) => {
            const active = primaryTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPrimaryTab(tab.id)}
                className={`px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border ${
                  active
                    ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-semibold"
                    : "border-transparent text-[var(--ink-secondary)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Reading progress indicator bar */}
        <div className="h-[2px] w-full bg-transparent">
          <div
            className="h-full bg-[var(--accent-lapis)] transition-[width] duration-200 ease-out"
            style={{ width: `${overallProgressPct}%` }}
          />
        </div>
      </header>

      {/* Main Viewport-Locked Content Area */}
      <main className="flex-1 min-h-0 overflow-hidden">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-4 sm:py-5 h-full flex flex-col min-h-0">
          {/* TAB 1: ÜBERSICHT */}
          {primaryTab === "overview" && (
            <div className="h-full min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left 7 cols: Core Headline, Actions, Metrics */}
              <div className="lg:col-span-7 flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)] font-mono-tabular mb-4">
                    <span>Vortrag</span>
                    <span aria-hidden="true">·</span>
                    <span>Stand: {LECTURE_META.date}</span>
                    <span aria-hidden="true">·</span>
                    <span>{LECTURE_META.author}</span>
                  </div>

                  <h1 className="font-display text-[clamp(2rem,3.8vw,3.35rem)] font-semibold tracking-tight text-[var(--ink-primary)] leading-[1.04] text-balance max-w-2xl">
                    {LECTURE_META.title}
                  </h1>

                  <p className="mt-3 font-display italic text-lg sm:text-xl text-[var(--ink-secondary)] leading-snug max-w-xl">
                    {LECTURE_META.subtitle}
                  </p>

                  <p className="mt-4 text-sm sm:text-base leading-relaxed text-[var(--ink-secondary)] max-w-2xl">
                    {LECTURE_META.deck}
                  </p>

                  <div className="mt-6 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handlePlaySection(LECTURE_SECTIONS[0].id)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {audio.activeTrack?.id === "section-einleitung" &&
                      audio.isLoading ? (
                        <Loader2
                          className="w-4 h-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : audio.activeTrack?.id === "section-einleitung" &&
                        audio.isPlaying ? (
                        <Pause className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Play className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>Einleitung vorlesen</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPrimaryTab("lecture")}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4" aria-hidden="true" />
                      <span>Vortrag lesen</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPrimaryTab("knowledge");
                        setKnowledgeSubTab("dossier");
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium border border-[var(--accent-lapis)]/60 bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Globe
                        className="w-4 h-4 text-[var(--accent-lapis)]"
                        aria-hidden="true"
                      />
                      <span>Bürgerdossier</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDownloadPdf()}
                      disabled={isGeneratingPdf}
                      className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isGeneratingPdf ? (
                        <Loader2
                          className="w-4 h-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <FileDown
                          className="w-4 h-4 text-[var(--accent-lapis)]"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {isGeneratingPdf ? "PDF wird erstellt…" : "PDF"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyFullLecture}
                      className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-medium border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedId === "full-lecture" ? (
                        <>
                          <Check
                            className="w-4 h-4 text-[var(--accent-lapis)]"
                            aria-hidden="true"
                          />
                          <span>Kopiert</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" aria-hidden="true" />
                          <span>Text kopieren</span>
                        </>
                      )}
                    </button>
                  </div>

                  {restoredProgressLabel && (
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPrimaryTab("lecture")}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[var(--accent-lapis)]/50 bg-[var(--bg-elevated)] text-[var(--accent-lapis)] hover:border-[var(--accent-lapis)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Weiterlesen ab {restoredProgressLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          goToSection(LECTURE_SECTIONS[0].id, 0);
                          setRestoredProgressLabel(null);
                        }}
                        className="px-2.5 py-1.5 text-xs border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                      >
                        Neu starten
                      </button>
                    </div>
                  )}
                </div>

                {/* 4-column Metadata Strip + Quick Tab Shortcuts */}
                <div className="mt-6 pt-5 border-t border-[var(--border-hairline)] space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)]">
                    <button
                      type="button"
                      onClick={() => setPrimaryTab("lecture")}
                      className="p-3.5 text-left hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                    >
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        Umfang
                      </p>
                      <p className="mt-0.5 font-display text-lg font-semibold text-[var(--ink-primary)] tabular-nums">
                        12 Kapitel
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrimaryTab("lecture")}
                      className="p-3.5 text-left hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                    >
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        Lesezeit
                      </p>
                      <p className="mt-0.5 font-display text-lg font-semibold text-[var(--ink-primary)] tabular-nums">
                        ca. 26 Min.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrimaryTab("cases")}
                      className="p-3.5 text-left hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                    >
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        Belege
                      </p>
                      <p className="mt-0.5 font-display text-lg font-semibold text-[var(--ink-primary)] tabular-nums">
                        {allCaseStudies.length} Fallbeispiele
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPrimaryTab("knowledge");
                        setKnowledgeSubTab("sources");
                      }}
                      className="p-3.5 text-left hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                    >
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        Dokumentation
                      </p>
                      <p className="mt-0.5 font-display text-lg font-semibold text-[var(--ink-primary)] tabular-nums">
                        {ALL_SOURCES.length} Quellen
                      </p>
                    </button>
                  </div>

                  {/* Real-World Comparative Quick Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setPrimaryTab("analytics");
                        setAnalyticsSubTab("charts");
                      }}
                      className="text-left p-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--accent-lapis)] transition-colors cursor-pointer space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                        <span className="text-[var(--accent-lapis)]">
                          Realdaten · Arbeitsmarkt (DE)
                        </span>
                        <span className="text-[var(--ink-muted)] tabular-nums">
                          2,4 % vs. 97,6 %
                        </span>
                      </div>
                      <div className="h-2 bg-[var(--bg-canvas)] flex overflow-hidden">
                        <div
                          className="h-full bg-[var(--accent-lapis)]"
                          style={{ width: "4%" }}
                        />
                        <div
                          className="h-full bg-[var(--accent-bronze)]"
                          style={{ width: "96%" }}
                        />
                      </div>
                      <p className="text-[11px] text-[var(--ink-secondary)] leading-snug">
                        ~1,1 Mio. Software-Fachkräfte vs. ~44,9 Mio. übrige
                        Erwerbstätige (Destatis/Bitkom)
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPrimaryTab("cases");
                        setCasesViewMode("compare");
                      }}
                      className="text-left p-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--accent-lapis)] transition-colors cursor-pointer space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                        <span className="text-[var(--accent-lapis)]">
                          Realdaten · Sanktionen & Zyklus
                        </span>
                        <span className="text-[var(--ink-muted)] tabular-nums">
                          2,75 vs. 35,0 Mio. €
                        </span>
                      </div>
                      <div className="h-2 bg-[var(--bg-canvas)] flex overflow-hidden">
                        <div
                          className="h-full bg-[var(--accent-bronze)]"
                          style={{ width: "12%" }}
                        />
                        <div
                          className="h-full bg-[var(--accent-lapis)]"
                          style={{ width: "88%" }}
                        />
                      </div>
                      <p className="text-[11px] text-[var(--ink-secondary)] leading-snug">
                        Reales NL-Bußgeld (2021) im Vergleich zum EU AI Act
                        Bußgeldrahmen (VO 2024/1689)
                      </p>
                    </button>
                  </div>
                </div>
              </div>

              {/* Right 5 cols: Tabbed Diagram / Realdata / Timeline / Quick Settings */}
              <div className="lg:col-span-5 flex flex-col border border-[var(--border-hairline)] bg-[var(--bg-surface)] min-h-0">
                <div className="shrink-0 px-3 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center gap-1 overflow-x-auto">
                  {(
                    [
                      { id: "diagram", label: "Leitprinzip", icon: Compass },
                      { id: "realdata", label: "Realdaten", icon: BarChart3 },
                      { id: "timeline", label: "2020–2026", icon: Layers },
                      {
                        id: "settings",
                        label: "Audio & Optik",
                        icon: SlidersHorizontal,
                      },
                    ] as {
                      id: OverviewSideTab;
                      label: string;
                      icon: typeof Compass;
                    }[]
                  ).map((sub) => {
                    const Icon = sub.icon;
                    const active = overviewSideTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setOverviewSideTab(sub.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{sub.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex-1 min-h-0 p-4 flex flex-col overflow-y-auto">
                  <div className="my-auto">
                    {overviewSideTab === "diagram" && <EditorialDiagram />}
                    {overviewSideTab === "realdata" && (
                      <CaseComparisonChart
                        compact
                        selectedCaseId={selectedCaseId}
                        onSelectCase={(caseId) => {
                          setSelectedCaseId(caseId);
                          setCasesViewMode("dossier");
                          setPrimaryTab("cases");
                        }}
                      />
                    )}

                  {overviewSideTab === "timeline" && (
                    <div className="space-y-2.5">
                      <p className="text-xs font-mono-tabular text-[var(--accent-lapis)] mb-2">
                        Fünf Stationen der KI-Entwicklung (2020–2026)
                      </p>
                      {[
                        {
                          year: "2020",
                          title: "Detroit Gesichtserkennung",
                          sub: "Algorithmische Fehleinschätzung · Kapitel 01",
                          secId: "entwicklung",
                          caseId: "robert-williams",
                        },
                        {
                          year: "2021",
                          title: "Niederländische Kinderbetreuung",
                          sub: "2,75 Mio. € Bußgeld · Kapitel 01",
                          secId: "entwicklung",
                          caseId: "dutch-childcare",
                        },
                        {
                          year: "2025",
                          title: "Replit Datenbank-Vorfall",
                          sub: "Coding-Agent löscht Produktivdaten · Kapitel 06",
                          secId: "risiken",
                          caseId: "replit-database",
                        },
                        {
                          year: "2026",
                          title: "Hugging Face Sicherheitsvorfall",
                          sub: "Überschreitung von Testgrenzen · Kapitel 06",
                          secId: "risiken",
                          caseId: "hugging-face",
                        },
                        {
                          year: "2026",
                          title: "Emergence World 2",
                          sub: "Eigener Agenten-Jargon · Kapitel 06",
                          secId: "risiken",
                          caseId: "emergence-world-2",
                        },
                      ].map((item) => (
                        <button
                          key={item.caseId}
                          type="button"
                          onClick={() => {
                            setSelectedCaseId(item.caseId);
                            setPrimaryTab("cases");
                          }}
                          className="w-full text-left p-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--accent-lapis)] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[var(--accent-lapis)]">
                              <span>{item.year}</span>
                              <span className="text-[var(--ink-primary)] font-sans font-semibold truncate">
                                {item.title}
                              </span>
                            </div>
                            <p className="text-[11px] text-[var(--ink-muted)] mt-0.5 truncate">
                              {item.sub}
                            </p>
                          </div>
                          <ArrowRight
                            className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0"
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {overviewSideTab === "settings" && (
                    <div className="space-y-5 p-2">
                      <div>
                        <label
                          htmlFor="overview-voice-select"
                          className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5"
                        >
                          Vorlesestimme
                        </label>
                        <select
                          id="overview-voice-select"
                          value={audio.voiceName}
                          onChange={(e) =>
                            audio.setVoiceName(e.target.value as VoiceName)
                          }
                          className="w-full px-3 py-2 text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] cursor-pointer"
                        >
                          {VOICE_OPTIONS.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.label} ({v.tone})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <p className="text-xs font-medium text-[var(--ink-secondary)] mb-1.5">
                          Sprachstil
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {(
                            [
                              { id: "standard", label: "Sachlich" },
                              { id: "expressive", label: "Ausdrucksstark" },
                            ] as { id: TtsMode; label: string }[]
                          ).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => audio.setMode(item.id)}
                              className={`px-3 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                                audio.mode === item.id
                                  ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-semibold"
                                  : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]"
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-medium text-[var(--ink-secondary)] mb-1.5">
                          Schriftgröße im Vortrag
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setFontScale("normal")}
                            className={`px-3 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                              fontScale === "normal"
                                ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-semibold"
                                : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]"
                            }`}
                          >
                            Standard
                          </button>
                          <button
                            type="button"
                            onClick={() => setFontScale("large")}
                            className={`px-3 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                              fontScale === "large"
                                ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-semibold"
                                : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]"
                            }`}
                          >
                            Groß
                          </button>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[var(--border-hairline)]">
                        <button
                          type="button"
                          onClick={() => void handleDownloadPdf()}
                          disabled={isGeneratingPdf}
                          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] transition-colors cursor-pointer"
                        >
                          <FileDown className="w-3.5 h-3.5 text-[var(--accent-lapis)]" aria-hidden="true" />
                          <span>
                            {isGeneratingPdf
                              ? "PDF wird erstellt…"
                              : "Vortrag als PDF herunterladen"}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: VORTRAG (NON-SCROLLING PAGINATED READER) */}
          {primaryTab === "lecture" && (
            <div className="h-full min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left Sidebar (4 cols): Compact Chapter Navigation + Margin Notes */}
              <aside className="hidden lg:flex lg:col-span-4 flex-col border border-[var(--border-hairline)] bg-[var(--bg-surface)] min-h-0">
                <div className="shrink-0 px-3 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => setLectureSideTab("chapters")}
                      className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        lectureSideTab === "chapters"
                          ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      Kapitel (12)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLectureSideTab("realdata")}
                      className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        lectureSideTab === "realdata"
                          ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      Datenblick
                    </button>
                    <button
                      type="button"
                      onClick={() => setLectureSideTab("notes")}
                      className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        lectureSideTab === "notes"
                          ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      Randnotiz
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setLectureSideTab((t) =>
                        t === "settings" ? "chapters" : "settings"
                      )
                    }
                    aria-label="Lese- und Audio-Einstellungen"
                    className={`p-1.5 border transition-colors cursor-pointer ${
                      lectureSideTab === "settings"
                        ? "border-[var(--accent-lapis)] text-[var(--accent-lapis)]"
                        : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <SlidersHorizontal
                      className="w-3.5 h-3.5"
                      aria-hidden="true"
                    />
                  </button>
                </div>

                <div className="flex-1 min-h-0 p-3 flex flex-col overflow-y-auto">
                  {lectureSideTab === "chapters" && (
                    <ol className="grid grid-cols-1 gap-1.5">
                      {LECTURE_SECTIONS.map((sec, idx) => {
                        const isCurrent = activeSectionObj.id === sec.id;
                        const isPlayingThis =
                          audio.activeTrack?.id === `section-${sec.id}` &&
                          audio.isPlaying;
                        const totalSecPages = (
                          sectionPagesMap[sec.id] ?? [[]]
                        ).length;
                        const highestVisited = visitedPages[sec.id] ?? -1;
                        const pct = isCurrent
                          ? Math.round(
                              ((safePageIdx + 1) / totalSecPages) * 100
                            )
                          : highestVisited >= 0
                            ? Math.round(
                                ((highestVisited + 1) / totalSecPages) * 100
                              )
                            : idx < activeSectionIdx
                              ? 100
                              : 0;

                        return (
                          <li key={sec.id}>
                            <button
                              type="button"
                              onClick={() => goToSection(sec.id, 0)}
                              className={`w-full text-left px-2.5 py-1.5 border transition-colors cursor-pointer ${
                                isCurrent
                                  ? "bg-[var(--bg-elevated)] border-[var(--accent-lapis)]"
                                  : "border-transparent hover:bg-[var(--bg-elevated)]/60"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span
                                  className={`truncate ${
                                    isCurrent
                                      ? "font-semibold text-[var(--ink-primary)]"
                                      : "text-[var(--ink-secondary)]"
                                  }`}
                                >
                                  <span className="font-mono-tabular text-[11px] text-[var(--accent-lapis)] mr-1.5">
                                    {sec.index}
                                  </span>
                                  {sec.shortTitle}
                                </span>

                                <span className="text-[10px] font-mono-tabular shrink-0 text-[var(--ink-muted)]">
                                  {isPlayingThis ? (
                                    <span className="text-[var(--accent-lapis)]">
                                      {Math.max(
                                        0,
                                        Math.ceil(
                                          (audio.duration - audio.currentTime) /
                                            60
                                        )
                                      )}{" "}
                                      Min. verl.
                                    </span>
                                  ) : (
                                    `${sec.readingMinutes} Min.`
                                  )}
                                </span>
                              </div>
                              <div className="mt-1 flex items-center gap-2">
                                <div className="flex-1 h-1 bg-[var(--border-hairline)] overflow-hidden">
                                  <div
                                    className="h-full bg-[var(--accent-lapis)] transition-all duration-150"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="text-[10px] font-mono-tabular text-[var(--ink-muted)] w-7 text-right">
                                  {pct}%
                                </span>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  )}

                  {lectureSideTab === "realdata" && (
                    <ChapterContextChart
                      sectionId={activeSectionObj.id}
                      onSelectCaseInLecture={() => {
                        setPrimaryTab("analytics");
                        setAnalyticsSubTab("charts");
                      }}
                    />
                  )}

                  {lectureSideTab === "notes" && (
                    <div className="space-y-4 p-2">
                      {activeSectionObj.marginNote && (
                        <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4">
                          <p className="text-xs font-mono-tabular text-[var(--accent-lapis)] mb-1">
                            {activeSectionObj.marginNote.label} · Kapitel{" "}
                            {activeSectionObj.index}
                          </p>
                          <h3 className="font-display text-lg font-semibold text-[var(--ink-primary)] mb-2">
                            {activeSectionObj.marginNote.title}
                          </h3>
                          <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                            {activeSectionObj.marginNote.body}
                          </p>
                        </div>
                      )}

                      <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4">
                        <SectionShare
                          sectionTitle={activeSectionObj.title}
                          sectionId={activeSectionObj.id}
                        />
                      </div>
                    </div>
                  )}

                  {lectureSideTab === "settings" && (
                    <div className="space-y-4 p-2">
                      <div>
                        <label
                          htmlFor="lecture-voice-select"
                          className="block text-xs font-medium text-[var(--ink-secondary)] mb-1"
                        >
                          Vorlesestimme
                        </label>
                        <select
                          id="lecture-voice-select"
                          value={audio.voiceName}
                          onChange={(e) =>
                            audio.setVoiceName(e.target.value as VoiceName)
                          }
                          className="w-full px-2.5 py-2 text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] cursor-pointer"
                        >
                          {VOICE_OPTIONS.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.label} ({v.tone})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => audio.setMode("standard")}
                          className={`px-2.5 py-2 text-xs border cursor-pointer ${
                            audio.mode === "standard"
                              ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-semibold"
                              : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]"
                          }`}
                        >
                          Sachlich
                        </button>
                        <button
                          type="button"
                          onClick={() => audio.setMode("expressive")}
                          className={`px-2.5 py-2 text-xs border cursor-pointer ${
                            audio.mode === "expressive"
                              ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-semibold"
                              : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]"
                          }`}
                        >
                          Ausdrucksstark
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setFontScale("normal")}
                          className={`px-2.5 py-2 text-xs border cursor-pointer ${
                            fontScale === "normal"
                              ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-semibold"
                              : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]"
                          }`}
                        >
                          Schrift Normal
                        </button>
                        <button
                          type="button"
                          onClick={() => setFontScale("large")}
                          className={`px-2.5 py-2 text-xs border cursor-pointer ${
                            fontScale === "large"
                              ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-semibold"
                              : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]"
                          }`}
                        >
                          Schrift Groß
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleDownloadPdf()}
                        disabled={isGeneratingPdf}
                        className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Gesamten Vortrag als PDF</span>
                      </button>
                    </div>
                  )}
                </div>
              </aside>

              {/* Right Column (8 cols): Paginated Reading Card */}
              <section className="lg:col-span-8 flex flex-col border border-[var(--border-hairline)] bg-[var(--bg-surface)] min-h-0">
                {/* Mobile quick chapter buttons */}
                <div className="lg:hidden shrink-0 px-3 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center gap-1.5 overflow-x-auto">
                  {LECTURE_SECTIONS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => goToSection(s.id, 0)}
                      className={`px-2 py-1 text-[11px] font-mono-tabular border whitespace-nowrap shrink-0 cursor-pointer ${
                        s.id === activeSectionObj.id
                          ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-bold"
                          : "border-[var(--border-hairline)] text-[var(--ink-secondary)]"
                      }`}
                    >
                      {s.index} · {s.shortTitle}
                    </button>
                  ))}
                </div>

                {/* Chapter Header */}
                <div className="shrink-0 px-5 sm:px-7 py-3.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)] font-mono-tabular mb-0.5">
                      <span className="text-[var(--accent-lapis)]">
                        Kapitel {activeSectionObj.index} / 11
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>ca. {activeSectionObj.readingMinutes} Min.</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Seite {safePageIdx + 1} von {activeSectionPages.length}
                      </span>
                    </div>
                    <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--ink-primary)] truncate">
                      {activeSectionObj.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {highlightKeyword && (
                      <button
                        type="button"
                        onClick={() => setHighlightKeyword(null)}
                        className="px-2.5 py-1.5 text-[11px] border border-[var(--accent-lapis)] text-[var(--accent-lapis)] bg-[var(--bg-elevated)] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Filter „{highlightKeyword}“ ×
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handlePlaySection(activeSectionObj.id)}
                      disabled={
                        audio.activeTrack?.id ===
                          `section-${activeSectionObj.id}` && audio.isLoading
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        audio.activeTrack?.id ===
                        `section-${activeSectionObj.id}`
                          ? "border-[var(--accent-lapis)] bg-[var(--bg-elevated)] text-[var(--accent-lapis)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)]"
                      }`}
                    >
                      {audio.activeTrack?.id ===
                        `section-${activeSectionObj.id}` && audio.isLoading ? (
                        <Loader2
                          className="w-3.5 h-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : audio.activeTrack?.id ===
                          `section-${activeSectionObj.id}` &&
                        audio.isPlaying ? (
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {audio.activeTrack?.id ===
                          `section-${activeSectionObj.id}` && audio.isLoading
                          ? "Lädt…"
                          : audio.activeTrack?.id ===
                                `section-${activeSectionObj.id}` &&
                              audio.isPlaying
                            ? "Pause"
                            : "Vorlesen"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Paginated Reading Canvas (zero vertical scroll required per page) */}
                <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 py-5 flex flex-col">
                  <div className={`max-w-[68ch] mx-auto my-auto w-full space-y-4 ${proseSizeClass}`}>
                    {currentPageBlocks.map(({ block, originalIndex }) => {
                      if (block.type === "paragraph" && block.text) {
                        const applyDropCap =
                          activeSectionIdx === 0 && originalIndex === 1;
                        return (
                          <p
                            key={originalIndex}
                            className={applyDropCap ? "drop-cap" : undefined}
                          >
                            <GlossaryAnnotatedText
                              text={block.text}
                              highlightKeyword={highlightKeyword}
                            />
                          </p>
                        );
                      }

                      if (block.type === "subheading" && block.text) {
                        return (
                          <h3
                            key={originalIndex}
                            className="font-display text-lg sm:text-xl font-semibold text-[var(--ink-primary)] pt-1"
                          >
                            {block.text}
                          </h3>
                        );
                      }

                      if (block.type === "lead-quote" && block.text) {
                        const quoteTrackId = `quote-${activeSectionObj.index}-${originalIndex}`;
                        const isQuoteActive =
                          audio.activeTrack?.id === quoteTrackId;
                        return (
                          <blockquote
                            key={originalIndex}
                            className="my-2 py-4 px-5 border-y border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60"
                          >
                            <p className="font-display italic text-lg sm:text-xl leading-snug text-[var(--ink-primary)]">
                              <GlossaryAnnotatedText
                                text={block.text}
                                highlightKeyword={highlightKeyword}
                              />
                            </p>
                            <div className="mt-3 flex flex-wrap items-center justify-end gap-4">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleShareQuote(
                                    quoteTrackId,
                                    block.text!,
                                    activeSectionObj.index,
                                    activeSectionObj.shortTitle,
                                    "snippet"
                                  )
                                }
                                className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--accent-lapis)] transition-colors cursor-pointer"
                              >
                                {quoteStatus?.id === quoteTrackId ? (
                                  <>
                                    <Check
                                      className="w-3 h-3 text-[var(--accent-lapis)]"
                                      aria-hidden="true"
                                    />
                                    <span className="text-[var(--accent-lapis)]">
                                      {quoteStatus.label}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Share2
                                      className="w-3 h-3"
                                      aria-hidden="true"
                                    />
                                    <span>Teilen</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  void handleShareQuote(
                                    quoteTrackId,
                                    block.text!,
                                    activeSectionObj.index,
                                    activeSectionObj.shortTitle,
                                    "image"
                                  )
                                }
                                className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--accent-lapis)] transition-colors cursor-pointer"
                              >
                                <ImageIcon
                                  className="w-3 h-3"
                                  aria-hidden="true"
                                />
                                <span>Zitat-Grafik</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  handlePlayQuote(
                                    activeSectionObj.index,
                                    block.text!,
                                    originalIndex
                                  )
                                }
                                className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--accent-lapis)] transition-colors cursor-pointer"
                              >
                                {isQuoteActive && audio.isLoading ? (
                                  <Loader2
                                    className="w-3 h-3 animate-spin"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Volume2
                                    className="w-3 h-3"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>Leitsatz anhören</span>
                              </button>
                            </div>
                          </blockquote>
                        );
                      }

                      if (block.type === "pillar-group" && block.pillars) {
                        return (
                          <div
                            key={originalIndex}
                            className="grid grid-cols-1 md:grid-cols-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] divide-y md:divide-y-0 md:divide-x divide-[var(--border-hairline)]"
                          >
                            {block.pillars.map((pillar) => (
                              <div key={pillar.title} className="p-4">
                                <p className="text-xs font-mono-tabular text-[var(--accent-lapis)] mb-1">
                                  {pillar.order}
                                </p>
                                <h3 className="font-display text-base font-semibold text-[var(--ink-primary)] mb-1.5">
                                  {pillar.title}
                                </h3>
                                <p className="text-xs sm:text-sm leading-relaxed text-[var(--ink-secondary)]">
                                  <GlossaryAnnotatedText
                                    text={pillar.text}
                                    highlightKeyword={highlightKeyword}
                                  />
                                </p>
                              </div>
                            ))}
                          </div>
                        );
                      }

                      if (block.type === "case-study" && block.caseId) {
                        const study = CASE_STUDIES[block.caseId];
                        if (!study) return null;
                        const isCaseActive =
                          audio.activeTrack?.id === `case-${study.id}`;
                        return (
                          <CaseStudyCard
                            key={study.id}
                            study={study}
                            isActiveAudio={isCaseActive}
                            isAudioLoading={audio.isLoading}
                            isAudioPlaying={audio.isPlaying}
                            onListen={handlePlayCaseStudy}
                          />
                        );
                      }

                      return null;
                    })}
                  </div>
                </div>

                {/* Bottom Compact Button & Page Controls */}
                <div className="shrink-0 px-4 sm:px-6 py-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handlePrevPageOrChapter}
                    disabled={isFirstGlobalPage}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Zurück</span>
                  </button>

                  <div className="flex items-center gap-1 overflow-x-auto">
                    {activeSectionPages.map((_, pIdx) => (
                      <button
                        key={pIdx}
                        type="button"
                        onClick={() => setActivePageIndex(pIdx)}
                        aria-label={`Seite ${pIdx + 1}`}
                        className={`w-7 h-7 text-xs font-mono-tabular border transition-colors shrink-0 cursor-pointer ${
                          pIdx === safePageIdx
                            ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-bold"
                            : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--accent-lapis)]"
                        }`}
                      >
                        {pIdx + 1}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleNextPageOrChapter}
                    disabled={isLastGlobalPage}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>
                      {safePageIdx < activeSectionPages.length - 1
                        ? "Weiter"
                        : "Nächstes Kapitel"}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* TAB 3: FALLBEISPIELE (BUTTON-SWITCHED DOSSIER + REALZAHLEN-VERGLEICH) */}
          {primaryTab === "cases" && (
            <div className="h-full min-h-0 flex flex-col justify-between gap-3">
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="flex flex-wrap items-center gap-1 p-1 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]"
                    role="tablist"
                    aria-label="Fallbeispiele filtern"
                  >
                    {(
                      [
                        { id: "all", label: `Alle (${allCaseStudies.length})` },
                        {
                          id: "algorithmic",
                          label: `Algorithmisch (${
                            allCaseStudies.filter(
                              (c) => c.category === "algorithmic"
                            ).length
                          })`,
                        },
                        {
                          id: "agentic",
                          label: `Agenten (${
                            allCaseStudies.filter(
                              (c) => c.category === "agentic"
                            ).length
                          })`,
                        },
                      ] as { id: CaseFilter; label: string }[]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={caseFilter === tab.id}
                        onClick={() => {
                          setCaseFilter(tab.id);
                          const nextList =
                            tab.id === "all"
                              ? allCaseStudies
                              : allCaseStudies.filter(
                                  (c) => c.category === tab.id
                                );
                          if (nextList[0]) {
                            setSelectedCaseId(nextList[0].id);
                          }
                        }}
                        className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          caseFilter === tab.id
                            ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Dossier vs. Zahlenvergleich switch */}
                  <div className="flex items-center gap-1 p-1 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
                    <button
                      type="button"
                      onClick={() => setCasesViewMode("dossier")}
                      className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        casesViewMode === "dossier"
                          ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      Dossier
                    </button>
                    <button
                      type="button"
                      onClick={() => setCasesViewMode("compare")}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        casesViewMode === "compare"
                          ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Zahlenvergleich</span>
                    </button>
                  </div>
                </div>

                {/* Compact numbered case selector buttons */}
                <div className="flex flex-wrap items-center gap-1.5 max-h-24 overflow-y-auto pr-1">
                  {filteredCaseStudies.map((cs, idx) => (
                    <button
                      key={cs.id}
                      type="button"
                      onClick={() => {
                        setSelectedCaseId(cs.id);
                        setCasesViewMode("dossier");
                      }}
                      className={`px-2.5 py-1 text-xs font-mono-tabular border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeCaseObj.id === cs.id
                          ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-bold"
                          : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      {String(idx + 1).padStart(2, "0")} · {cs.title.split(":")[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto flex">
                {casesViewMode === "compare" ? (
                  <div className="w-full my-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    <div className="lg:col-span-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                      <CaseComparisonChart
                        selectedCaseId={activeCaseObj.id}
                        onSelectCase={(caseId) => {
                          setSelectedCaseId(caseId);
                          setCasesViewMode("dossier");
                        }}
                      />
                    </div>
                    <div className="lg:col-span-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between">
                      <ParticipationAndRegulationChart />
                    </div>
                  </div>
                ) : (
                  <div className="w-full max-w-[960px] mx-auto my-auto space-y-3">
                    {(() => {
                      const activeMetric = REAL_CASE_METRICS.find(
                        (m) => m.caseId === activeCaseObj.id
                      );
                      if (!activeMetric) return null;
                      return (
                        <div className="grid grid-cols-1 sm:grid-cols-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)]">
                          <div className="p-3">
                            <p className="text-[10px] font-mono-tabular text-[var(--ink-muted)]">
                              Kernkennzahl
                            </p>
                            <p className="text-sm font-mono-tabular font-bold text-[var(--accent-lapis)] tabular-nums mt-0.5">
                              {activeMetric.primaryMetricValue}
                            </p>
                          </div>
                          <div className="p-3">
                            <p className="text-[10px] font-mono-tabular text-[var(--ink-muted)]">
                              Reaktions- / Klärungszeit
                            </p>
                            <p className="text-xs font-mono-tabular font-semibold text-[var(--ink-primary)] tabular-nums mt-0.5">
                              {activeMetric.responseCycleLabel}
                            </p>
                          </div>
                          <div className="p-3">
                            <p className="text-[10px] font-mono-tabular text-[var(--ink-muted)]">
                              Autonomie-Klasse
                            </p>
                            <p className="text-xs font-mono-tabular font-semibold text-[var(--ink-primary)] tabular-nums mt-0.5">
                              Stufe {activeMetric.autonomyTier} / 3
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setCasesViewMode("compare")}
                            className="p-3 text-left hover:bg-[var(--bg-surface)] transition-colors cursor-pointer flex items-center justify-between gap-2"
                          >
                            <div>
                              <p className="text-[10px] font-mono-tabular text-[var(--accent-lapis)]">
                                Direktvergleich
                              </p>
                              <p className="text-xs font-medium text-[var(--ink-primary)] mt-0.5">
                                Alle {allCaseStudies.length} Fälle vergleichen
                              </p>
                            </div>
                            <BarChart3
                              className="w-4 h-4 text-[var(--accent-lapis)] shrink-0"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      );
                    })()}

                    <CaseStudyCard
                      study={activeCaseObj}
                      isActiveAudio={
                        audio.activeTrack?.id === `case-${activeCaseObj.id}`
                      }
                      isAudioLoading={audio.isLoading}
                      isAudioPlaying={audio.isPlaying}
                      onListen={handlePlayCaseStudy}
                    />
                  </div>
                )}
              </div>

              <div className="shrink-0 pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const prevIdx =
                      (activeCaseListIdx - 1 + filteredCaseStudies.length) %
                      filteredCaseStudies.length;
                    setSelectedCaseId(filteredCaseStudies[prevIdx].id);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--accent-lapis)] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Vorheriges Fallbeispiel</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const targetSec =
                      activeCaseObj.category === "algorithmic"
                        ? "entwicklung"
                        : "risiken";
                    const pages = sectionPagesMap[targetSec] ?? [[]];
                    const pageIdx = pages.findIndex((p) =>
                      p.some((b) => b.block.caseId === activeCaseObj.id)
                    );
                    goToSection(targetSec, pageIdx >= 0 ? pageIdx : 0);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium border border-[var(--accent-lapis)] text-[var(--accent-lapis)] bg-[var(--bg-surface)] hover:bg-[var(--accent-lapis)] hover:text-[var(--accent-ink)] transition-colors cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Im Vortragskapitel lesen</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const nextIdx =
                      (activeCaseListIdx + 1) % filteredCaseStudies.length;
                    setSelectedCaseId(filteredCaseStudies[nextIdx].id);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--accent-lapis)] cursor-pointer"
                >
                  <span>Nächstes Fallbeispiel</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: ANALYSE & WISSENS-RADAR */}
          {primaryTab === "analytics" && (
            <div className="h-full min-h-0 flex flex-col gap-4">
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
                <div className="flex items-center gap-1 p-1 border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
                  {(
                    [
                      {
                        id: "charts",
                        label: "Realdaten & Grafiken",
                        icon: BarChart2,
                      },
                      { id: "radar", label: "Wissens-Radar", icon: Compass },
                      {
                        id: "summary",
                        label: "KI-Zusammenfassung",
                        icon: Sparkles,
                      },
                      {
                        id: "timeline",
                        label: "Zeitachse 2020–2026",
                        icon: Layers,
                      },
                    ] as {
                      id: AnalyticsSubTab;
                      label: string;
                      icon: typeof Compass;
                    }[]
                  ).map((sub) => {
                    const Icon = sub.icon;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setAnalyticsSubTab(sub.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          analyticsSubTab === sub.id
                            ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto">
                {analyticsSubTab === "radar" && <KnowledgeRadarWidget />}
                {analyticsSubTab === "summary" && (
                  <LectureSummaryModule
                    onJumpToSection={(secId) => goToSection(secId, 0)}
                    onListenSummary={(text) => {
                      void audio.playTrack({
                        id: "ai-summary-5-theses",
                        title: "KI-Zusammenfassung: 5 Kernthesen",
                        subtitle: "Vortragssynthese · AGI4ALL",
                        text,
                      });
                    }}
                  />
                )}
                {analyticsSubTab === "charts" && (
                  <AnalyticsVisualizations
                    highlightKeyword={highlightKeyword}
                    onSelectKeyword={setHighlightKeyword}
                    onJumpToSection={(secId) =>
                      handleSearchSelect(secId, highlightKeyword ?? undefined)
                    }
                    onSelectCase={(caseId) => {
                      setSelectedCaseId(caseId);
                      setCasesViewMode("dossier");
                      setPrimaryTab("cases");
                    }}
                  />
                )}
                {analyticsSubTab === "timeline" && (
                  <InteractiveTimeline
                    onSelectSection={(secId, caseId) => {
                      if (caseId) {
                        const pages = sectionPagesMap[secId] ?? [[]];
                        const pIdx = pages.findIndex((p) =>
                          p.some((b) => b.block.caseId === caseId)
                        );
                        goToSection(secId, pIdx >= 0 ? pIdx : 0);
                      } else {
                        goToSection(secId, 0);
                      }
                    }}
                  />
                )}
              </div>
            </div>
          )}

          {/* TAB 5: WISSEN (GLOSSAR, QUELLEN, NOTIZBUCH) */}
          {primaryTab === "knowledge" && (
            <div className="h-full min-h-0 flex flex-col gap-4">
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
                <div className="flex items-center gap-1 p-1 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] overflow-x-auto max-w-full">
                  {(
                    [
                      { id: "glossary", label: "Glossar (14)", icon: BookOpen },
                      {
                        id: "quiz",
                        label: "Wissen prüfen",
                        icon: HelpCircle,
                      },
                      {
                        id: "sources",
                        label: `Primärquellen (${ALL_SOURCES.length})`,
                        icon: FolderOpen,
                      },
                      { id: "notebook", label: "Notizbuch", icon: FileText },
                      { id: "dossier", label: "Bürgerdossier", icon: Globe },
                    ] as {
                      id: KnowledgeSubTab;
                      label: string;
                      icon: typeof BookOpen;
                    }[]
                  ).map((sub) => {
                    const Icon = sub.icon;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setKnowledgeSubTab(sub.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          knowledgeSubTab === sub.id
                            ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] font-semibold"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto">
                {knowledgeSubTab === "glossary" && <GlossaryWidget />}

                {knowledgeSubTab === "quiz" && (
                  <LectureQuizModule
                    onJumpToSection={(secId) => goToSection(secId, 0)}
                  />
                )}

                {knowledgeSubTab === "sources" && (
                  <section
                    id="quellen"
                    className="h-full flex flex-col justify-between gap-4"
                  >
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <p className="text-xs font-mono-tabular text-[var(--ink-muted)] mb-1">
                          Quellenverzeichnis · Stand: 7. Dezember 2026
                        </p>
                        <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
                          Alle Primärquellen und Berichte
                        </h2>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {Array.from({ length: totalSourcePages }).map(
                          (_, pIdx) => (
                            <button
                              key={pIdx}
                              type="button"
                              onClick={() => setSourcesPage(pIdx)}
                              className={`px-3 py-1.5 text-xs font-mono-tabular border transition-colors cursor-pointer ${
                                sourcesPage === pIdx
                                  ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-bold"
                                  : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]"
                              }`}
                            >
                              Seite {pIdx + 1}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-muted)]">
                            <th className="py-2.5 px-4 font-medium">Nr.</th>
                            <th className="py-2.5 px-4 font-medium">
                              Herausgeber
                            </th>
                            <th className="py-2.5 px-4 font-medium">
                              Dokument / Titel
                            </th>
                            <th className="py-2.5 px-4 font-medium">
                              Datum / Kontext
                            </th>
                            <th className="py-2.5 px-4 font-medium">Bezug</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-hairline)]">
                          {visibleSources.map((src, idx) => (
                            <tr
                              key={src.url}
                              className="hover:bg-[var(--bg-surface)]/60 transition-colors"
                            >
                              <td className="py-2.5 px-4 font-mono-tabular text-xs text-[var(--ink-muted)]">
                                {String(
                                  sourcesPage * SOURCES_PER_PAGE + idx + 1
                                ).padStart(2, "0")}
                              </td>
                              <td className="py-2.5 px-4 font-medium text-[var(--ink-primary)] whitespace-nowrap">
                                {src.publisher}
                              </td>
                              <td className="py-2.5 px-4">
                                <a
                                  href={src.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[var(--accent-lapis)] hover:underline underline-offset-4"
                                >
                                  <span>{src.label}</span>
                                  <ArrowUpRight
                                    className="w-3.5 h-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                </a>
                              </td>
                              <td className="py-2.5 px-4 text-xs text-[var(--ink-secondary)]">
                                {src.date}
                              </td>
                              <td className="py-2.5 px-4 text-xs text-[var(--ink-muted)]">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCaseFilter("all");
                                    setSelectedCaseId(src.caseId);
                                    setPrimaryTab("cases");
                                  }}
                                  className="hover:text-[var(--accent-lapis)] underline underline-offset-4 text-left cursor-pointer"
                                >
                                  {src.caseTitle}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}

                {knowledgeSubTab === "notebook" && <ReaderNotes />}

                {knowledgeSubTab === "dossier" && <DossierWorkspace />}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Bottom-Left Voice Command History Panel */}
      <VoiceCommandFeedbackPanel
        isListening={voice.isListening}
        history={voice.commandHistory}
        isAudioDockOpen={Boolean(audio.activeTrack)}
        onClear={voice.clearHistory}
      />

      {/* Floating Lecture Assistant Chat */}
      <LectureAssistantChat
        ref={assistantRef}
        isAudioDockOpen={Boolean(audio.activeTrack)}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        onNavigateToContext={({ sectionId, caseId }) => {
          if (caseId) {
            setCaseFilter("all");
            setCasesViewMode("dossier");
            setSelectedCaseId(caseId);
            setPrimaryTab("cases");
          } else if (sectionId) {
            goToSection(sectionId, 0);
          }
        }}
        onInterruptExternalAudio={() => {
          if (audio.isPlaying) {
            void audio.togglePlayPause();
          }
          if (voice.isListening) {
            voice.stopListening();
          }
        }}
      />

      {/* Keyboard Shortcuts Reference Modal */}
      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

      {/* Compact Docked Audio Bar */}
      <AudioDock
        activeTrack={audio.activeTrack}
        isLoading={audio.isLoading}
        isPlaying={audio.isPlaying}
        currentTime={audio.currentTime}
        duration={audio.duration}
        error={audio.error}
        retryCountdown={audio.retryCountdown}
        voiceName={audio.voiceName}
        mode={audio.mode}
        playbackRate={audio.playbackRate}
        autoAdvance={audio.autoAdvance}
        hasPrev={hasPrevChapter}
        hasNext={hasNextChapter}
        downloadUrl={audio.getCurrentDownloadUrl()}
        isPlayingAmbient={ambient.isPlayingAmbient}
        onTogglePlay={() => void audio.togglePlayPause()}
        onSeek={audio.seekTo}
        onPrev={() => {
          if (hasPrevChapter) {
            void audio.playTrack(chapterTracks[activeChapterIndex - 1]);
          }
        }}
        onNext={() => {
          if (hasNextChapter) {
            void audio.playTrack(chapterTracks[activeChapterIndex + 1]);
          }
        }}
        onClose={audio.stopAndClose}
        onChangeRate={audio.setPlaybackRate}
        onToggleAutoAdvance={() => audio.setAutoAdvance((prev) => !prev)}
        onRetry={() => {
          if (audio.activeTrack) {
            void audio.playTrack(audio.activeTrack);
          }
        }}
        onToggleAmbient={ambient.toggleAmbient}
      />
    </div>
  );
}
