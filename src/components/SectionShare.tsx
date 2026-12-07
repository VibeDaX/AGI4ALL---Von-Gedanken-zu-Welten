import { Check, Copy, Share2, Twitter, Linkedin, Link2 } from "lucide-react";
import { useState } from "react";
import { LECTURE_META } from "../data/lectureData";

interface SectionShareProps {
  sectionTitle: string;
  sectionId: string;
}

export function SectionShare({ sectionTitle, sectionId }: SectionShareProps) {
  const [copied, setCopied] = useState(false);

  const currentUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}#${sectionId}`
      : `https://agi4all.org/#${sectionId}`;

  const shareText = `Höhen- und Lesetipp aus dem Vortrag AGI4ALL von Andy René Schloeffel: „${sectionTitle}“`;

  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    shareText
  )}&url=${encodeURIComponent(currentUrl)}`;

  const linkedinUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
    currentUrl
  )}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
        <Share2 className="w-3.5 h-3.5 text-[var(--accent-lapis)]" aria-hidden="true" />
        <span>Kapitel teilen</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={twitterUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Kapitel auf Twitter / X teilen"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] transition-colors whitespace-nowrap shrink-0"
        >
          <Twitter className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <span>Twitter / X</span>
        </a>

        <a
          href={linkedinUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Kapitel auf LinkedIn teilen"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] transition-colors whitespace-nowrap shrink-0"
        >
          <Linkedin className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
          <span>LinkedIn</span>
        </a>

        <button
          type="button"
          onClick={handleCopy}
          aria-label="Kapitel-Link in Zwischenablage kopieren"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--accent-lapis)] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[var(--accent-lapis)]" aria-hidden="true" />
              <span>Link kopiert</span>
            </>
          ) : (
            <>
              <Link2 className="w-3.5 h-3.5 text-[var(--ink-secondary)]" aria-hidden="true" />
              <span>Link kopieren</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
