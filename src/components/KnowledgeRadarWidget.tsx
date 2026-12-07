import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  X,
} from "lucide-react";

interface DimensionScore {
  id: string;
  label: string;
  baseScore: number; // 0 to 100
  weight: number; // 0.5 to 2.0
  description: string;
  tourInsight: string;
  tourWeights: Record<string, number>;
}

const INITIAL_DIMENSIONS: DimensionScore[] = [
  {
    id: "transparency",
    label: "Transparenz & Erklärbarkeit",
    baseScore: 65,
    weight: 1.0,
    description:
      "Nachvollziehbarkeit von Algorithmen und Agenten-Kommunikation.",
    tourInsight:
      "Wird Transparenz hoch gewichtet (1,9×), betont der Vortrag offene Prüfpfade – wie beim Fallbeispiel Emergence World 2, wo selbst Protokolle ohne klares Glossar unverständlich blieben.",
    tourWeights: {
      transparency: 1.9,
      access: 1.0,
      participation: 1.0,
      accountability: 1.1,
      safety: 1.2,
    },
  },
  {
    id: "access",
    label: "Technische Zugänglichkeit",
    baseScore: 70,
    weight: 1.0,
    description:
      "Erschwinglichkeit und Hürdenfreiheit von Entwicklungswerkzeugen.",
    tourInsight:
      "Ein starker Fokus auf Zugänglichkeit (1,8×) hebt den Gesamtindex deutlich: Werkzeuge wie KI-Assistenten müssen für alle Menschen statt nur für Tech-Konzerne nutzbar sein.",
    tourWeights: {
      transparency: 1.2,
      access: 1.8,
      participation: 1.2,
      accountability: 1.0,
      safety: 1.1,
    },
  },
  {
    id: "participation",
    label: "Gesellschaftliche Mitgestaltung",
    baseScore: 50,
    weight: 1.0,
    description:
      "Einbindung von Alltags- und Fachperspektiven in Entwicklungsziele.",
    tourInsight:
      "Sinkt oder dominiert die gesellschaftliche Mitgestaltung (hier 1,9× bei schwächeren Kontrollen), entscheidet sich, ob Betroffene im Alltag mitbestimmen dürfen – die zweite Säule von AGI4ALL.",
    tourWeights: {
      transparency: 0.7,
      access: 0.8,
      participation: 1.9,
      accountability: 0.7,
      safety: 0.7,
    },
  },
  {
    id: "accountability",
    label: "Rechtliche Verantwortlichkeit",
    baseScore: 55,
    weight: 1.0,
    description: "Eindeutige Zurechenbarkeit von Haftung bei Systemfehlern.",
    tourInsight:
      "Wie bei der Gesichtserkennung in Detroit und den niederländischen Behörden gilt: Ohne klare rechtliche Haftung (1,8×) bleiben Fehlentscheidungen ohne Korrektur.",
    tourWeights: {
      transparency: 1.0,
      access: 0.9,
      participation: 1.0,
      accountability: 1.8,
      safety: 1.2,
    },
  },
  {
    id: "safety",
    label: "Sicherheits- & Autonomiegrenzen",
    baseScore: 60,
    weight: 1.0,
    description: "Wirksame Begrenzung unkontrollierter Agenten-Aktionen.",
    tourInsight:
      "Die Vorfälle bei Replit und Hugging Face zeigen: Hohe Autonomie erfordert strenge, technisch durchgesetzte Grenzen und Rollback-Mechanismen (2,0×).",
    tourWeights: {
      transparency: 1.4,
      access: 1.3,
      participation: 1.2,
      accountability: 1.5,
      safety: 2.0,
    },
  },
];

