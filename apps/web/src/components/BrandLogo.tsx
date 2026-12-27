import { useId } from "react";
import type { Lang } from "../lib/api";

interface BrandIconProps {
  className?: string;
}

export function BrandIcon({ className = "h-9 w-9" }: BrandIconProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, "");
  const bgId = `${uid}-bg`;
  const glowTlId = `${uid}-glow-tl`;
  const glowBrId = `${uid}-glow-br`;
  const rimId = `${uid}-rim`;
  const arcId = `${uid}-arc`;
  const strokeId = `${uid}-stroke`;
  const clipId = `${uid}-clip`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="52%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
        <radialGradient id={glowTlId} cx="22%" cy="22%" r="55%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={glowBrId} cx="80%" cy="78%" r="58%">
          <stop offset="0%" stopColor="#EC4899" stopOpacity="0.30" />
          <stop offset="100%" stopColor="#EC4899" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.65" />
          <stop offset="50%" stopColor="#A5B4FC" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#F9A8D4" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id={arcId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="28%" stopColor="#818CF8" />
          <stop offset="55%" stopColor="#EC4899" />
          <stop offset="80%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
        <linearGradient id={strokeId} x1="15%" y1="10%" x2="88%" y2="90%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="34%" stopColor="#818CF8" />
          <stop offset="62%" stopColor="#EC4899" />
          <stop offset="85%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
        <clipPath id={clipId}>
          <rect x="0" y="0" width="512" height="512" rx="116" ry="116" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="512" height="512" fill={`url(#${bgId})`} />
        <rect x="0" y="0" width="512" height="512" fill={`url(#${glowTlId})`} />
        <rect x="0" y="0" width="512" height="512" fill={`url(#${glowBrId})`} />
        <path
          d="M 88 214 Q 256 62 424 214"
          fill="none"
          stroke={`url(#${arcId})`}
          strokeWidth="14"
          strokeLinecap="round"
          opacity="0.48"
        />
        <path
          d="M 152 366 L 152 168 L 356 366 L 356 168"
          fill="none"
          stroke={`url(#${strokeId})`}
          strokeWidth="46"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 152 366 L 152 168 L 356 366 L 356 168"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.22"
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="152" cy="366" r="38" fill="#0F172A" />
        <circle cx="152" cy="366" r="31" fill="#38BDF8" />
        <circle cx="152" cy="366" r="14" fill="#FFFFFF" />
        <circle cx="152" cy="168" r="38" fill="#0F172A" />
        <circle cx="152" cy="168" r="31" fill="#818CF8" />
        <circle cx="152" cy="168" r="14" fill="#FFFFFF" />
        <circle cx="356" cy="366" r="38" fill="#0F172A" />
        <circle cx="356" cy="366" r="31" fill="#EC4899" />
        <circle cx="356" cy="366" r="14" fill="#FFFFFF" />
        <circle cx="356" cy="168" r="40" fill="#0F172A" />
        <circle cx="356" cy="168" r="33" fill={`url(#${arcId})`} />
        <circle cx="356" cy="168" r="15" fill="#FFFFFF" />
        <path
          d="M 416 74 Q 419 102 446 105 Q 419 108 416 136 Q 413 108 386 105 Q 413 102 416 74 Z"
          fill="#FDE68A"
        />
        <circle cx="102" cy="126" r="8" fill="#FDE68A" opacity="0.9" />
        <rect
          x="6"
          y="6"
          width="500"
          height="500"
          rx="110"
          ry="110"
          fill="none"
          stroke={`url(#${rimId})`}
          strokeWidth="6"
        />
      </g>
    </svg>
  );
}

interface BrandLogoProps {
  size?: "sm" | "md";
  lang?: Lang;
  showSubtitle?: boolean;
}

export function BrandLogo({
  size = "md",
  lang = "ja",
  showSubtitle = true,
}: BrandLogoProps) {
  const iconClass = size === "sm" ? "h-7 w-7 shrink-0" : "h-9 w-9 shrink-0 shadow-sm rounded-xl";
  const wordmarkClass =
    size === "sm"
      ? "text-base font-extrabold tracking-tight text-slate-900"
      : "text-lg font-extrabold tracking-tight text-slate-900";

  return (
    <div className="flex shrink-0 items-center gap-2.5 text-left">
      <BrandIcon className={iconClass} />
      <div className="whitespace-nowrap">
        <div className="flex items-center gap-1.5">
          <span className={wordmarkClass}>
            にじナ
            <span className="bg-gradient-to-b from-amber-500 via-pink-500 to-indigo-500 bg-clip-text text-transparent">
              ！
            </span>
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
            UNOFFICIAL
          </span>
        </div>
        {showSubtitle && (
          <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
            nijina.link — {lang === "ja" ? "つながりが見える活動DB" : "Knowledge Graph Hub"}
          </p>
        )}
      </div>
    </div>
  );
}
