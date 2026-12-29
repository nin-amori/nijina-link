import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem {
  label: string;
  path?: string;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  onNavigate: (path: string) => void;
}

export function Breadcrumb({ items, onNavigate }: BreadcrumbProps) {
  return (
    <nav aria-label="パンくずリスト" className="min-w-0">
      <ol className="flex min-w-0 flex-wrap items-center gap-1 text-xs font-medium text-zinc-500">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li
              key={`${item.label}-${idx}`}
              className={`flex min-w-0 items-center gap-1 ${isLast ? "max-w-full" : "shrink-0"}`}
            >
              {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-300" />}
              {!isLast && item.path ? (
                <a
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.path!);
                  }}
                  className="whitespace-nowrap transition hover:text-zinc-950 hover:underline"
                >
                  {item.label}
                </a>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className="truncate font-semibold text-zinc-900"
                  title={item.label}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
