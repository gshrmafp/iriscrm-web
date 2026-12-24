import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * Label + control + one line of help. When `error` is set the message replaces
 * the hint and the control is marked `aria-invalid` (inputs, textareas and
 * selects already draw a red border for that).
 */
export function FormField({
  label,
  htmlFor,
  hint,
  error,
  optional,
  required,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const errorId = htmlFor && error ? `${htmlFor}-error` : undefined;
  let control = children;
  if (error && isValidElement(children)) {
    const el = children as ReactElement<Record<string, unknown>>;
    control = cloneElement(el, {
      "aria-invalid": el.props["aria-invalid"] ?? true,
      "aria-describedby": el.props["aria-describedby"] ?? errorId,
    });
  }
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-[13px] font-medium">
        {label}
        {required ? <span className="text-danger">*</span> : null}
        {optional ? <span className="font-normal text-muted-foreground">(optional)</span> : null}
      </Label>
      {control}
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/** Small "12/500" counter for text areas. */
export function CharCount({ value, max }: { value: string | undefined; max: number }) {
  const n = value?.length ?? 0;
  return (
    <span className={cn("tabular-nums", n > max ? "text-danger" : "text-muted-foreground")}>
      {n}/{max}
    </span>
  );
}
