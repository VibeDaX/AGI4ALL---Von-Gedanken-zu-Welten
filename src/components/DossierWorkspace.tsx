import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileDown,
  FileText,
  Filter,
  Globe,
  Link2,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import {
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from "../services/googleAuth";
import {
  buildStandaloneStaticHtml,
  DriveDocCandidate,
  EpistemicTag,
  extractDocumentIdFromInput,
  fetchAndParseGoogleDoc,
  ParsedGoogleDossier,
  searchDossierDocs,
  TARGET_DOSSIER_TITLE,
} from "../services/googleDocsDossier";

type EpistemicFilter = "all" | EpistemicTag;

function getEpistemicBadge(tag: EpistemicTag): {
  label: string;
  className: string;
} | null {
  switch (tag) {
    case "fact":
      return {
        label: "Fakt / Beleg",
        className:
          "border-[var(--accent-lapis)]/50 bg-[var(--accent-lapis)]/10 text-[var(--accent-lapis)]",
      };
    case "hypothesis":
      return {
        label: "Hypothese / Szenario",
        className:
          "border-[var(--accent-bronze)]/50 bg-[var(--accent-bronze)]/10 text-[var(--accent-bronze)]",
      };
    case "thought-experiment":
      return {
        label: "Gedankenexperiment",
        className:
          "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]",
      };
    case "source":
      return {
        label: "Quelle / Hinweis",
        className:
          "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-muted)]",
      };
    default:
      return null;
  }
}

export function DossierWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(() =>
    getAccessToken()
  );
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [candidates, setCandidates] = useState<DriveDocCandidate[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [manualInput, setManualInput] = useState<string>("");
  const [dossier, setDossier] = useState<ParsedGoogleDossier | null>(null);

  const [epistemicFilter, setEpistemicFilter] =
    useState<EpistemicFilter>("all");
  const [activeAnchor, setActiveAnchor] = useState<string>("");
  const [copiedAnchor, setCopiedAnchor] = useState<string | null>(null);
  const [isMobileTocOpen, setIsMobileTocOpen] = useState(false);
  const [showHostingGuide, setShowHostingGuide] = useState(false);
  const [exportConfirmed, setExportConfirmed] = useState(false);

  const readerScrollRef = useRef<HTMLDivElement | null>(null);

  const loadDocumentById = useCallback(
    async (token: string, docId: string) => {
      setIsLoadingDoc(true);
      setError(null);
      try {
        const parsed = await fetchAndParseGoogleDoc(token, docId);
        setDossier(parsed);
        setSelectedDocId(parsed.documentId);
        if (parsed.chapters[0]) {
          setActiveAnchor(parsed.chapters[0].anchorId);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Das Google-Dokument konnte nicht geladen werden."
        );
      } finally {
        setIsLoadingDoc(false);
      }
    },
    []
  );

  const discoverAndLoadDossier = useCallback(
    async (token: string) => {
      setIsSearching(true);
      setError(null);
      try {
        const docs = await searchDossierDocs(token);
        setCandidates(docs);

        const exactOrPriority =
          docs.find((d) =>
            d.name.toLowerCase().includes("vom menschen")
          ) ??
          docs.find((d) =>
            d.name.toLowerCase().includes("bürgerdossier")
          ) ??
          docs[0];

        if (exactOrPriority) {
          await loadDocumentById(token, exactOrPriority.id);
        } else {
          setError(
            `Kein passendes Google-Dokument gefunden. Bitte fügen Sie den Link oder die Dokument-ID zu „${TARGET_DOSSIER_TITLE}“ manuell ein.`
          );
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Suche in Google Drive fehlgeschlagen."
        );
      } finally {
        setIsSearching(false);
      }
    },
    [loadDocumentById]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedUser, token) => {
        setUser(signedUser);
        setAccessToken(token);
      },
      () => {
        setUser(null);
        setAccessToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleGoogleSignIn = async () => {
    if (isAuthenticating) return;
    setIsAuthenticating(true);
    setError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setAccessToken(result.accessToken);
        await discoverAndLoadDossier(result.accessToken);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Google-Anmeldung wurde abgebrochen oder ist fehlgeschlagen."
      );
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setCandidates([]);
    setDossier(null);
    setSelectedDocId("");
    setError(null);
  };

  const handleLoadManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) {
      setError("Bitte zuerst mit Google anmelden.");
      return;
    }
    const extracted = extractDocumentIdFromInput(manualInput);
    if (!extracted) {
      setError(
        "Ungültiger Google-Docs-Link oder Dokument-ID. Beispiel: https://docs.google.com/document/d/..."
      );
      return;
    }
    await loadDocumentById(accessToken, extracted);
  };

  const handleExportStaticHtml = () => {
    if (!dossier) return;
    const html = buildStandaloneStaticHtml(dossier);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "index.html";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExportConfirmed(true);
    window.setTimeout(() => setExportConfirmed(false), 3000);
  };

  const scrollToChapter = (anchorId: string) => {
    setActiveAnchor(anchorId);
    setIsMobileTocOpen(false);
    const target = document.getElementById(anchorId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const copyChapterDirectLink = async (anchorId: string) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#${anchorId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedAnchor(anchorId);
      window.setTimeout(() => setCopiedAnchor(null), 2200);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const filteredChapters = useMemo(() => {
    if (!dossier) return [];
    if (epistemicFilter === "all") return dossier.chapters;
    return dossier.chapters
      .map((ch) => ({
        ...ch,
        blocks: ch.blocks.filter((b) => b.epistemicTag === epistemicFilter),
      }))
      .filter((ch) => ch.blocks.length > 0);
  }, [dossier, epistemicFilter]);

  const epistemicCounts = useMemo(() => {
    const counts: Record<EpistemicTag, number> = {
      fact: 0,
      hypothesis: 0,
      "thought-experiment": 0,
      source: 0,
      neutral: 0,
    };
    if (!dossier) return counts;
    for (const ch of dossier.chapters) {
      for (const blk of ch.blocks) {
        counts[blk.epistemicTag] += 1;
      }
    }
    return counts;
  }, [dossier]);

  return (
    <section
      id="buergerdossier"
      aria-label="Bürgerdossier – VOM MENSCHEN FÜR MENSCHEN"
      className="space-y-4 pb-6"
    >
      {/* Editorial Project Banner */}
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-[var(--ink-muted)] mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[var(--accent-lapis)] font-semibold">
              Bürgerdossier V1.1
            </span>
            <span aria-hidden="true">·</span>
            <span>Stand: 09.12.2026</span>
            <span aria-hidden="true">·</span>
            <span>Primärquelle: Google Docs (schreibgeschützt)</span>
          </div>

          {user && accessToken && (
            <div className="flex items-center gap-2">
              <span className="text-[var(--ink-secondary)]">
                {user.email ?? user.displayName ?? "Angemeldet"}
              </span>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1 px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3 h-3" aria-hidden="true" />
                <span>Abmelden</span>
              </button>
            </div>
          )}
        </div>

        <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ink-primary)] leading-tight">
          VOM MENSCHEN FÜR MENSCHEN
        </h2>
        <p className="mt-1.5 font-display italic text-base sm:text-lg text-[var(--ink-secondary)]">
          „Warum wir jetzt über die Zukunft der künstlichen Intelligenz
          mitentscheiden müssen“
        </p>

        <blockquote className="mt-4 border-l-2 border-[var(--accent-lapis)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--ink-primary)]">
          Nicht glauben müssen. Nachvollziehen können. Selbst entscheiden
          dürfen.
        </blockquote>

        {/* Unauthenticated Sign-In Gate */}
        {(!user || !accessToken) && (
          <div className="mt-5 pt-5 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <p className="text-sm font-medium text-[var(--ink-primary)]">
                Original-Dossier direkt aus Ihrem Google Drive laden
              </p>
              <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                Lesender Zugriff („{TARGET_DOSSIER_TITLE}“ inkl. ergänztem
                Einstiegskapitel). Ihr Originaldokument in Google Drive bleibt
                vollständig unverändert. Danach können Sie das Dossier direkt
                hier lesen oder als eigenständige, trackingfreie{" "}
                <code className="font-mono-tabular">index.html</code>-Webseite
                exportieren.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={isAuthenticating}
              className="inline-flex items-center justify-center gap-3 px-4 py-2.5 bg-white text-[#1f1f1f] border border-[#747775] hover:bg-[#f8f9fa] active:bg-[#eeeeee] font-medium text-sm shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              style={{ borderRadius: "4px" }}
            >
              {isAuthenticating ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#1a73e8]" />
              ) : (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 48 48"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              )}
              <span>
                {isAuthenticating
                  ? "Anmeldung läuft…"
                  : "Sign in with Google"}
              </span>
            </button>
          </div>
        )}

        {/* Authenticated Controls */}
        {user && accessToken && (
          <div className="mt-5 pt-4 border-t border-[var(--border-hairline)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                {candidates.length > 0 && (
                  <select
                    aria-label="Google-Dokument auswählen"
                    value={selectedDocId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      if (nextId && accessToken) {
                        void loadDocumentById(accessToken, nextId);
                      }
                    }}
                    className="max-w-full sm:max-w-md px-3 py-1.5 text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-lapis)]"
                  >
                    {candidates.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.name}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={() => void discoverAndLoadDossier(accessToken)}
                  disabled={isSearching || isLoadingDoc}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      isSearching || isLoadingDoc ? "animate-spin" : ""
                    }`}
                    aria-hidden="true"
                  />
                  <span>Drive neu abrufen</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {dossier && (
                  <button
                    type="button"
                    onClick={handleExportStaticHtml}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {exportConfirmed ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>index.html gespeichert</span>
                      </>
                    ) : (
                      <>
                        <FileDown
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                        <span>Statische HTML exportieren (index.html)</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowHostingGuide((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 text-[var(--accent-lapis)]" />
                  <span>Hosting & Updates (0 €)</span>
                </button>
              </div>
            </div>

            {/* Direct URL or ID input */}
            <form
              onSubmit={(e) => void handleLoadManual(e)}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Optional: Google-Docs-URL oder Dokument-ID einfügen…"
                aria-label="Google-Docs-URL oder Dokument-ID"
                className="flex-1 px-3 py-1.5 text-xs border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent-lapis)]"
              />
              <button
                type="submit"
                disabled={isLoadingDoc}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dokument direkt laden</span>
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Zero-Cost Hosting & Deployment Guide */}
      {showHostingGuide && (
        <div className="border border-[var(--accent-lapis)]/50 bg-[var(--bg-elevated)] p-5 space-y-3 text-xs text-[var(--ink-secondary)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-medium text-[var(--ink-primary)]">
              <ShieldCheck
                className="w-4 h-4 text-[var(--accent-lapis)]"
                aria-hidden="true"
              />
              <span>
                Veröffentlichung ohne Folgekosten (TikTok-Bio-Link & Updates)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowHostingGuide(false)}
              className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              Schließen
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 leading-relaxed">
            <div className="space-y-1">
              <p className="font-semibold text-[var(--ink-primary)]">
                Option A: Cloudflare Pages / GitHub Pages (0 €, eigenes Repo)
              </p>
              <p>
                Klicken Sie oben auf{" "}
                <strong>„Statische HTML exportieren (index.html)“</strong>. Die
                heruntergeladene Einzeldatei enthält sämtliche Kapitel, SEO/OG-Tags,
                Kapitelanker, Hell-/Dunkelmodus und keinerlei Tracking oder
                Cookies. Ziehen Sie die Datei direkt in{" "}
                <strong>Cloudflare Pages Direct Upload</strong> oder legen Sie
                sie in ein GitHub-Pages-Repository – fertig mit kostenloser
                HTTPS-URL.
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-[var(--ink-primary)]">
                Option B: Direktlink & spätere Aktualisierungen
              </p>
              <p>
                Für Aktualisierungen nach Änderungen im Google Doc öffnen Sie
                diese Ansicht erneut, klicken auf{" "}
                <strong>„Drive neu abrufen“</strong> und laden die aktualisierte{" "}
                <code className="font-mono-tabular">index.html</code> neu hoch.
                Das Original-Dokument in Google Drive wird zu keinem Zeitpunkt
                verändert.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="border border-[var(--accent-bronze)] bg-[var(--bg-elevated)] px-4 py-3 text-xs text-[var(--accent-bronze)]"
        >
          {error}
        </div>
      )}

      {/* Loading Indicator */}
      {(isSearching || isLoadingDoc) && (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 flex items-center justify-center gap-3 text-sm text-[var(--ink-secondary)]">
          <Loader2
            className="w-4 h-4 animate-spin text-[var(--accent-lapis)]"
            aria-hidden="true"
          />
          <span>
            {isSearching
              ? "Suche nach „VOM MENSCHEN FÜR MENSCHEN“ in Google Drive…"
              : "Lese Kapitel und strukturiere Inhalte…"}
          </span>
        </div>
      )}

      {/* Loaded Dossier Reader */}
      {dossier && !isLoadingDoc && (
        <div className="space-y-4">
          {/* Epistemic Distinction Filter Bar */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs font-mono-tabular text-[var(--ink-muted)] mr-1">
                <Filter className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Einordnung:</span>
              </span>
              {(
                [
                  { id: "all", label: "Vollständig lesen" },
                  {
                    id: "fact",
                    label: `Fakten (${epistemicCounts.fact})`,
                  },
                  {
                    id: "hypothesis",
                    label: `Hypothesen (${epistemicCounts.hypothesis})`,
                  },
                  {
                    id: "thought-experiment",
                    label: `Gedankenexperimente (${epistemicCounts["thought-experiment"]})`,
                  },
                  {
                    id: "source",
                    label: `Quellen (${epistemicCounts.source})`,
                  },
                ] as { id: EpistemicFilter; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setEpistemicFilter(item.id)}
                  className={`px-2.5 py-1 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    epistemicFilter === item.id
                      ? "bg-[var(--accent-lapis)] text-[var(--accent-ink)] border-[var(--accent-lapis)] font-semibold"
                      : "border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="text-xs font-mono-tabular text-[var(--ink-muted)]">
              {dossier.chapters.length} Kapitel · {dossier.rawWordCount} Wörter ·{" "}
              Stand {dossier.loadedAt}
            </div>
          </div>

          {/* Mobile TOC Toggle */}
          <div className="lg:hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <button
              type="button"
              onClick={() => setIsMobileTocOpen((p) => !p)}
              className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-medium text-[var(--ink-primary)] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <BookOpen
                  className="w-3.5 h-3.5 text-[var(--accent-lapis)]"
                  aria-hidden="true"
                />
                <span>Inhaltsverzeichnis ({dossier.chapters.length} Kapitel)</span>
              </span>
              {isMobileTocOpen ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            {isMobileTocOpen && (
              <nav
                aria-label="Mobiles Dossier-Inhaltsverzeichnis"
                className="border-t border-[var(--border-hairline)] p-2 space-y-1 max-h-64 overflow-y-auto"
              >
                {dossier.chapters.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => scrollToChapter(ch.anchorId)}
                    className={`w-full text-left px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                      activeAnchor === ch.anchorId
                        ? "bg-[var(--bg-elevated)] text-[var(--accent-lapis)] font-semibold"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <span className="font-mono-tabular mr-2">{ch.number}</span>
                    <span>{ch.title}</span>
                  </button>
                ))}
              </nav>
            )}
          </div>

          {/* Two-Column Semantic Reader */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Desktop Sticky TOC */}
            <aside className="hidden lg:block lg:col-span-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] sticky top-0">
              <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
                <p className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--ink-muted)]">
                  Inhaltsverzeichnis
                </p>
                <p className="text-xs font-medium text-[var(--ink-primary)] mt-0.5 truncate">
                  {dossier.title}
                </p>
              </div>
              <nav
                aria-label="Dossier-Kapitel"
                className="p-2 space-y-0.5 max-h-[60vh] overflow-y-auto"
              >
                {dossier.chapters.map((ch) => {
                  const active = activeAnchor === ch.anchorId;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => scrollToChapter(ch.anchorId)}
                      className={`w-full text-left px-3 py-2 text-xs transition-colors flex items-start gap-2 cursor-pointer border-l-2 ${
                        active
                          ? "border-[var(--accent-lapis)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] font-semibold"
                          : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]/60"
                      }`}
                    >
                      <span className="font-mono-tabular text-[var(--accent-lapis)] shrink-0">
                        {ch.number}
                      </span>
                      <span className="leading-snug">{ch.title}</span>
                    </button>
                  );
                })}
              </nav>
            </aside>

            {/* Chapters Content */}
            <div ref={readerScrollRef} className="lg:col-span-8 space-y-4">
              {filteredChapters.length === 0 ? (
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--ink-secondary)]">
                  Keine Absätze mit dieser Kennzeichnung vorhanden. Wählen Sie
                  „Vollständig lesen“, um alle Kapitel anzuzeigen.
                </div>
              ) : (
                filteredChapters.map((ch) => (
                  <article
                    key={ch.id}
                    id={ch.anchorId}
                    className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-7 scroll-mt-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--border-hairline)]">
                      <span className="text-xs font-mono-tabular text-[var(--accent-lapis)]">
                        Kapitel {ch.number}
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyChapterDirectLink(ch.anchorId)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono-tabular border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                      >
                        {copiedAnchor === ch.anchorId ? (
                          <>
                            <Check className="w-3 h-3 text-[var(--accent-lapis)]" />
                            <span>Link kopiert</span>
                          </>
                        ) : (
                          <>
                            <Link2 className="w-3 h-3" />
                            <span>Kapitel-Link</span>
                          </>
                        )}
                      </button>
                    </div>

                    <h3 className="font-display text-xl sm:text-2xl font-semibold text-[var(--ink-primary)] leading-snug mb-4">
                      {ch.title}
                    </h3>

                    <div className="space-y-3.5 text-sm sm:text-[0.98rem] leading-[1.74] text-[var(--ink-primary)]">
                      {ch.blocks.map((blk) => {
                        const badge = getEpistemicBadge(blk.epistemicTag);

                        if (blk.kind === "subheading") {
                          return (
                            <h4
                              key={blk.id}
                              className="pt-2 font-display text-base sm:text-lg font-semibold text-[var(--ink-primary)]"
                            >
                              {blk.text}
                            </h4>
                          );
                        }

                        if (blk.kind === "quote") {
                          return (
                            <blockquote
                              key={blk.id}
                              className="border-l-2 border-[var(--accent-lapis)] bg-[var(--bg-elevated)] px-4 py-3 italic text-[var(--ink-primary)] space-y-1.5"
                            >
                              {badge && (
                                <span
                                  className={`inline-block px-2 py-0.5 text-[10px] font-mono-tabular uppercase border ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                              )}
                              <p>{blk.text}</p>
                            </blockquote>
                          );
                        }

                        if (blk.kind === "table" && blk.rows) {
                          return (
                            <div
                              key={blk.id}
                              className="overflow-x-auto border border-[var(--border-hairline)] my-2"
                            >
                              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                                <tbody>
                                  {blk.rows.map((row, rIdx) => (
                                    <tr
                                      key={rIdx}
                                      className="border-b border-[var(--border-hairline)] last:border-b-0"
                                    >
                                      {row.map((cell, cIdx) =>
                                        rIdx === 0 ? (
                                          <th
                                            key={cIdx}
                                            className="p-2.5 bg-[var(--bg-elevated)] font-semibold text-[var(--ink-primary)]"
                                          >
                                            {cell}
                                          </th>
                                        ) : (
                                          <td
                                            key={cIdx}
                                            className="p-2.5 text-[var(--ink-secondary)]"
                                          >
                                            {cell}
                                          </td>
                                        )
                                      )}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          );
                        }

                        if (blk.kind === "list-item") {
                          return (
                            <div
                              key={blk.id}
                              className="flex items-start gap-2.5 pl-1"
                            >
                              <span
                                className="mt-2 w-1.5 h-1.5 bg-[var(--accent-lapis)] shrink-0"
                                aria-hidden="true"
                              />
                              <div className="space-y-1">
                                {badge && (
                                  <span
                                    className={`inline-block px-1.5 py-0.5 text-[10px] font-mono-tabular uppercase border mr-2 ${badge.className}`}
                                  >
                                    {badge.label}
                                  </span>
                                )}
                                <span>{blk.text}</span>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div key={blk.id} className="space-y-1">
                            {badge && (
                              <span
                                className={`inline-block px-1.5 py-0.5 text-[10px] font-mono-tabular uppercase border mr-2 align-middle ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            )}
                            <p className="inline whitespace-pre-wrap break-words">
                              {blk.text}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </article>
                ))
              )}

              {/* Footer source & privacy notice */}
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-5 py-4 text-xs text-[var(--ink-secondary)] flex flex-wrap items-center justify-between gap-2">
                <span>
                  Quelle: {dossier.title} · Keine Cookies, keine Trackingdienste,
                  Originaldokument unverändert.
                </span>
                {candidates.find((c) => c.id === dossier.documentId)
                  ?.webViewLink && (
                  <a
                    href={
                      candidates.find((c) => c.id === dossier.documentId)
                        ?.webViewLink
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--accent-lapis)] hover:underline"
                  >
                    <span>Im Original öffnen</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
