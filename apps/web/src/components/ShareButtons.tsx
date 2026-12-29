import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";

interface ShareButtonsProps {
  url: string;
  text: string;
  compact?: boolean;
}

export function ShareButtons({ url, text, compact = false }: ShareButtonsProps) {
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
        className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-zinc-900/10 bg-white font-semibold text-zinc-700 transition hover:border-zinc-900/25 hover:bg-zinc-50 ${padClass}`}
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600" />
            コピー済み
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" />
            URLコピー
          </>
        )}
      </button>
      <a
        href={shareUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-zinc-950 font-semibold text-white transition hover:bg-zinc-800 ${padClass}`}
      >
        <Share2 className="h-3.5 w-3.5" />
        Xでシェア
      </a>
    </div>
  );
}
