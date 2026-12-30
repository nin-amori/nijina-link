import { useRef, type ComponentType } from "react";
import { useSlidingIndicator } from "./Reveal";

export interface SectionSubNavItem {
  label: string;
  path: string;
  icon?: ComponentType<{ className?: string }>;
  count?: number;
}

interface SectionSubNavProps {
  items: SectionSubNavItem[];
  currentPath: string;
  onNavigate: (path: string) => void;
  ariaLabel?: string;
}

export function SectionSubNav({
  items,
  currentPath,
  onNavigate,
  ariaLabel = "セクション切替",
}: SectionSubNavProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const activeItem = items.find((item) =>
    item.path === "/"
      ? currentPath === "/"
      : currentPath === item.path || currentPath.startsWith(`${item.path}/`)
  );
  const activeKey = activeItem?.path ?? "";
  const indicator = useSlidingIndicator(activeKey, listRef);

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      className="relative inline-flex max-w-full flex-wrap items-center gap-1 rounded-full border border-zinc-900/[0.06] bg-zinc-900/[0.05] p-1"
    >
      {indicator.ready && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-1 left-0 rounded-full bg-zinc-950 shadow-sm"
          style={{
            width: indicator.width,
            transform: `translate3d(${indicator.left}px, 0, 0)`,
            transition:
              "transform 280ms var(--ease-out-expo), width 280ms var(--ease-out-expo)",
          }}
        />
      )}
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.path === activeKey;
        return (
          <a
            key={item.path}
            href={item.path}
            data-tab-key={item.path}
            role="tab"
            aria-selected={active}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(item.path);
            }}
            className={`pressable relative z-10 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              active
                ? indicator.ready
                  ? "text-white"
                  : "bg-zinc-950 text-white shadow-sm"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            {Icon && (
              <Icon
                className={`h-3.5 w-3.5 shrink-0 transition-colors duration-200 ${
                  active ? "text-white" : "text-zinc-400"
                }`}
              />
            )}
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none transition-colors duration-200 ${
                  active ? "bg-white/20 text-white" : "bg-zinc-900/[0.07] text-zinc-600"
                }`}
              >
                {item.count}
              </span>
            )}
          </a>
        );
      })}
    </div>
  );
}
