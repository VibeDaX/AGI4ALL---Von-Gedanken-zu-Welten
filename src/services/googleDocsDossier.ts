export interface DriveDocCandidate {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export type DossierBlockKind =
  | "subheading"
  | "paragraph"
  | "list-item"
  | "quote"
  | "table";

export type EpistemicTag =
  | "fact"
  | "hypothesis"
  | "thought-experiment"
  | "source"
  | "neutral";

export interface DossierBlock {
  id: string;
  kind: DossierBlockKind;
  text: string;
  rows?: string[][];
  epistemicTag: EpistemicTag;
}

export interface DossierChapter {
  id: string;
  anchorId: string;
  number: string;
  title: string;
  blocks: DossierBlock[];
}

export interface ParsedGoogleDossier {
  documentId: string;
  title: string;
  revisionId?: string;
  chapters: DossierChapter[];
  rawWordCount: number;
  loadedAt: string;
}

export const TARGET_DOSSIER_TITLE =
  "VOM MENSCHEN FÜR MENSCHEN – Bürgerdossier V1.1 – 2026-12-09";

function slugifyAnchor(input: string, fallbackIdx: number): string {
  const cleaned = input
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned ? `kapitel-${fallbackIdx + 1}-${cleaned}` : `kapitel-${fallbackIdx + 1}`;
}

function classifyEpistemicTag(text: string): EpistemicTag {
  const lower = text.toLowerCase();
  if (
    lower.includes("gedankenexperiment") ||
    lower.includes("szenario") ||
    lower.includes("angenommen,") ||
    lower.includes("stellen wir uns vor")
  ) {
    return "thought-experiment";
  }
  if (
    lower.includes("hypothese") ||
    lower.includes("theorie") ||
    lower.includes("intelligenzexplosion") ||
    lower.includes("möglicherweise") ||
    lower.includes("denkbar") ||
    lower.includes("könnte")
  ) {
    return "hypothesis";
  }
  if (
    lower.includes("quelle:") ||
    lower.includes("quellen:") ||
    lower.includes("http://") ||
    lower.includes("https://") ||
    lower.includes("weiterführend")
  ) {
    return "source";
  }
  if (
    lower.includes("dokumentiert") ||
    lower.includes("studie") ||
    lower.includes("veröffentlicht") ||
    lower.includes("gericht") ||
    lower.includes("bußgeld") ||
    /\b20\d{2}\b/.test(lower)
  ) {
    return "fact";
  }
  return "neutral";
}

export function extractDocumentIdFromInput(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

export async function searchDossierDocs(
  accessToken: string
): Promise<DriveDocCandidate[]> {
  const qPriority =
    "mimeType='application/vnd.google-apps.document' and trashed=false and (name contains 'VOM MENSCHEN' or name contains 'Bürgerdossier' or name contains 'Buergerdossier')";
  const urlPriority = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    qPriority
  )}&fields=${encodeURIComponent(
    "files(id,name,modifiedTime,webViewLink)"
  )}&orderBy=modifiedTime%20desc&pageSize=10`;

  const res = await fetch(urlPriority, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      res.status === 401
        ? "Google-Anmeldung abgelaufen. Bitte erneut anmelden."
        : `Google Drive Suche fehlgeschlagen (${res.status}): ${errText}`
    );
  }

  const data = (await res.json()) as { files?: DriveDocCandidate[] };
  const matches = data.files ?? [];
  if (matches.length > 0) {
    return matches;
  }

  // Fallback: list up to 12 recent Google Docs so the user can select manually
  const qFallback =
    "mimeType='application/vnd.google-apps.document' and trashed=false";
  const urlFallback = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    qFallback
  )}&fields=${encodeURIComponent(
    "files(id,name,modifiedTime,webViewLink)"
  )}&orderBy=modifiedTime%20desc&pageSize=12`;

  const resFallback = await fetch(urlFallback, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!resFallback.ok) return [];
  const dataFallback = (await resFallback.json()) as {
    files?: DriveDocCandidate[];
  };
  return dataFallback.files ?? [];
}

interface DocsParagraphElement {
  textRun?: {
    content?: string;
    textStyle?: { italic?: boolean; bold?: boolean };
  };
}

interface DocsParagraph {
  elements?: DocsParagraphElement[];
  paragraphStyle?: {
    namedStyleType?: string;
  };
  bullet?: {
    listId?: string;
  };
}

interface DocsTableCell {
  content?: DocsStructuralElement[];
}

interface DocsTableRow {
  tableCells?: DocsTableCell[];
}

