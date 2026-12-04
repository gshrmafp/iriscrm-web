"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { Pencil, Plus, Search } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/status-badge";
import { useAuth } from "@/features/auth/AuthProvider";
import { useRegions } from "@/features/identity/hooks";
import { useHrDepartments, useSaveDepartment } from "@/features/hrms/organization/hooks";
import type { HrDepartment } from "@/features/hrms/organization/api";
import { NativeSelect } from "@/features/hrms/employees/components/profile-fields";
import { getApiErrorMessage } from "@/lib/api-client";

function DepartmentDialog({ department, open, onOpenChange }: { department?: HrDepartment; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const { data: regions = [] } = useRegions();
  const save = useSaveDepartment();
  const [code, setCode] = useState(department?.code ?? "");
  const [name, setName] = useState(department?.name ?? "");
  const [regionId, setRegionId] = useState(department?.regionId ?? "");
  const [active, setActive] = useState(department?.active ?? true);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    try {
      await save.mutateAsync({
        id: department?.id,
        payload: { code: code.trim().toUpperCase(), name: name.trim(), regionId: regionId || undefined, active },
      });
      toast.success(department ? "Department updated" : "Department created");
      onOpenChange(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{department ? "Edit department" : "New department"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="deptCode">Code</Label>
              <Input id="deptCode" value={code} onChange={(e) => setCode(e.target.value)} disabled={!!department} placeholder="OPS" maxLength={20} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="deptName">Name</Label>
              <Input id="deptName" value={name} onChange={(e) => setName(e.target.value)} placeholder="Operations" />
            </div>
          </div>
          {!department ? (
            <div className="space-y-2">
              <Label htmlFor="deptRegion">Branch</Label>
              {isSuperAdmin ? (
                <NativeSelect
                  id="deptRegion"
                  value={regionId}
                  onChange={setRegionId}
                  placeholder="Shared across all branches"
                  options={regions.filter((r) => r.active).map((r) => ({ value: r.id, label: r.name }))}
                />
              ) : (
                <p className="text-sm text-muted-foreground">Created in your branch.</p>
              )}
            </div>
          ) : (
            <label className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <span>
                <span className="block text-sm font-medium">Active</span>
                <span className="block text-xs text-muted-foreground">Inactive departments can&apos;t be picked for new assignments.</span>
              </span>
              <Switch checked={active} onCheckedChange={setActive} />
            </label>
          )}
          <DialogFooter>
            <Button type="submit" disabled={!code.trim() || !name.trim() || save.isPending}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DepartmentsTab() {
  const { data: departments = [], isLoading } = useHrDepartments(true);
  const [editing, setEditing] = useState<HrDepartment | undefined>();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const openDialog = (department?: HrDepartment) => {
    setEditing(department);
    setOpen(true);
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return departments;
    return departments.filter((d) =>
      [d.code, d.name, d.region?.name ?? "shared"].some((v) => v.toLowerCase().includes(q)),
    );
  }, [departments, query]);

  const columns: ColumnDef<HrDepartment>[] = [
    {
      accessorKey: "code",
      header: "Code",
      cell: ({ row }) => (
        <span className="inline-flex max-w-[11rem] truncate rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground" title={row.original.code}>
          {row.original.code}
        </span>
      ),
    },
    {
      accessorKey: "name",
      header: "Department",
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      id: "branch",
      header: "Branch",
      cell: ({ row }) =>
        row.original.region ? (
          <span className="text-sm">{row.original.region.name}</span>
        ) : (
          <StatusBadge label="Shared" tone="info" />
        ),
    },
    {
      accessorKey: "headcount",
      header: () => <span className="block text-right">Headcount</span>,
      cell: ({ row }) => <span className="block text-right tabular-nums">{row.original.headcount}</span>,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) =>
        row.original.active ? <StatusBadge label="Active" tone="success" /> : <StatusBadge label="Inactive" tone="neutral" />,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Edit ${row.original.name}`}
            onClick={(event) => {
              event.stopPropagation();
              openDialog(row.original);
            }}
          >
            <Pencil className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">{departments.length} departments</p>
            <p className="text-xs text-muted-foreground">Your branch plus shared ones. Headcount excludes exited employees.</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative w-56">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search departments…" className="pl-8" aria-label="Search departments" />
            </div>
            <Button size="sm" onClick={() => openDialog()}>
              <Plus className="size-3.5" /> New department
            </Button>
          </div>
        </div>
        <DataTable
          columns={columns}
          data={rows}
          isLoading={isLoading}
          emptyMessage={query ? "No departments match your search." : "No departments yet."}
          onRowClick={(d) => openDialog(d)}
        />
        {open ? <DepartmentDialog key={editing?.id ?? "new"} department={editing} open={open} onOpenChange={setOpen} /> : null}
      </CardContent>
    </Card>
  );
}
