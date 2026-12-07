import { jsPDF } from "jspdf";
import { GLOSSARY_ENTRIES } from "../data/glossaryData";
import {
  ALL_SOURCES,
  CASE_STUDIES,
  LECTURE_META,
  LECTURE_SECTIONS,
} from "../data/lectureData";

function normalizePdfText(text: string): string {
  return text
    .replace(/[\u201E\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2026/g, "...")
    .replace(/\u2192/g, "->")
    .replace(/\u2014/g, " - ")
    .replace(/\u00A0/g, " ");
}

function renderPrinciplesDiagramDataUrl(): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 560;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#faf8f4";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#d6d0c4";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);

  const cx = 480;
  const cy = 285;

  // Concentric circles
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = "#cbc3b4";
  ctx.beginPath();
  ctx.arc(cx, cy, 195, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.strokeStyle = "#d6d0c4";
  ctx.beginPath();
  ctx.arc(cx, cy, 130, 0, Math.PI * 2);
  ctx.stroke();

  // Axes
  ctx.beginPath();
  ctx.moveTo(cx - 240, cy);
  ctx.lineTo(cx + 240, cy);
  ctx.moveTo(cx, cy - 220);
  ctx.lineTo(cx, cy + 220);
  ctx.stroke();

  // Triangulation triangle
  const pts = [
    { x: cx, y: 78, label: "01 · Zugang" },
    { x: 295, y: 430, label: "02 · Beteiligung" },
    { x: 665, y: 430, label: "03 · Mitbestimmung" },
  ];

  ctx.strokeStyle = "#1e3a8a";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.closePath();
  ctx.stroke();

  // Core node
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy, 66, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1e3a8a";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#1c1917";
  ctx.font = "bold 24px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("Gedanke", cx, cy - 4);
  ctx.fillStyle = "#57534e";
  ctx.font = "15px sans-serif";
  ctx.fillText("wahrer Antrieb", cx, cy + 20);

  // Pillar labels
  ctx.font = "bold 17px sans-serif";
  for (const pt of pts) {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#1e3a8a";
    ctx.lineWidth = 2;
    const w = 190;
    const h = 38;
    ctx.fillRect(pt.x - w / 2, pt.y - h / 2, w, h);
    ctx.strokeRect(pt.x - w / 2, pt.y - h / 2, w, h);
    ctx.fillStyle = "#1c1917";
    ctx.fillText(pt.label, pt.x, pt.y + 6);
  }

  ctx.fillStyle = "#57534e";
  ctx.font = "14px monospace";
  ctx.textAlign = "left";
  ctx.fillText("ABB. 01 · LEITPRINZIP: VON GEDANKEN ZU WELTEN", 28, 36);

  return canvas.toDataURL("image/png");
}

function renderAnalyticsDiagramDataUrl(): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 460;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#d6d0c4";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);

  ctx.fillStyle = "#57534e";
  ctx.font = "14px monospace";
  ctx.textAlign = "left";
  ctx.fillText("ABB. 02 · SCHLUESSELBEGRIFFE & WISSENS-RADAR", 28, 36);

  // Left: Donut chart of keywords
  const keywords = [
    { label: "Demokratisierung", count: 14, color: "#1e3a8a" },
    { label: "Selbstbestimmung", count: 11, color: "#2563eb" },
    { label: "Agenten", count: 9, color: "#0284c7" },
    { label: "Verantwortung", count: 8, color: "#9a3412" },
    { label: "Fallbeispiele", count: 5, color: "#57534e" },
  ];
  const total = keywords.reduce((a, b) => a + b.count, 0);
  const pieX = 165;
  const pieY = 235;
  const pieR = 110;
  let startAngle = -Math.PI / 2;

  for (const kw of keywords) {
    const slice = (kw.count / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(pieX, pieY);
    ctx.arc(pieX, pieY, pieR, startAngle, startAngle + slice);
    ctx.closePath();
    ctx.fillStyle = kw.color;
    ctx.fill();
    startAngle += slice;
  }

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(pieX, pieY, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1c1917";
  ctx.font = "bold 24px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(String(total), pieX, pieY + 4);
  ctx.font = "12px sans-serif";
  ctx.fillStyle = "#57534e";
  ctx.fillText("Schluesselworte", pieX, pieY + 24);

  // Legend
  ctx.textAlign = "left";
  keywords.forEach((kw, idx) => {
    const y = 145 + idx * 42;
    ctx.fillStyle = kw.color;
    ctx.fillRect(305, y - 11, 14, 14);
    ctx.fillStyle = "#1c1917";
    ctx.font = "15px sans-serif";
    ctx.fillText(`${kw.label} (${kw.count})`, 330, y);
  });

  // Right: 5-axis Radar chart
  const rx = 740;
  const ry = 235;
  const rMax = 125;
  const dims = [
    { label: "Transparenz", score: 65 },
    { label: "Zugang", score: 70 },
    { label: "Mitgestaltung", score: 50 },
    { label: "Haftung", score: 55 },
    { label: "Sicherheit", score: 60 },
  ];

  ctx.strokeStyle = "#e2ddd3";
  ctx.lineWidth = 1.5;
  for (const level of [0.25, 0.5, 0.75, 1]) {
    ctx.beginPath();
    dims.forEach((_, i) => {
      const a = ((Math.PI * 2) / dims.length) * i - Math.PI / 2;
      const x = rx + rMax * level * Math.cos(a);
      const y = ry + rMax * level * Math.sin(a);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
  }

  dims.forEach((d, i) => {
    const a = ((Math.PI * 2) / dims.length) * i - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + rMax * Math.cos(a), ry + rMax * Math.sin(a));
    ctx.stroke();

    ctx.fillStyle = "#57534e";
    ctx.font = "13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      d.label,
      rx + (rMax + 26) * Math.cos(a),
      ry + (rMax + 20) * Math.sin(a) + 4
    );
  });

  ctx.beginPath();
  dims.forEach((d, i) => {
    const a = ((Math.PI * 2) / dims.length) * i - Math.PI / 2;
    const rad = (d.score / 100) * rMax;
    const x = rx + rad * Math.cos(a);
    const y = ry + rad * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = "rgba(30, 58, 138, 0.2)";
  ctx.fill();
  ctx.strokeStyle = "#1e3a8a";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  return canvas.toDataURL("image/png");
}

export async function downloadLectureAsPdf(): Promise<void> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 18) {
      doc.addPage();
      y = margin;
    }
  };

  const addWrappedText = (
    raw: string,
    options: {
      fontSize?: number;
      fontStyle?: "normal" | "bold" | "italic";
      color?: [number, number, number];
      lineHeightFactor?: number;
      indent?: number;
      spacingAfter?: number;
    } = {}
  ) => {
    const fontSize = options.fontSize ?? 10.5;
    const fontStyle = options.fontStyle ?? "normal";
    const color = options.color ?? [28, 25, 23];
    const lineHeight = fontSize * 0.3527 * (options.lineHeightFactor ?? 1.48);
    const indent = options.indent ?? 0;

    doc.setFont("helvetica", fontStyle);
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);

    const lines = doc.splitTextToSize(
      normalizePdfText(raw),
      contentWidth - indent
    ) as string[];

    for (const line of lines) {
      ensureSpace(lineHeight + 2);
      doc.text(line, margin + indent, y);
      y += lineHeight;
    }
    y += options.spacingAfter ?? 3;
  };

  // --- PAGE 1: COVER & ARCHITECTURAL DIAGRAM ---
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 95, 88);
  doc.text(
    normalizePdfText(
      `VORTRAGSMANUSKRIPT · STAND: ${LECTURE_META.date.toUpperCase()} · ${LECTURE_META.author.toUpperCase()}`
    ),
    margin,
    y
  );
  y += 10;

  addWrappedText(LECTURE_META.title, {
    fontSize: 24,
    fontStyle: "bold",
    color: [28, 25, 23],
    lineHeightFactor: 1.2,
    spacingAfter: 3,
  });

  addWrappedText(LECTURE_META.subtitle, {
    fontSize: 13.5,
    fontStyle: "italic",
    color: [87, 83, 78],
    spacingAfter: 5,
  });

  addWrappedText(LECTURE_META.deck, {
    fontSize: 10.5,
    color: [68, 64, 60],
    spacingAfter: 8,
  });

  doc.setDrawColor(214, 208, 196);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  const diagramUrl = renderPrinciplesDiagramDataUrl();
  if (diagramUrl) {
    const imgW = contentWidth;
    const imgH = (imgW * 560) / 960;
    doc.addImage(diagramUrl, "PNG", margin, y, imgW, imgH);
    y += imgH + 8;
  }

  addWrappedText(
    "Umfang: 12 Kapitel · ca. 26 Min. Lesezeit · 5 dokumentierte Fallbeispiele · 11 Primärquellen",
    {
      fontSize: 9.5,
      fontStyle: "bold",
      color: [30, 58, 138],
      spacingAfter: 4,
    }
  );

  // --- PAGE 2: EXECUTIVE SUMMARIES & ANALYTICS CHARTS ---
  doc.addPage();
  y = margin;

  addWrappedText("Zusammenfassungen & Diagramme", {
    fontSize: 17,
    fontStyle: "bold",
    color: [28, 25, 23],
    spacingAfter: 5,
  });

  const analyticsUrl = renderAnalyticsDiagramDataUrl();
  if (analyticsUrl) {
    const imgW = contentWidth;
    const imgH = (imgW * 460) / 960;
    doc.addImage(analyticsUrl, "PNG", margin, y, imgW, imgH);
    y += imgH + 8;
  }

  addWrappedText("Kapitelübersicht & Kernaussagen", {
    fontSize: 13,
    fontStyle: "bold",
    color: [30, 58, 138],
    spacingAfter: 4,
  });

  for (const sec of LECTURE_SECTIONS) {
    if (sec.marginNote) {
      ensureSpace(16);
      addWrappedText(
        `${sec.index}. ${sec.shortTitle} - ${sec.marginNote.title}`,
        {
          fontSize: 10,
          fontStyle: "bold",
          spacingAfter: 1,
        }
      );
      addWrappedText(sec.marginNote.body, {
        fontSize: 9.5,
        color: [87, 83, 78],
        indent: 4,
        spacingAfter: 3,
      });
    }
  }

  // --- FULL LECTURE MANUSCRIPT ---
  doc.addPage();
  y = margin;

  addWrappedText("Vollständiger Vortragstext", {
    fontSize: 18,
    fontStyle: "bold",
    color: [28, 25, 23],
    spacingAfter: 6,
  });

  for (const sec of LECTURE_SECTIONS) {
    ensureSpace(18);
    doc.setDrawColor(214, 208, 196);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;

    addWrappedText(`Kapitel ${sec.index} · ca. ${sec.readingMinutes} Min.`, {
      fontSize: 8.5,
      fontStyle: "bold",
      color: [30, 58, 138],
      spacingAfter: 1,
    });

    addWrappedText(sec.title, {
      fontSize: 14,
      fontStyle: "bold",
      color: [28, 25, 23],
      spacingAfter: 4,
    });

    for (const block of sec.blocks) {
      if (block.type === "paragraph" && block.text) {
        addWrappedText(block.text, {
          fontSize: 10.5,
          spacingAfter: 3,
        });
      } else if (block.type === "subheading" && block.text) {
        ensureSpace(12);
        addWrappedText(block.text, {
          fontSize: 12,
          fontStyle: "bold",
          color: [30, 58, 138],
          spacingAfter: 3,
        });
      } else if (block.type === "lead-quote" && block.text) {
        ensureSpace(14);
        addWrappedText(`"${block.text}"`, {
          fontSize: 11.5,
          fontStyle: "italic",
          color: [30, 58, 138],
          indent: 6,
          spacingAfter: 4,
        });
      } else if (block.type === "pillar-group" && block.pillars) {
        for (const pillar of block.pillars) {
          ensureSpace(14);
          addWrappedText(`${pillar.order}: ${pillar.title}`, {
            fontSize: 10.5,
            fontStyle: "bold",
            indent: 4,
            spacingAfter: 1,
          });
          addWrappedText(pillar.text, {
            fontSize: 10,
            color: [68, 64, 60],
            indent: 8,
            spacingAfter: 3,
          });
        }
      } else if (block.type === "case-study" && block.caseId) {
        const study = CASE_STUDIES[block.caseId];
        if (study) {
          ensureSpace(22);
          addWrappedText(
            `${study.number}: ${study.title} (${study.contextMeta})`,
            {
              fontSize: 11,
              fontStyle: "bold",
              color: [154, 52, 18],
              indent: 4,
              spacingAfter: 2,
            }
          );
          for (const p of study.paragraphs) {
            addWrappedText(p, {
              fontSize: 10,
              indent: 4,
              spacingAfter: 2,
            });
          }
          addWrappedText(study.takeaway, {
            fontSize: 10,
            fontStyle: "italic",
            color: [87, 83, 78],
            indent: 4,
            spacingAfter: 4,
          });
        }
      }
    }
    y += 4;
  }

  // --- SOURCES & GLOSSARY ---
  doc.addPage();
  y = margin;

  addWrappedText("Quellenverzeichnis", {
    fontSize: 15,
    fontStyle: "bold",
    spacingAfter: 4,
  });

  ALL_SOURCES.forEach((src, idx) => {
    ensureSpace(12);
    addWrappedText(
      `${String(idx + 1).padStart(2, "0")}. ${src.publisher}: ${src.label} (${src.date})`,
      {
        fontSize: 9.5,
        fontStyle: "bold",
        spacingAfter: 0.5,
      }
    );
    addWrappedText(src.url, {
      fontSize: 8.5,
      color: [30, 58, 138],
      indent: 4,
      spacingAfter: 2.5,
    });
  });

  y += 4;
  ensureSpace(16);
  addWrappedText("Glossar zentraler Begriffe", {
    fontSize: 15,
    fontStyle: "bold",
    spacingAfter: 4,
  });

  for (const entry of GLOSSARY_ENTRIES) {
    ensureSpace(14);
    addWrappedText(`${entry.term} (${entry.category})`, {
      fontSize: 10,
      fontStyle: "bold",
      spacingAfter: 0.5,
    });
    addWrappedText(entry.definition, {
      fontSize: 9.5,
      color: [68, 64, 60],
      indent: 4,
      spacingAfter: 2.5,
    });
  }

  // Page numbers footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(120, 113, 108);
    doc.text(
      normalizePdfText(
        `AGI4ALL - Von Gedanken zu Welten · ${LECTURE_META.author}`
      ),
      margin,
      pageHeight - 10
    );
    doc.text(
      `Seite ${i} von ${totalPages}`,
      pageWidth - margin,
      pageHeight - 10,
      { align: "right" }
    );
  }

  doc.save("AGI4ALL-Von-Gedanken-zu-Welten.pdf");
}