interface DocsStructuralElement {
  paragraph?: DocsParagraph;
  table?: {
    tableRows?: DocsTableRow[];
  };
}

interface GoogleDocsDocumentResponse {
  documentId: string;
  title?: string;
  revisionId?: string;
  body?: {
    content?: DocsStructuralElement[];
  };
}

function readParagraphText(paragraph?: DocsParagraph): string {
  if (!paragraph?.elements) return "";
  return paragraph.elements
    .map((el) => el.textRun?.content ?? "")
    .join("")
    .replace(/\u000b/g, "\n")
    .trim();
}

export async function fetchAndParseGoogleDoc(
  accessToken: string,
  documentId: string
): Promise<ParsedGoogleDossier> {
  const res = await fetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      res.status === 401
        ? "Google-Sitzung abgelaufen. Bitte erneut anmelden."
        : res.status === 404
        ? "Das angegebene Google-Dokument wurde nicht gefunden."
        : `Google Docs Abruf fehlgeschlagen (${res.status}): ${errText}`
    );
  }

  const doc = (await res.json()) as GoogleDocsDocumentResponse;
  const elements = doc.body?.content ?? [];

  const chapters: DossierChapter[] = [];
  let currentChapter: DossierChapter | null = null;
  let totalWords = 0;
  let blockCounter = 0;

  const ensureChapter = (title = "Einstieg & Überblick") => {
    if (!currentChapter) {
      const idx = chapters.length;
      currentChapter = {
        id: `ch-${idx + 1}`,
        anchorId: slugifyAnchor(title, idx),
        number: String(idx + 1).padStart(2, "0"),
        title,
        blocks: [],
      };
      chapters.push(currentChapter);
    }
    return currentChapter;
  };

  for (const el of elements) {
    if (el.paragraph) {
      const text = readParagraphText(el.paragraph);
      if (!text) continue;

      totalWords += text.split(/\s+/).filter(Boolean).length;
      const namedStyle = el.paragraph.paragraphStyle?.namedStyleType ?? "NORMAL_TEXT";

      if (namedStyle === "TITLE" && chapters.length === 0) {
        // Document title already captured in doc.title; skip duplicating as empty chapter if identical
        if (doc.title && text.trim() === doc.title.trim()) {
          continue;
        }
      }

      if (namedStyle === "HEADING_1" || namedStyle === "TITLE") {
        const idx = chapters.length;
        currentChapter = {
          id: `ch-${idx + 1}`,
          anchorId: slugifyAnchor(text, idx),
          number: String(idx + 1).padStart(2, "0"),
          title: text,
          blocks: [],
        };
        chapters.push(currentChapter);
        continue;
      }

      const target = ensureChapter();
      blockCounter += 1;

      if (namedStyle === "HEADING_2" || namedStyle === "HEADING_3") {
        target.blocks.push({
          id: `blk-${blockCounter}`,
          kind: "subheading",
          text,
          epistemicTag: classifyEpistemicTag(text),
        });
      } else if (el.paragraph.bullet) {
        target.blocks.push({
          id: `blk-${blockCounter}`,
          kind: "list-item",
          text,
          epistemicTag: classifyEpistemicTag(text),
        });
      } else if (
        (text.startsWith("„") && text.endsWith("“")) ||
        (text.startsWith('"') && text.endsWith('"'))
      ) {
        target.blocks.push({
          id: `blk-${blockCounter}`,
          kind: "quote",
          text,
          epistemicTag: classifyEpistemicTag(text),
        });
      } else {
        target.blocks.push({
          id: `blk-${blockCounter}`,
          kind: "paragraph",
          text,
          epistemicTag: classifyEpistemicTag(text),
        });
      }
    } else if (el.table?.tableRows) {
      const rows: string[][] = el.table.tableRows.map((row) =>
        (row.tableCells ?? []).map((cell) =>
          (cell.content ?? [])
            .map((c) => (c.paragraph ? readParagraphText(c.paragraph) : ""))
            .filter(Boolean)
            .join(" ")
        )
      );
      if (rows.length > 0) {
        const target = ensureChapter();
        blockCounter += 1;
        const flatText = rows.flat().join(" ");
        totalWords += flatText.split(/\s+/).filter(Boolean).length;
        target.blocks.push({
          id: `blk-${blockCounter}`,
          kind: "table",
          text: flatText,
          rows,
          epistemicTag: classifyEpistemicTag(flatText),
        });
      }
    }
  }

  return {
    documentId: doc.documentId,
    title: doc.title || TARGET_DOSSIER_TITLE,
    revisionId: doc.revisionId,
    chapters,
    rawWordCount: totalWords,
    loadedAt: new Date().toLocaleTimeString("de-DE", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Generates a standalone, zero-dependency, mobile-first HTML5 static website
 * ready for free hosting on GitHub Pages, Cloudflare Pages, or Netlify Drop.
 */
export function buildStandaloneStaticHtml(dossier: ParsedGoogleDossier): string {
  const tocItems = dossier.chapters
    .map(
      (ch) =>
        `<li><a href="#${escapeHtml(ch.anchorId)}"><span>${escapeHtml(
          ch.number
        )}</span> ${escapeHtml(ch.title)}</a></li>`
    )
    .join("\n          ");

  const chapterSections = dossier.chapters
    .map((ch) => {
      const blocksHtml = ch.blocks
        .map((blk) => {
          const badge =
            blk.epistemicTag === "fact"
              ? `<span class="tag tag-fact">Fakt / Beleg</span>`
              : blk.epistemicTag === "hypothesis"
              ? `<span class="tag tag-hyp">Hypothese / Szenario</span>`
              : blk.epistemicTag === "thought-experiment"
              ? `<span class="tag tag-exp">Gedankenexperiment</span>`
              : blk.epistemicTag === "source"
              ? `<span class="tag tag-src">Quelle / Hinweis</span>`
              : "";

          if (blk.kind === "subheading") {
            return `<h3>${escapeHtml(blk.text)}</h3>`;
          }
          if (blk.kind === "quote") {
            return `<blockquote>${badge}<p>${escapeHtml(blk.text)}</p></blockquote>`;
          }
          if (blk.kind === "list-item") {
            return `<p class="list-item">${badge}• ${escapeHtml(blk.text)}</p>`;
          }
          if (blk.kind === "table" && blk.rows) {
            const rowsHtml = blk.rows
              .map(
                (r, idx) =>
                  `<tr>${r
                    .map((cell) =>
                      idx === 0
                        ? `<th>${escapeHtml(cell)}</th>`
                        : `<td>${escapeHtml(cell)}</td>`
                    )
                    .join("")}</tr>`
              )
              .join("");
            return `<div class="table-wrap"><table>${rowsHtml}</table></div>`;
          }
          return `<p>${badge}${escapeHtml(blk.text)}</p>`;
        })
        .join("\n        ");

      return `<section id="${escapeHtml(ch.anchorId)}" class="chapter">
        <div class="chapter-meta">Kapitel ${escapeHtml(ch.number)} · <a href="#${escapeHtml(
        ch.anchorId
      )}" class="anchor-link">Direktlink #</a></div>
        <h2>${escapeHtml(ch.title)}</h2>
        ${blocksHtml}
      </section>`;
    })
    .join("\n\n      ");

  return `<!DOCTYPE html>
<html lang="de" data-theme="light">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>VOM MENSCHEN FÜR MENSCHEN – Warum wir jetzt über die Zukunft der KI mitentscheiden müssen</title>
  <meta name="description" content="Bürgerdossier über künstliche Intelligenz, mögliche Intelligenzexplosionen, gesellschaftliche Verantwortung und Security by Design. Nicht glauben müssen. Nachvollziehen können. Selbst entscheiden dürfen." />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="VOM MENSCHEN FÜR MENSCHEN – Bürgerdossier" />
  <meta property="og:description" content="Warum wir jetzt über die Zukunft der künstlichen Intelligenz mitentscheiden müssen. Nicht glauben müssen. Nachvollziehen können. Selbst entscheiden dürfen." />
  <style>
    :root {
      --bg: #f7f6f1; --surface: #ffffff; --elevated: #eceae1;
      --ink: #18181b; --muted: #52525b; --border: #d8d4c8; --accent: #1e3a8a; --accent-ink: #ffffff;
    }
    html[data-theme="dark"] {
      --bg: #0c0c0e; --surface: #161618; --elevated: #1e1e21;
      --ink: #f4f4f6; --muted: #a1a1aa; --border: #2c2c31; --accent: #d4ff00; --accent-ink: #0c0c0e;
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: var(--bg); color: var(--ink); line-height: 1.7; overflow-x: hidden; }
    header { position: sticky; top: 0; z-index: 20; background: var(--surface); border-bottom: 1px solid var(--border); padding: 0.75rem 1rem; }
    .header-inner { max-width: 1080px; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; }
    .brand { font-weight: 700; font-size: 0.95rem; letter-spacing: 0.02em; color: var(--accent); text-decoration: none; }
    .theme-btn { background: var(--elevated); color: var(--ink); border: 1px solid var(--border); padding: 0.4rem 0.75rem; font-size: 0.8rem; cursor: pointer; }
    .container { max-width: 1080px; margin: 0 auto; padding: 1.5rem 1rem 4rem; display: grid; grid-template-columns: 1fr; gap: 1.75rem; }
    @media (min-width: 900px) { .container { grid-template-columns: 280px 1fr; align-items: start; } nav.toc { position: sticky; top: 4.5rem; } }
    .hero { background: var(--surface); border: 1px solid var(--border); padding: 1.75rem 1.25rem; margin-bottom: 1.5rem; }
    .hero h1 { font-family: Georgia, Cambria, serif; font-size: clamp(1.7rem, 4vw, 2.7rem); line-height: 1.1; margin: 0 0 0.65rem; }
    .subtitle { font-size: 1.05rem; color: var(--muted); margin: 0 0 1rem; }
    .motto { border-left: 3px solid var(--accent); padding: 0.6rem 0.9rem; background: var(--elevated); font-weight: 600; }
    nav.toc { background: var(--surface); border: 1px solid var(--border); padding: 1rem; }
    nav.toc h2 { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); margin: 0 0 0.75rem; }
    nav.toc ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 0.35rem; }
    nav.toc a { display: block; padding: 0.35rem 0.5rem; font-size: 0.85rem; color: var(--ink); text-decoration: none; border-left: 2px solid transparent; }
    nav.toc a:hover { border-left-color: var(--accent); background: var(--elevated); }
    nav.toc a span { color: var(--accent); font-family: ui-monospace, monospace; margin-right: 0.35rem; }
    .chapter { background: var(--surface); border: 1px solid var(--border); padding: 1.5rem 1.25rem; margin-bottom: 1.25rem; scroll-margin-top: 4.5rem; }
    .chapter-meta { font-size: 0.75rem; font-family: ui-monospace, monospace; color: var(--muted); display: flex; justify-content: space-between; margin-bottom: 0.35rem; }
    .anchor-link { color: var(--accent); text-decoration: none; }
    .chapter h2 { font-family: Georgia, Cambria, serif; font-size: clamp(1.3rem, 2.8vw, 1.75rem); margin: 0 0 1rem; line-height: 1.25; }
    .chapter h3 { font-size: 1.05rem; margin: 1.25rem 0 0.5rem; }
    .chapter p { margin: 0 0 0.9rem; overflow-wrap: break-word; }
    blockquote { margin: 1rem 0; padding: 0.85rem 1rem; border-left: 3px solid var(--accent); background: var(--elevated); font-style: italic; }
    .tag { display: inline-block; font-size: 0.68rem; font-family: ui-monospace, monospace; text-transform: uppercase; padding: 0.1rem 0.4rem; margin-right: 0.45rem; border: 1px solid var(--border); background: var(--elevated); color: var(--muted); }
    .table-wrap { overflow-x: auto; margin: 1rem 0; }
    table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    th, td { border: 1px solid var(--border); padding: 0.45rem 0.6rem; text-align: left; }
    footer { max-width: 1080px; margin: 0 auto; padding: 1.5rem 1rem 3rem; font-size: 0.8rem; color: var(--muted); border-top: 1px solid var(--border); }
  </style>
</head>
<body>
  <header>
    <div class="header-inner">
      <a href="#top" class="brand">VOM MENSCHEN FÜR MENSCHEN</a>
      <button type="button" class="theme-btn" id="themeBtn" aria-label="Farbschema wechseln">Hell / Dunkel</button>
    </div>
  </header>
  <main id="top" class="container">
    <nav class="toc" aria-label="Inhaltsverzeichnis">
      <h2>Inhaltsverzeichnis</h2>
      <ul>
          ${tocItems}
      </ul>
    </nav>
    <div>
      <section class="hero">
        <h1>VOM MENSCHEN FÜR MENSCHEN</h1>
        <p class="subtitle">Warum wir jetzt über die Zukunft der künstlichen Intelligenz mitentscheiden müssen</p>
        <p class="motto">Nicht glauben müssen. Nachvollziehen können. Selbst entscheiden dürfen.</p>
      </section>
      ${chapterSections}
    </div>
  </main>
  <footer>
    Quelle: ${escapeHtml(dossier.title)} · Statische, trackingfreie Ausgabe ohne Cookies.
  </footer>
  <script>
    (function(){
      var root = document.documentElement;
      var btn = document.getElementById('themeBtn');
      if (btn) {
        btn.addEventListener('click', function(){
          root.setAttribute('data-theme', root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
        });
      }
    })();
  </script>
</body>
</html>`;
}
