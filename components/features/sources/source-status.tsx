import type { SourceStatus as Status } from "@/lib/api/types";
const labels = {
  PENDING: "Pending",
  PROCESSING: "Processing",
  READY: "Ready",
  FAILED: "Failed",
};
export function SourceStatus({ status }: { status: Status }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs ${status === "FAILED" ? "text-destructive" : "text-muted-foreground"}`}
    >
      <span
        aria-hidden
        className={`size-1.5 rounded-full ${status === "READY" ? "bg-primary" : status === "FAILED" ? "bg-destructive" : "bg-current"}`}
      />
      {labels[status]}
    </span>
  );
}
