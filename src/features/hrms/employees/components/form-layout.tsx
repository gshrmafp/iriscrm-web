import { createContext, useContext, type ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

// Shared layout for long edit forms.
//  - "page":  settings style — section title + description on the left,
//             fields on the right (stacks below md).
//  - "sheet": stacked sections for side drawers.
type Layout = "page" | "sheet";
const LayoutContext = createContext<Layout>("sheet");

export function FormLayout({ layout, children, className }: { layout: Layout; children: ReactNode; className?: string }) {
  return (
    <LayoutContext.Provider value={layout}>
      <div className={cn(layout === "page" ? "divide-y divide-border/70" : "space-y-7", className)}>{children}</div>
    </LayoutContext.Provider>
  );
}

export function FormSection({
  title,
  description,
  children,
  columns = 2,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  columns?: 1 | 2 | 3;
}) {
  const layout = useContext(LayoutContext);
  const grid = cn("grid gap-x-4 gap-y-4", columns === 2 && "sm:grid-cols-2", columns === 3 && "sm:grid-cols-3");
  if (layout === "page") {
    return (
      <section className="grid gap-x-10 gap-y-4 py-6 first:pt-0 last:pb-0 md:grid-cols-[14rem_minmax(0,1fr)]">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {description ? <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p> : null}
        </div>
        <div className={grid}>{children}</div>
      </section>
    );
  }
  return (
    <section>
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
      </div>
      <div className={grid}>{children}</div>
    </section>
  );
}

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  optional,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-[13px] font-medium">
        {label}
        {optional ? <span className="font-normal text-muted-foreground">(optional)</span> : null}
      </Label>
      {children}
      {error ? (
        <p className="text-xs text-danger">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

// Footer for forms: right-aligned Cancel + Save. In sheets it sticks to the
// bottom of the drawer so Save is always reachable on long forms.
export function FormActions({
  sticky,
  dirty,
  children,
}: {
  sticky?: boolean;
  dirty?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-end gap-2",
        sticky ? "sticky bottom-0 -mx-5 mt-2 border-t bg-popover px-5 py-3" : "pt-6",
      )}
    >
      {dirty !== undefined ? (
        <span className="mr-auto text-xs text-muted-foreground">{dirty ? "Unsaved changes" : "No changes"}</span>
      ) : null}
      {children}
    </div>
  );
}