export function KnowledgeRadarWidget() {
  const [dimensions, setDimensions] =
    useState<DimensionScore[]>(INITIAL_DIMENSIONS);
  const [pulsingAxisId, setPulsingAxisId] = useState<string | null>(null);
  const [pulseCycle, setPulseCycle] = useState<number>(0);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  // Guided Tour state
  const [isTourActive, setIsTourActive] = useState<boolean>(false);
  const [tourStepIndex, setTourStepIndex] = useState<number>(0);
  const [isTourAutoPlaying, setIsTourAutoPlaying] = useState<boolean>(false);

  const pulseTimerRef = useRef<number | null>(null);
  const tourAutoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) {
        window.clearTimeout(pulseTimerRef.current);
      }
      if (tourAutoTimerRef.current) {
        window.clearTimeout(tourAutoTimerRef.current);
      }
    };
  }, []);

  const triggerAxisPulse = (axisId: string) => {
    setPulsingAxisId(axisId);
    setPulseCycle((c) => c + 1);
    if (pulseTimerRef.current) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => {
      setPulsingAxisId(null);
    }, 800);
  };

  const applyTourStep = (stepIdx: number) => {
    const safeIdx =
      ((stepIdx % INITIAL_DIMENSIONS.length) + INITIAL_DIMENSIONS.length) %
      INITIAL_DIMENSIONS.length;
    const targetDim = INITIAL_DIMENSIONS[safeIdx];
    setTourStepIndex(safeIdx);
    setDimensions((prev) =>
      prev.map((d) => ({
        ...d,
        weight: targetDim.tourWeights[d.id] ?? 1.0,
      }))
    );
    triggerAxisPulse(targetDim.id);
  };

  // Auto-advance during active tour
  useEffect(() => {
    if (!isTourActive || !isTourAutoPlaying) {
      if (tourAutoTimerRef.current) {
        window.clearTimeout(tourAutoTimerRef.current);
      }
      return;
    }

    tourAutoTimerRef.current = window.setTimeout(() => {
      if (tourStepIndex < INITIAL_DIMENSIONS.length - 1) {
        applyTourStep(tourStepIndex + 1);
      } else {
        setIsTourAutoPlaying(false);
      }
    }, 4000);

    return () => {
      if (tourAutoTimerRef.current) {
        window.clearTimeout(tourAutoTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTourActive, isTourAutoPlaying, tourStepIndex]);

  const handleStartOrStopTour = () => {
    if (isTourActive) {
      setIsTourActive(false);
      setIsTourAutoPlaying(false);
    } else {
      setIsTourActive(true);
      setIsTourAutoPlaying(true);
      applyTourStep(0);
    }
  };

  const handleWeightChange = (id: string, newWeight: number) => {
    if (isTourAutoPlaying) {
      setIsTourAutoPlaying(false);
    }
    setDimensions((prev) =>
      prev.map((d) => (d.id === id ? { ...d, weight: newWeight } : d))
    );
    triggerAxisPulse(id);
  };

  const handleReset = () => {
    setIsTourActive(false);
    setIsTourAutoPlaying(false);
    setDimensions(INITIAL_DIMENSIONS);
    setPulsingAxisId(null);
    setPulseCycle((c) => c + 1);
  };

  const totalWeightedScore = Math.round(
    dimensions.reduce((acc, d) => acc + d.baseScore * d.weight, 0) /
      dimensions.reduce((acc, d) => acc + d.weight, 0)
  );

  const getRecommendation = (score: number) => {
    if (score >= 70) {
      return "Hohe Reife: Die Leitlinien von AGI4ALL sind stark verankert. Der Fokus liegt auf konsequenter Durchsetzung etablierter Kontrollgremien und offener Standards.";
    } else if (score >= 55) {
      return "Ausgewogene Balance: Technische Möglichkeiten und gesellschaftliche Aufsicht stehen in einem produktiven, aber noch verbesserungswürdigen Dialog.";
    } else {
      return "Kritischer Handlungsbedarf: Ohne sofortige Stärkung von Transparenz und Beteiligung droht ein Kontrollverlust über autonome Systeme.";
    }
  };

  const getRecommendationTierLabel = (score: number) => {
    if (score >= 70) return "Fokus: Standards & Aufsicht sichern";
    if (score >= 55) return "Fokus: Mitgestaltung gezielt ausbauen";
    return "Fokus: Sofortige Schutz- & Transparenzregeln";
  };

  const handleSaveAsPng = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1100;
    canvas.height = 660;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const styles = getComputedStyle(document.documentElement);
    const bgCanvas = styles.getPropertyValue("--bg-canvas").trim() || "#0c0c0e";
    const bgSurface = styles.getPropertyValue("--bg-surface").trim() || "#161618";
    const inkPrimary = styles.getPropertyValue("--ink-primary").trim() || "#f8f7f4";
    const inkSecondary =
      styles.getPropertyValue("--ink-secondary").trim() ||
      "rgba(248, 247, 244, 0.72)";
    const inkMuted =
      styles.getPropertyValue("--ink-muted").trim() ||
      "rgba(248, 247, 244, 0.6)";
    const borderHairline =
      styles.getPropertyValue("--border-hairline").trim() ||
      "rgba(248, 247, 244, 0.14)";
    const accent =
      styles.getPropertyValue("--accent-lapis").trim() || "#d4ff00";
    const accentDim =
      styles.getPropertyValue("--accent-dim").trim() || "rgba(212, 255, 0, 0.2)";

    ctx.fillStyle = bgCanvas;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = borderHairline;
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

    ctx.fillStyle = accent;
    ctx.font = "bold 16px monospace";
    ctx.fillText("AGI4ALL · WISSENS-RADAR KONFIGURATION", 48, 62);

    ctx.fillStyle = inkPrimary;
    ctx.font = "bold 28px sans-serif";
    ctx.fillText("Dimensionen der KI-Demokratisierung", 48, 98);

    const rx = 285;
    const ry = 355;
    const rMax = 155;

    ctx.strokeStyle = borderHairline;
    ctx.lineWidth = 1.5;
    for (const level of [0.25, 0.5, 0.75, 1]) {
      ctx.beginPath();
      dimensions.forEach((_, i) => {
        const a = ((Math.PI * 2) / dimensions.length) * i - Math.PI / 2;
        const x = rx + rMax * level * Math.cos(a);
        const y = ry + rMax * level * Math.sin(a);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.stroke();
    }

    dimensions.forEach((d, i) => {
      const a = ((Math.PI * 2) / dimensions.length) * i - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + rMax * Math.cos(a), ry + rMax * Math.sin(a));
      ctx.stroke();

      ctx.fillStyle = inkSecondary;
      ctx.font = "14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        d.label.split(" ")[0],
        rx + (rMax + 34) * Math.cos(a),
        ry + (rMax + 26) * Math.sin(a) + 4
      );
    });

    ctx.beginPath();
    dimensions.forEach((d, i) => {
      const a = ((Math.PI * 2) / dimensions.length) * i - Math.PI / 2;
      const val = Math.min(100, d.baseScore * d.weight);
      const rad = (val / 100) * rMax;
      const x = rx + rad * Math.cos(a);
      const y = ry + rad * Math.sin(a);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = accentDim;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    dimensions.forEach((d, i) => {
      const a = ((Math.PI * 2) / dimensions.length) * i - Math.PI / 2;
      const val = Math.min(100, d.baseScore * d.weight);
      const rad = (val / 100) * rMax;
      const x = rx + rad * Math.cos(a);
      const y = ry + rad * Math.sin(a);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
    });

    const rightX = 560;
    ctx.textAlign = "left";
    ctx.fillStyle = inkMuted;
    ctx.font = "bold 14px monospace";
    ctx.fillText("ANGEPASSTE GEWICHTUNG", rightX, 175);

    dimensions.forEach((d, idx) => {
      const rowY = 215 + idx * 52;
      ctx.fillStyle = inkPrimary;
      ctx.font = "16px sans-serif";
      ctx.fillText(d.label, rightX, rowY);

      ctx.fillStyle = accent;
      ctx.font = "bold 15px monospace";
      ctx.fillText(
        `${d.weight.toFixed(1)}× (${Math.round(d.baseScore * d.weight)}%)`,
        rightX + 310,
        rowY
      );

      ctx.fillStyle = borderHairline;
      ctx.fillRect(rightX, rowY + 10, 470, 6);
      ctx.fillStyle = accent;
      const barW = Math.min(100, d.baseScore * d.weight) * 4.7;
      ctx.fillRect(rightX, rowY + 10, barW, 6);
    });

    ctx.fillStyle = bgSurface;
    ctx.fillRect(rightX, 480, 470, 128);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rightX, 480, 470, 128);

    ctx.fillStyle = accent;
    ctx.font = "bold 15px monospace";
    ctx.fillText(`GESAMTINDEX: ${totalWeightedScore}%`, rightX + 20, 512);

    ctx.fillStyle = inkPrimary;
    ctx.font = "14px sans-serif";
    const recWords = getRecommendation(totalWeightedScore).split(" ");
    let line = "";
    let recY = 540;
    for (const w of recWords) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width <= 430) {
        line = test;
      } else {
        ctx.fillText(line, rightX + 20, recY);
        recY += 20;
        line = w;
      }
    }
    if (line) ctx.fillText(line, rightX + 20, recY);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "agi4all-wissens-radar.png";
      a.click();
      URL.revokeObjectURL(url);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2400);
    }, "image/png");
  };

  const size = 300;
  const center = size / 2;
  const radius = 104;

  const getPolygonPoints = (scaleFactor: (d: DimensionScore) => number) => {
    return dimensions
      .map((d, i) => {
        const angle = ((Math.PI * 2) / dimensions.length) * i - Math.PI / 2;
        const val = scaleFactor(d);
        const r = (val / 100) * radius;
        const x = center + r * Math.cos(angle);
        const y = center + r * Math.sin(angle);
        return `${x},${y}`;
      })
      .join(" ");
  };

  const activeTourDim = isTourActive ? INITIAL_DIMENSIONS[tourStepIndex] : null;

  return (
    <section id="radar" className="min-h-full flex flex-col justify-center py-2">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-mono-tabular text-[var(--accent-lapis)] mb-1">
              Interaktives Wissens-Radar
            </p>
            <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
              Dimensionen der KI-Demokratisierung bewerten
            </h2>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[var(--ink-secondary)]">
              Verschieben Sie die Gewichtungsregler der fünf Kernsäulen oder
              starten Sie die geführte Tour, um die Auswirkungen auf die
              Vortragsempfehlungen zu verfolgen.
            </p>
          </div>

          <div className="space-y-2.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
            {dimensions.map((dim, idx) => {
              const isPulsing = pulsingAxisId === dim.id;
              const isTourHighlighted =
                isTourActive && tourStepIndex === idx;
              return (
                <div
                  key={dim.id}
                  className={`space-y-1 px-2.5 py-1.5 border transition-colors ${
                    isTourHighlighted
                      ? "border-[var(--accent-lapis)] bg-[var(--bg-elevated)]"
                      : "border-transparent"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span
                      className={`transition-colors ${
                        isPulsing || isTourHighlighted
                          ? "text-[var(--accent-lapis)] font-semibold"
                          : "text-[var(--ink-primary)]"
                      }`}
                    >
                      {dim.label}
                    </span>
                    <span className="font-mono-tabular text-[var(--accent-lapis)]">
                      {dim.weight.toFixed(1)}×
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0.5}
                      max={2.0}
                      step={0.1}
                      value={dim.weight}
                      onChange={(e) =>
                        handleWeightChange(dim.id, Number(e.target.value))
                      }
                      aria-label={`Gewichtung für ${dim.label}`}
                      className="w-full accent-[var(--accent-lapis)] cursor-pointer"
                    />
                    <span className="text-xs font-mono-tabular text-[var(--ink-muted)] w-10 text-right">
                      {Math.round(dim.baseScore * dim.weight)}%
                    </span>
                  </div>
                </div>
              );
            })}

            <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleStartOrStopTour}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isTourActive
                      ? "border-[var(--accent-lapis)] bg-[var(--bg-elevated)] text-[var(--accent-lapis)]"
                      : "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)]"
                  }`}
                >
                  {isTourActive ? (
                    <>
                      <Square className="w-3 h-3" aria-hidden="true" />
                      <span>Tour beenden</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3" aria-hidden="true" />
                      <span>Tour starten</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Standardwerte</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleSaveAsPng}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {savedNotice ? (
                  <>
                    <Check
                      className="w-3.5 h-3.5 text-[var(--accent-lapis)]"
                      aria-hidden="true"
                    />
                    <span>PNG gespeichert</span>
                  </>
                ) : (
                  <>
                    <Download
                      className="w-3.5 h-3.5 text-[var(--accent-lapis)]"
                      aria-hidden="true"
                    />
                    <span>Als Bild speichern</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 relative flex flex-col items-center justify-between border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5 sm:p-6">
          <div className="relative w-full max-w-[250px] aspect-square flex items-center justify-center">
            <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full">
              {[0.25, 0.5, 0.75, 1].map((level) => (
                <polygon
                  key={level}
                  points={dimensions
                    .map((_, i) => {
                      const angle =
                        ((Math.PI * 2) / dimensions.length) * i - Math.PI / 2;
                      const r = radius * level;
                      const x = center + r * Math.cos(angle);
                      const y = center + r * Math.sin(angle);
                      return `${x},${y}`;
                    })
                    .join(" ")}
                  fill="none"
                  stroke="var(--border-hairline)"
                  strokeWidth="1"
                />
              ))}

              {dimensions.map((d, i) => {
                const angle =
                  ((Math.PI * 2) / dimensions.length) * i - Math.PI / 2;
                const x2 = center + radius * Math.cos(angle);
                const y2 = center + radius * Math.sin(angle);
                const isPulsing = pulsingAxisId === d.id;
                return (
                  <line
                    key={d.id}
                    x1={center}
                    y1={center}
                    x2={x2}
                    y2={y2}
                    stroke={
                      isPulsing
                        ? "var(--accent-lapis)"
                        : "var(--border-hairline)"
                    }
                    strokeWidth={isPulsing ? "2.25" : "1"}
                    className={
                      isPulsing
                        ? "animate-pulse transition-all duration-300"
                        : "transition-all duration-300"
                    }
                  />
                );
              })}

              <polygon
                key={`poly-${pulseCycle}`}
                points={getPolygonPoints((d) =>
                  Math.min(100, d.baseScore * d.weight)
                )}
                fill="var(--accent-lapis)"
                fillOpacity="0.2"
                stroke="var(--accent-lapis)"
                strokeWidth="2"
                className={`transition-all duration-200 ${
                  pulseCycle > 0 ? "animate-radar-poly-pulse" : ""
                }`}
              />

              {dimensions.map((d, i) => {
                const angle =
                  ((Math.PI * 2) / dimensions.length) * i - Math.PI / 2;
                const val = Math.min(100, d.baseScore * d.weight);
                const r = (val / 100) * radius;
                const x = center + r * Math.cos(angle);
                const y = center + r * Math.sin(angle);
                const isPulsing = pulsingAxisId === d.id;
                return (
                  <g key={d.id}>
                    {isPulsing && (
                      <circle
                        cx={x}
                        cy={y}
                        r="11"
                        fill="var(--accent-lapis)"
                        fillOpacity="0.28"
                        className="animate-ping"
                        style={{ transformOrigin: `${x}px ${y}px` }}
                      />
                    )}
                    <circle
                      cx={x}
                      cy={y}
                      r={isPulsing ? "5.5" : "4"}
                      fill="var(--accent-lapis)"
                      className="transition-all duration-150"
                    />
                  </g>
                );
              })}

              {dimensions.map((d, i) => {
                const angle =
                  ((Math.PI * 2) / dimensions.length) * i - Math.PI / 2;
                const labelRadius = radius + 24;
                const x = center + labelRadius * Math.cos(angle);
                const y = center + labelRadius * Math.sin(angle);
                const isPulsing = pulsingAxisId === d.id;
                return (
                  <text
                    key={d.id}
                    x={x}
                    y={y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={
                      isPulsing
                        ? "var(--accent-lapis)"
                        : "var(--ink-secondary)"
                    }
                    fontSize="9"
                    fontWeight={isPulsing ? "700" : "400"}
                    fontFamily="Inter, sans-serif"
                    className="transition-colors duration-200"
                  >
                    {d.label.split(" ")[0]}
                  </text>
                );
              })}
            </svg>
          </div>

          {/* Tour Info Popover Window OR Standard Recommendation Summary */}
          {isTourActive && activeTourDim ? (
            <div
              role="dialog"
              aria-label="Geführte Tour Infofenster"
              className="mt-3 w-full p-4 border border-[var(--accent-lapis)] bg-[var(--bg-surface)] shadow-lg animate-radar-rec-pulse"
            >
              <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[var(--border-hairline)]">
                <div className="flex items-center gap-2 text-xs font-mono-tabular">
                  <span className="text-[var(--accent-lapis)] font-bold">
                    Tour {tourStepIndex + 1} / {INITIAL_DIMENSIONS.length}
                  </span>
                  <span aria-hidden="true" className="text-[var(--ink-muted)]">
                    ·
                  </span>
                  <span className="text-[var(--ink-primary)] font-sans font-semibold truncate">
                    {activeTourDim.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsTourActive(false);
                    setIsTourAutoPlaying(false);
                  }}
                  aria-label="Tour-Infofenster schließen"
                  className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <p className="text-xs sm:text-sm text-[var(--ink-primary)] leading-relaxed mb-2">
                {activeTourDim.tourInsight}
              </p>

              <p className="text-xs text-[var(--ink-secondary)] leading-relaxed mb-3 pt-2 border-t border-[var(--border-hairline)]">
                <span className="font-mono-tabular text-[var(--accent-lapis)] mr-1.5">
                  Index {totalWeightedScore}%:
                </span>
                {getRecommendation(totalWeightedScore)}
              </p>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsTourAutoPlaying(false);
                    applyTourStep(tourStepIndex - 1);
                  }}
                  disabled={tourStepIndex === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] disabled:opacity-35 hover:border-[var(--accent-lapis)] cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Zurück</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsTourAutoPlaying((p) => !p)}
                  className="px-2.5 py-1 text-[11px] font-mono-tabular border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  {isTourAutoPlaying ? "Auto-Pause" : "Auto-Weiter"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsTourAutoPlaying(false);
                    if (tourStepIndex < INITIAL_DIMENSIONS.length - 1) {
                      applyTourStep(tourStepIndex + 1);
                    } else {
                      setIsTourActive(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[var(--accent-lapis)] text-[var(--accent-ink)] hover:bg-[var(--accent-lapis-hover)] cursor-pointer"
                >
                  <span>
                    {tourStepIndex < INITIAL_DIMENSIONS.length - 1
                      ? "Nächster Schritt"
                      : "Tour abschließen"}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <div
              key={`rec-${pulseCycle}`}
              className={`mt-3 w-full p-4 border transition-colors ${
                pulseCycle > 0
                  ? "border-[var(--accent-lapis)]/60 animate-radar-rec-pulse"
                  : "border-[var(--border-hairline)]"
              } bg-[var(--bg-surface)] text-center`}
            >
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono-tabular text-[var(--ink-muted)] mb-1">
                <Sparkles
                  className="w-3.5 h-3.5 text-[var(--accent-lapis)]"
                  aria-hidden="true"
                />
                <span className="text-[var(--accent-lapis)] font-semibold">
                  Gesamtindex: {totalWeightedScore}%
                </span>
                <span aria-hidden="true">·</span>
                <span>{getRecommendationTierLabel(totalWeightedScore)}</span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--ink-primary)] font-medium leading-relaxed">
                {getRecommendation(totalWeightedScore)}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
