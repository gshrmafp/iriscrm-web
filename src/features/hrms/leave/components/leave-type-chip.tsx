import { cn } from "@/lib/utils";

// Small coloured tag for a leave type (dot + code or name).
export function LeaveTypeChip({ type, full = false, className }: { type: { code: string; name: string; color: string }; full?: boolean; className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-xs font-medium", className)}
      style={{ borderColor: `${type.color}55`, backgroundColor: `${type.color}14`, color: type.color }}
      title={type.name}
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: type.color }} />
      {full ? type.name : type.code}
    </span>
  );
}
