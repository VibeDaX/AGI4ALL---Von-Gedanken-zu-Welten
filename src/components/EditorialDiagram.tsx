export function EditorialDiagram() {
  return (
    <figure className="h-full flex flex-col justify-between bg-[var(--bg-surface)] p-4 sm:p-5">
      <div className="flex items-center justify-between text-xs text-[var(--ink-muted)] font-mono-tabular border-b border-[var(--border-hairline)] pb-2.5">
        <span>Abb. 01 · Leitprinzip</span>
        <span>AGI4ALL</span>
      </div>

      <div className="my-3 flex items-center justify-center">
        <svg
          viewBox="0 0 360 320"
          className="w-full max-w-[295px] h-auto"
          role="img"
          aria-label="Diagramm: Von Gedanken zu Welten – Gedanke, Frage, Idee, Prüfung und gemeinsame Zukunft"
        >
          {/* Outer concentric architectural rings */}
          <circle
            cx="180"
            cy="155"
            r="128"
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
          <circle
            cx="180"
            cy="155"
            r="88"
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth="1"
          />
          <circle
            cx="180"
            cy="155"
            r="44"
            fill="var(--bg-elevated)"
            stroke="var(--accent-lapis)"
            strokeWidth="1.5"
          />

          {/* Crosshair axes */}
          <line
            x1="36"
            y1="155"
            x2="324"
            y2="155"
            stroke="var(--border-hairline)"
            strokeWidth="1"
          />
          <line
            x1="180"
            y1="18"
            x2="180"
            y2="294"
            stroke="var(--border-hairline)"
            strokeWidth="1"
          />

          {/* Center core: Gedanke */}
          <text
            x="180"
            y="152"
            textAnchor="middle"
            fill="var(--ink-primary)"
            fontSize="13"
            fontFamily="Syne, sans-serif"
            fontWeight="600"
          >
            Gedanke
          </text>
          <text
            x="180"
            y="168"
            textAnchor="middle"
            fill="var(--ink-muted)"
            fontSize="9"
            fontFamily="Inter, sans-serif"
          >
            wahrer Antrieb
          </text>

          {/* Top node: Zugang */}
          <rect
            x="132"
            y="16"
            width="96"
            height="28"
            rx="2"
            fill="var(--bg-elevated)"
            stroke="var(--border-hairline)"
            strokeWidth="1"
          />
          <text
            x="180"
            y="34"
            textAnchor="middle"
            fill="var(--ink-primary)"
            fontSize="11"
            fontFamily="Inter, sans-serif"
            fontWeight="600"
          >
            01 · Zugang
          </text>

          {/* Bottom-left node: Beteiligung */}
          <rect
            x="22"
            y="244"
            width="112"
            height="28"
            rx="2"
            fill="var(--bg-elevated)"
            stroke="var(--border-hairline)"
            strokeWidth="1"
          />
          <text
            x="78"
            y="262"
            textAnchor="middle"
            fill="var(--ink-primary)"
            fontSize="11"
            fontFamily="Inter, sans-serif"
            fontWeight="600"
          >
            02 · Beteiligung
          </text>

          {/* Bottom-right node: Mitbestimmung */}
          <rect
            x="216"
            y="244"
            width="124"
            height="28"
            rx="2"
            fill="var(--bg-elevated)"
            stroke="var(--border-hairline)"
            strokeWidth="1"
          />
          <text
            x="278"
            y="262"
            textAnchor="middle"
            fill="var(--ink-primary)"
            fontSize="11"
            fontFamily="Inter, sans-serif"
            fontWeight="600"
          >
            03 · Mitbestimmung
          </text>

          {/* Connecting triangulation triangle */}
          <polygon
            points="180,44 78,244 278,244"
            fill="none"
            stroke="var(--accent-lapis)"
            strokeWidth="1"
            strokeOpacity="0.45"
          />

          {/* Small vertex nodes on inner ring */}
          <circle cx="180" cy="67" r="3.5" fill="var(--accent-lapis)" />
          <circle cx="104" cy="200" r="3.5" fill="var(--accent-lapis)" />
          <circle cx="256" cy="200" r="3.5" fill="var(--accent-lapis)" />
        </svg>
      </div>

      <figcaption className="border-t border-[var(--border-hairline)] pt-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
        <span className="font-display italic text-[var(--ink-primary)]">
          „Der Gedanke – nicht der Code – ist der wahre Antrieb.“
        </span>{" "}
        Zusammenarbeit zwischen Mensch und KI entlang der drei Grundpfeiler Zugang,
        Beteiligung und Mitbestimmung.
      </figcaption>
    </figure>
  );
}
