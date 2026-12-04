"use client";

import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { Pencil, Plus } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/status-badge";
import { useDesignations } from "@/features/hrms/employees/hooks";
import { useSaveDesignation } from "@/features/hrms/organization/hooks";
import { getApiErrorMessage } from "@/lib/api-client";
import type { Designation } from "@/types/entities";

function DesignationDialog({ designation, open, onOpenChange }: { designation?: Designation; open: boolean; onOpenChange: (open: boolean) => void }) {
  const save = useSaveDesignation();
  const [code, setCode] = useState(designation?.code ?? "");
  const [name, setName] = useState(designation?.name ?? "");
  const [level, setLevel] = useState(designation?.level != null ? String(designation.level) : "");
  const [active, setActive] = useState(designation?.active ?? true);
  const levelValid = level === "" || (/^\d{1,2}$/.test(level) && Number(level) >= 1 && Number(level) <= 20);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    try {
      await save.mutateAsync({
        id: designation?.id,
        payload: { code: code.trim(), name: name.trim(), level: level ? Number(level) : null, active },
      });
      toast.success(designation ? "Designation updated" : "Designation created");
      onOpenChange(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{designation ? "Edit designation" : "New designation"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="desCode">Code</Label>
              <Input id="desCode" value={code} onChange={(e) => setCode(e.target.value)} disabled={!!designation} placeholder="SE" maxLength={20} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="desName">Name</Label>
              <Input id="desName" value={name} onChange={(e) => setName(e.target.value)} placeholder="Sales Executive" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="desLevel">Level</Label>
              <Input id="desLevel" inputMode="numeric" value={level} onChange={(e) => setLevel(e.target.value)} placeholder="1–20" aria-invalid={!levelValid} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Level orders designations by seniority (1 = most senior).</p>
          {designation ? (
            <label className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <span>
                <span className="block text-sm font-medium">Active</span>
                <span className="block text-xs text-muted-foreground">Inactive designations stay on existing employees but can&apos;t be newly assigned.</span>
              </span>
              <Switch checked={active} onCheckedChange={setActive} />
            </label>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={!code.trim() || !name.trim() || !levelValid || save.isPending}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DesignationsTab() {
  const { data: designations = [], isLoading } = useDesignations();
  const [editing, setEditing] = useState<Designation | undefined>();
  const [open, setOpen] = useState(false);
  const openDialog = (designation?: Designation) => {
    setEditing(designation);
    setOpen(true);
  };

  const columns: ColumnDef<Designation>[] = [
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
      header: "Designation",
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      accessorKey: "level",
      header: "Level",
      cell: ({ row }) =>
        row.original.level != null ? (
          <span className="tabular-nums">Level {row.original.level}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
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
            <p className="text-sm font-medium">{designations.length} designations</p>
            <p className="text-xs text-muted-foreground">Job titles used across every branch, ordered by level (1 = most senior).</p>
          </div>
          <Button size="sm" onClick={() => openDialog()}>
            <Plus className="size-3.5" /> New designation
          </Button>
        </div>
        <DataTable columns={columns} data={designations} isLoading={isLoading} emptyMessage="No designations yet." onRowClick={(d) => openDialog(d)} />
        {open ? <DesignationDialog key={editing?.id ?? "new"} designation={editing} open={open} onOpenChange={setOpen} /> : null}
      </CardContent>
    </Card>
  );
}
