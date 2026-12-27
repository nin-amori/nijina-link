import { branchBadgeClass, type BranchOrCross } from "../lib/branches";

interface BranchBadgeProps {
  branch: BranchOrCross;
  size?: "xs" | "sm" | "md";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BranchBadgeProps["size"]>, string> = {
  xs: "rounded px-1.5 py-0.5 text-[9px] font-bold",
  sm: "rounded-md px-1.5 py-0.5 text-[10px] font-bold",
  md: "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
};

/**
 * Renders a branch badge whose palette stays consistent with KnowledgeGraphCanvas.
 */
export function BranchBadge({ branch, size = "xs", className = "" }: BranchBadgeProps) {
  const label = branch === "CROSS" ? "合同" : branch;
  return (
    <span
      className={`inline-flex shrink-0 items-center ring-1 ring-inset ${SIZE_CLASSES[size]} ${branchBadgeClass(branch)} ${className}`.trim()}
    >
      {label}
    </span>
  );
}
