import type { Branch } from "@nijina/schema";

export type NonJpBranch = Exclude<Branch, "JP">;
export type BranchOrCross = Branch | "CROSS";

export const NON_JP_BRANCH_ORDER: readonly NonJpBranch[] = ["EN", "ex-ID", "ex-KR"];

/**
 * Canvas dot and legend colors for non-JP branches.
 * Kept aligned with the Tailwind badge classes in BRANCH_BADGE_CLASSES.
 */
export const BRANCH_BADGE_COLORS: Record<NonJpBranch, string> = {
  EN: "#f59e0b",
  "ex-ID": "#fb7185",
  "ex-KR": "#10b981",
};

const BRANCH_BADGE_CLASSES: Record<BranchOrCross, string> = {
  JP: "bg-sky-50 text-sky-700 ring-sky-200",
  EN: "bg-amber-50 text-amber-800 ring-amber-200",
  "ex-ID": "bg-rose-50 text-rose-700 ring-rose-200",
  "ex-KR": "bg-emerald-50 text-emerald-700 ring-emerald-200",
  CROSS: "bg-indigo-50 text-indigo-700 ring-indigo-200",
};

/**
 * Return Tailwind badge color classes matching the graph canvas branch palette.
 */
export function branchBadgeClass(branch: BranchOrCross): string {
  return BRANCH_BADGE_CLASSES[branch];
}
