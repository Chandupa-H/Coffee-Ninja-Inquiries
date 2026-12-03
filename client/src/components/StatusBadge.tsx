import { STATUS_LABELS, type InquiryStatus } from "@/lib/types";

const STATUS_STYLES: Record<InquiryStatus, { pill: string; dot: string }> = {
  NEW: {
    pill: "bg-sky-50 text-sky-900 ring-sky-600/20",
    dot: "bg-sky-500",
  },
  IN_PROGRESS: {
    pill: "bg-amber-50 text-amber-900 ring-amber-600/25",
    dot: "bg-amber-500",
  },
  RESOLVED: {
    pill: "bg-emerald-50 text-emerald-900 ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
};

export function StatusBadge({ status }: { status: InquiryStatus }) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}
