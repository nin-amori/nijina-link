import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import type { Liver } from "@nijina/schema";
import { BranchBadge } from "./BranchBadge";
import { LiverAvatar } from "./LiverAvatar";

interface LiverComboboxProps {
  livers: Liver[];
  value: string;
  onChange: (liverId: string) => void;
  placeholder?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
  ariaLabel?: string;
  className?: string;
}

const MAX_RESULTS = 40;

export function LiverCombobox({
  livers,
  value,
  onChange,
  placeholder = "ライバー名・別名で検索...",
  allowEmpty = false,
  emptyLabel = "指定なし（全体）",
  ariaLabel = "ライバーを選択",
  className = "",
}: LiverComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedLiver = useMemo(
    () => (value ? livers.find((l) => l.id === value) ?? null : null),
    [livers, value]
  );

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = !q
      ? livers
      : livers.filter((l) => {
          if (l.nameJa.toLowerCase().includes(q)) return true;
          if (l.nameEn.toLowerCase().includes(q)) return true;
          if (l.slug.toLowerCase().includes(q)) return true;
          return l.aliases.some((a) => a.toLowerCase().includes(q));
        });
    return list.slice(0, MAX_RESULTS);
  }, [livers, query]);

  const optionCount = matches.length + (allowEmpty && !query.trim() ? 1 : 0);
  const hasEmptyOption = allowEmpty && !query.trim();

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const commitSelection = (id: string) => {
    onChange(id);
    setOpen(false);
    setQuery("");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      if (optionCount === 0) return;
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % optionCount);
    } else if (e.key === "ArrowUp") {
      if (optionCount === 0) return;
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + optionCount) % optionCount);
    } else if (e.key === "Enter") {
      if (optionCount === 0) return;
      e.preventDefault();
      if (hasEmptyOption && activeIndex === 0) {
        commitSelection("");
        return;
      }
      const liverIdx = hasEmptyOption ? activeIndex - 1 : activeIndex;
      const target = matches[liverIdx];
      if (target) commitSelection(target.id);
    }
  };

  return (
    <div ref={rootRef} className={`relative w-full min-w-0 max-w-full ${className}`.trim()}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex w-full min-w-0 items-center justify-between gap-2 rounded-full border border-zinc-900/10 bg-white px-3.5 py-2 text-left text-xs font-semibold text-zinc-900 shadow-[0_1px_2px_rgba(24,24,27,0.03)] transition hover:border-zinc-900/25 focus:border-zinc-900/40 focus:outline-none focus:ring-2 focus:ring-zinc-900/5"
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {selectedLiver ? (
            <>
              <LiverAvatar
                name={selectedLiver.nameJa}
                avatarUrl={selectedLiver.avatarUrl}
                colorHex={selectedLiver.colorHex}
                oshiMark={selectedLiver.oshiMark}
                size="xs"
                graduated={selectedLiver.status === "graduated"}
              />
              <span className="min-w-0 truncate">{selectedLiver.nameJa}</span>
              <BranchBadge branch={selectedLiver.branch} size="xs" />
            </>
          ) : (
            <span className="min-w-0 truncate font-semibold text-slate-500">{emptyLabel}</span>
          )}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 min-w-[220px] max-w-full overflow-hidden rounded-2xl border border-zinc-900/10 bg-white shadow-[0_16px_40px_-16px_rgba(24,24,27,0.22)]">
          <div className="border-b border-zinc-100 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                aria-label={`${ariaLabel}の検索`}
                className="w-full min-w-0 rounded-full border border-zinc-900/10 bg-zinc-50 py-1.5 pl-8 pr-7 text-xs font-medium text-zinc-900 outline-none transition focus:border-zinc-900/30 focus:bg-white"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="検索をクリア"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          <ul role="listbox" className="max-h-60 overflow-y-auto py-1">
            {hasEmptyOption && (
              <li role="option" aria-selected={value === ""}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(0)}
                  onClick={() => commitSelection("")}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-semibold transition ${
                    activeIndex === 0 ? "bg-zinc-100 text-zinc-950" : "text-zinc-600 hover:bg-zinc-50"
                  }`}
                >
                  <span className="truncate">{emptyLabel}</span>
                  {value === "" && (
                    <span className="shrink-0 rounded-full bg-zinc-900 px-2 py-0.5 text-[9px] font-bold text-white">
                      選択中
                    </span>
                  )}
                </button>
              </li>
            )}

            {matches.map((liver, idx) => {
              const optionIdx = hasEmptyOption ? idx + 1 : idx;
              const isHighlighted = activeIndex === optionIdx;
              const isSelected = value === liver.id;
              return (
                <li key={liver.id} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(optionIdx)}
                    onClick={() => commitSelection(liver.id)}
                    className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition ${
                      isHighlighted
                        ? "bg-zinc-100 text-zinc-950"
                        : isSelected
                          ? "bg-zinc-50 text-zinc-900"
                          : "text-zinc-800 hover:bg-zinc-50"
                    }`}
                  >
                    <LiverAvatar
                      name={liver.nameJa}
                      avatarUrl={liver.avatarUrl}
                      colorHex={liver.colorHex}
                      oshiMark={liver.oshiMark}
                      size="sm"
                      graduated={liver.status === "graduated"}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{liver.nameJa}</span>
                      <span className="block truncate text-[10px] font-medium text-slate-400">
                        {liver.nameEn}
                      </span>
                    </span>
                    {liver.status === "graduated" ? (
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                        卒業
                      </span>
                    ) : (
                      <BranchBadge branch={liver.branch} size="xs" />
                    )}
                  </button>
                </li>
              );
            })}

            {matches.length === 0 && (
              <li className="px-3 py-4 text-center text-xs text-slate-500">
                該当するライバーが見つかりません
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
