"use client";

import { useMemo } from "react";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { useRegions } from "@/features/identity/hooks";
import { useHrDepartments } from "@/features/hrms/organization/hooks";
import { cn } from "@/lib/utils";

// Searchable department filter for HR pages. Empty value = all departments.
// Shows each department's code and branch, so look-alike names are easy to tell apart.
export function DepartmentFilter({ value, onChange, className }: { value: string; onChange: (departmentId: string) => void; className?: string }) {
  const { data: departments = [] } = useHrDepartments();
  const { data: regions = [] } = useRegions();
  const items = useMemo<ComboboxOption[]>(
    () =>
      [...departments]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((d) => ({
          value: d.id,
          label: d.name,
          description: [d.code, d.regionId ? regions.find((r) => r.id === d.regionId)?.name : "All branches"].filter(Boolean).join(" · "),
        })),
    [departments, regions],
  );
  return (
    <div className={cn("w-56", className)}>
      <Combobox
        items={items}
        value={value || null}
        onValueChange={(next) => onChange(next ?? "")}
        placeholder="All departments"
        emptyMessage="No department matches."
        className="h-8"
      />
    </div>
  );
}
