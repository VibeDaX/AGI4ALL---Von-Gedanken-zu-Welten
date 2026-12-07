import { LECTURE_META } from "../data/lectureData";

export function formatQuoteSnippet(
  quoteText: string,
  sectionIndex: string,
  sectionTitle: string
): string {
  const url =
    typeof window !== "undefined"
      ? window.location.href.split("#")[0]
      : "https://agi4all.org";
  return `„${quoteText}“\n\n— ${LECTURE_META.author}, ${LECTURE_META.title} (Kapitel ${sectionIndex}: ${sectionTitle})\n${url}`;
}

export async function renderQuoteCardPngBlob(
  quoteText: string,
  sectionIndex: string,
  sectionTitle: string
): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Dark editorial card matching Design Variation 2
  ctx.fillStyle = "#0c0c0e";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer hairline frame
  ctx.strokeStyle = "rgba(248, 247, 244, 0.14)";
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  // Accent vertical bar on quote
  ctx.fillStyle = "#d4ff00";
  ctx.fillRect(88, 120, 6, 330);

  // Header metadata
  ctx.fillStyle = "#d4ff00";
  ctx.font = "bold 20px monospace";
  ctx.fillText(
    `AGI4ALL · KAPITEL ${sectionIndex} · ${sectionTitle.toUpperCase()}`,
    88,
    82
  );

  // Quote text wrapping
  ctx.fillStyle = "#f8f7f4";
  const fontSize = quoteText.length > 150 ? 34 : quoteText.length > 90 ? 40 : 48;
  ctx.font = `italic ${fontSize}px Georgia, serif`;
  const maxW = 980;
  const words = quoteText.split(/\s+/);
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxW) {
      currentLine = testLine;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);

  const lineHeight = fontSize * 1.35;
  let y = 175;
  for (const line of lines.slice(0, 6)) {
    ctx.fillText(line, 124, y);
    y += lineHeight;
  }

  // Footer attribution
  ctx.fillStyle = "rgba(248, 247, 244, 0.72)";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(LECTURE_META.author, 88, 540);
  ctx.fillStyle = "rgba(248, 247, 244, 0.48)";
  ctx.font = "18px monospace";
  ctx.fillText(`${LECTURE_META.title} · ${LECTURE_META.date}`, 88, 572);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

export async function copyQuoteSnippetOrImage(
  quoteText: string,
  sectionIndex: string,
  sectionTitle: string,
  mode: "snippet" | "image"
): Promise<"snippet" | "image-copied" | "image-downloaded"> {
  const snippet = formatQuoteSnippet(quoteText, sectionIndex, sectionTitle);

  if (mode === "snippet") {
    await navigator.clipboard.writeText(snippet);
    return "snippet";
  }

  const blob = await renderQuoteCardPngBlob(
    quoteText,
    sectionIndex,
    sectionTitle
  );
  if (blob && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "image/png": blob,
        }),
      ]);
      return "image-copied";
    } catch {
      // Fallback to downloading PNG if image clipboard write is restricted
    }
  }

  if (blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `agi4all-zitat-${sectionIndex}.png`;
    a.click();
    URL.revokeObjectURL(url);
    return "image-downloaded";
  }

  await navigator.clipboard.writeText(snippet);
  return "snippet";
}
