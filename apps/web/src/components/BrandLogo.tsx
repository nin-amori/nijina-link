import { useId } from "react";
import type { Lang } from "../lib/api";

interface BrandIconProps {
  className?: string;
}

export function BrandIcon({ className = "h-9 w-9" }: BrandIconProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, "");
  const bgId = `${uid}-bg`;
  const auroraCyanId = `${uid}-ac`;
  const auroraPinkId = `${uid}-ap`;
  const auroraWarmId = `${uid}-aw`;
  const sheenId = `${uid}-sh`;
  const rimId = `${uid}-rim`;
  const arcId = `${uid}-arc`;
  const leftId = `${uid}-lp`;
  const diagId = `${uid}-db`;
  const rightId = `${uid}-rp`;
  const orbBLId = `${uid}-obl`;
  const orbTLId = `${uid}-otl`;
  const orbBRId = `${uid}-obr`;
  const orbTRId = `${uid}-otr`;
  const sparkId = `${uid}-sp`;
  const clipId = `${uid}-clip`;
  const diagShadowId = `${uid}-ds`;
  const orbShadowId = `${uid}-os`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#090D1F" />
          <stop offset="50%" stopColor="#17163E" />
          <stop offset="100%" stopColor="#2B1B54" />
        </linearGradient>
        <radialGradient id={auroraCyanId} cx="24%" cy="72%" r="58%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={auroraPinkId} cx="76%" cy="28%" r="54%">
          <stop offset="0%" stopColor="#34D399" stopOpacity="0.22" />
          <stop offset="48%" stopColor="#EC4899" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#EC4899" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={auroraWarmId} cx="76%" cy="78%" r="48%">
          <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#F43F5E" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={sheenId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.10" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.50" />
          <stop offset="38%" stopColor="#A5B4FC" stopOpacity="0.14" />
          <stop offset="72%" stopColor="#F9A8D4" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#6EE7B7" stopOpacity="0.44" />
        </linearGradient>
        <linearGradient id={arcId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.08" />
          <stop offset="22%" stopColor="#38BDF8" stopOpacity="0.65" />
          <stop offset="50%" stopColor="#D946EF" stopOpacity="0.58" />
          <stop offset="78%" stopColor="#FBBF24" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#34D399" stopOpacity="0.08" />
        </linearGradient>
        <linearGradient id={leftId} x1="152" y1="364" x2="152" y2="164" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#818CF8" />
        </linearGradient>
        <linearGradient id={diagId} x1="152" y1="164" x2="360" y2="364" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818CF8" />
          <stop offset="48%" stopColor="#D946EF" />
          <stop offset="100%" stopColor="#F43F5E" />
        </linearGradient>
        <linearGradient id={rightId} x1="360" y1="364" x2="360" y2="164" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="52%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#34D399" />
        </linearGradient>
        <radialGradient id={orbBLId} cx="38%" cy="34%" r="65%">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="45%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </radialGradient>
        <radialGradient id={orbTLId} cx="38%" cy="34%" r="65%">
          <stop offset="0%" stopColor="#E0E7FF" />
          <stop offset="45%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#4F46E5" />
        </radialGradient>
        <radialGradient id={orbBRId} cx="38%" cy="34%" r="65%">
          <stop offset="0%" stopColor="#FFE4E6" />
          <stop offset="45%" stopColor="#F43F5E" />
          <stop offset="100%" stopColor="#BE123C" />
        </radialGradient>
        <radialGradient id={orbTRId} cx="36%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#ECFDF5" />
          <stop offset="45%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </radialGradient>
        <linearGradient id={sparkId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>
        <filter id={diagShadowId} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#050712" floodOpacity="0.55" />
        </filter>
        <filter id={orbShadowId} x="-60%" y="-60%" width="220%" height="220%">
          <feDropShadow dx="0" dy="5" stdDeviation="7" floodColor="#050712" floodOpacity="0.50" />
        </filter>
        <clipPath id={clipId}>
          <rect x="0" y="0" width="512" height="512" rx="116" ry="116" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="512" height="512" fill={`url(#${bgId})`} />
        <rect x="0" y="0" width="512" height="512" fill={`url(#${auroraCyanId})`} />
        <rect x="0" y="0" width="512" height="512" fill={`url(#${auroraPinkId})`} />
        <rect x="0" y="0" width="512" height="512" fill={`url(#${auroraWarmId})`} />
        <path d="M 0 0 H 512 V 168 Q 256 238 0 168 Z" fill={`url(#${sheenId})`} />
        <path
          d="M 66 244 Q 256 44 446 244"
          fill="none"
          stroke={`url(#${arcId})`}
          strokeWidth="6"
          strokeLinecap="round"
        />
        <line
          x1="152" y1="364" x2="152" y2="164"
          stroke={`url(#${leftId})`} strokeWidth="46" strokeLinecap="round"
        />
        <line
          x1="152" y1="358" x2="152" y2="170"
          stroke="#FFFFFF" strokeOpacity="0.24" strokeWidth="6" strokeLinecap="round"
        />
        <line
          x1="360" y1="364" x2="360" y2="164"
          stroke={`url(#${rightId})`} strokeWidth="46" strokeLinecap="round"
        />
        <line
          x1="360" y1="358" x2="360" y2="170"
          stroke="#FFFFFF" strokeOpacity="0.24" strokeWidth="6" strokeLinecap="round"
        />
        <g filter={`url(#${diagShadowId})`}>
          <line
            x1="152" y1="164" x2="360" y2="364"
            stroke={`url(#${diagId})`} strokeWidth="46" strokeLinecap="round"
          />
          <line
            x1="158" y1="170" x2="354" y2="358"
            stroke="#FFFFFF" strokeOpacity="0.26" strokeWidth="6" strokeLinecap="round"
          />
        </g>
        <g filter={`url(#${orbShadowId})`}>
          <circle cx="152" cy="364" r="35" fill={`url(#${orbBLId})`} />
          <circle cx="152" cy="364" r="34" fill="none" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2" />
          <circle cx="152" cy="364" r="14.5" fill="#FFFFFF" />
        </g>
        <g filter={`url(#${orbShadowId})`}>
          <circle cx="152" cy="164" r="35" fill={`url(#${orbTLId})`} />
          <circle cx="152" cy="164" r="34" fill="none" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2" />
          <circle cx="152" cy="164" r="14.5" fill="#FFFFFF" />
        </g>
        <g filter={`url(#${orbShadowId})`}>
          <circle cx="360" cy="364" r="35" fill={`url(#${orbBRId})`} />
          <circle cx="360" cy="364" r="34" fill="none" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2" />
          <circle cx="360" cy="364" r="14.5" fill="#FFFFFF" />
        </g>
        <g filter={`url(#${orbShadowId})`}>
          <circle cx="360" cy="164" r="37" fill={`url(#${orbTRId})`} />
          <circle cx="360" cy="164" r="36" fill="none" stroke="#FFFFFF" strokeOpacity="0.52" strokeWidth="2.2" />
          <circle cx="360" cy="164" r="15.5" fill="#FFFFFF" />
        </g>
        <path
          d="M 424 64 L 430 92 L 458 98 L 430 104 L 424 132 L 418 104 L 390 98 L 418 92 Z"
          fill={`url(#${sparkId})`}
        />
        <path
          d="M 96 106 L 99 117 L 110 120 L 99 123 L 96 134 L 93 123 L 82 120 L 93 117 Z"
          fill="#FDE68A"
          opacity="0.82"
        />
        <rect
          x="2.5"
          y="2.5"
          width="507"
          height="507"
          rx="113.5"
          ry="113.5"
          fill="none"
          stroke={`url(#${rimId})`}
          strokeWidth="4"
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
  const iconClass = size === "sm" ? "h-7 w-7 shrink-0" : "h-9 w-9 shrink-0 rounded-xl shadow-sm";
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
