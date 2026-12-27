import { ArrowLeftRight, ArrowRight, ExternalLink, Sparkles } from "lucide-react";
import type { Liver, RelationQualifier } from "@nijina/schema";
import { RELATION_QUALIFIER_META, RELATION_SCALE_META } from "@nijina/graph-engine";
import { displayName, type Lang } from "../lib/api";

interface RelationQualifierBadgeProps {
  qualifier: RelationQualifier;
  lang: Lang;
  compact?: boolean;
}

export function RelationQualifierBadge({
  qualifier,
  lang,
  compact = false,
}: RelationQualifierBadgeProps) {
  const kindMeta = RELATION_QUALIFIER_META[qualifier.kind] ?? RELATION_QUALIFIER_META.other;
  const scaleMeta = RELATION_SCALE_META[qualifier.scale] ?? RELATION_SCALE_META.medium;
  const label = lang === "ja" ? qualifier.labelJa : qualifier.labelEn;

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${kindMeta.badgeClass}`}
        title={label}
      >
        <span className={`rounded px-1 text-[8px] font-extrabold ${scaleMeta.pillClass}`}>
          {scaleMeta.labelJa}
        </span>
        <span className="max-w-[120px] truncate">
          {lang === "ja" ? kindMeta.labelJa : kindMeta.labelEn}
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${kindMeta.badgeClass}`}
    >
      <span className={`rounded px-1.5 py-0 text-[9px] font-extrabold ${scaleMeta.pillClass}`}>
        {lang === "ja" ? scaleMeta.labelJa : scaleMeta.labelEn}
      </span>
      {qualifier.directed && <ArrowRight className="h-3 w-3 shrink-0 opacity-75" />}
      <span>{label}</span>
    </span>
  );
}

interface RelationQualifierCardProps {
  qualifier: RelationQualifier;
  liverMap: Map<string, Liver>;
  lang: Lang;
  onNavigate?: (path: string) => void;
}

export function RelationQualifierCard({
  qualifier,
  liverMap,
  lang,
  onNavigate,
}: RelationQualifierCardProps) {
  const kindMeta = RELATION_QUALIFIER_META[qualifier.kind] ?? RELATION_QUALIFIER_META.other;
  const scaleMeta = RELATION_SCALE_META[qualifier.scale] ?? RELATION_SCALE_META.medium;
  const fromLiver = liverMap.get(qualifier.fromLiverId);
  const toLiver = liverMap.get(qualifier.toLiverId);
  const label = lang === "ja" ? qualifier.labelJa : qualifier.labelEn;
  const detail = lang === "ja" ? qualifier.detailJa : qualifier.detailEn;

  return (
    <div className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold ${scaleMeta.pillClass}`}
          >
            {lang === "ja" ? `規模: ${scaleMeta.labelJa}` : scaleMeta.labelEn}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${kindMeta.badgeClass}`}
          >
            {lang === "ja" ? kindMeta.labelJa : kindMeta.labelEn}
          </span>
          <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
            {qualifier.autoDerived ? (
              "自動抽出"
            ) : (
              <>
                <Sparkles className="h-3 w-3 text-indigo-400" />
                {qualifier.addedVia === "community_loop_c" ? "Loop C" : "キュレーション"}
              </>
            )}
          </span>
        </div>

        <h3 className="text-sm font-extrabold text-slate-900">{label}</h3>

        {detail && (
          <p className="text-xs leading-relaxed text-slate-600">{detail}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
        <div className="flex flex-wrap items-center gap-1.5">
          {fromLiver && (
            <button
              onClick={() => onNavigate?.(`/livers/${fromLiver.slug}`)}
              className="font-bold text-slate-700 hover:text-indigo-600 hover:underline"
            >
              {displayName(fromLiver, lang)}
            </button>
          )}
          {qualifier.directed ? (
            <ArrowRight className="h-3 w-3 text-rose-500" />
          ) : (
            <ArrowLeftRight className="h-3 w-3 text-indigo-400" />
          )}
          {toLiver && (
            <button
              onClick={() => onNavigate?.(`/livers/${toLiver.slug}`)}
              className="font-bold text-slate-700 hover:text-indigo-600 hover:underline"
            >
              {displayName(toLiver, lang)}
            </button>
          )}
          {qualifier.directed && (
            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[9px] font-bold text-rose-700">
              片方向
            </span>
          )}
        </div>

        {qualifier.sourceUrl && (
          <a
            href={qualifier.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-semibold text-indigo-600 hover:underline"
          >
            出典
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  );
}
