import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import type { Lang } from "../lib/api";

interface ShareButtonsProps {
  url: string;
  text: string;
  lang?: Lang;
  compact?: boolean;
}

export function ShareButtons({ url, text, lang = "ja", compact = false }: ShareButtonsProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard failures in restricted contexts
    }
  };

  const padClass = compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs";

  return (
    <div className="inline-flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        onClick={handleCopy}
        className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white font-bold text-slate-700 transition hover:bg-slate-50 ${padClass}`}
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600" />
            {lang === "ja" ? "コピー済み" : "Copied"}
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" />
            {lang === "ja" ? "URLコピー" : "Copy URL"}
          </>
        )}
      </button>
      <a
        href={shareUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-slate-900 font-bold text-white transition hover:bg-slate-700 ${padClass}`}
      >
        <Share2 className="h-3.5 w-3.5" />
        {lang === "ja" ? "Xでシェア" : "Share on X"}
      </a>
    </div>
  );
}
