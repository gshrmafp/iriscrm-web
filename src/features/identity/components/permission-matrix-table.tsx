"use client";

import { useMemo, useState } from "react";
import { Check, Minus, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/status-badge";
import { usePermissionMatrix } from "@/features/identity/hooks";
import { menusForKey } from "@/components/layout/nav-config";
import { PERMISSION_CATALOG, catalogItem } from "@/lib/permission-catalog";
import type { Role } from "@/types/entities";

// Short column headings so six role columns fit beside the descriptions.
const ROLE_SHORT: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  REGIONAL_ADMIN: "Regional Admin",
  SALES_MANAGER: "Sales Manager",
  SALES_EXECUTIVE: "Sales Exec",
  AUDITOR: "Auditor",
  HR_ADMIN: "HR Admin",
};

const ALL_GROUPS = "ALL";
const UNDESCRIBED = "Not described yet";

interface MatrixRow {
  key: string;
  label: string;
  description: string;
  group: string;
  described: boolean;
  menus: string[];
  roles: Set<Role>;
}

/**
 * Read-only reference of every permission key: what it does, which sidebar
 * menu it controls and which roles hold it by default. Super Admin only — the
 * API refuses everyone else.
 */
export function PermissionMatrixTable() {
  const { data, isLoading, isError } = usePermissionMatrix();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState<string>(ALL_GROUPS);

  const rows = useMemo<MatrixRow[]>(() => {
    if (!data) return [];
    return data.keys.map(({ key, roles }) => {
      const item = catalogItem(key);
      return {
        key,
        label: item?.label ?? key,
        description: item?.description ?? "",
        group: item?.group ?? UNDESCRIBED,
        described: !!item,
        menus: menusForKey(key),
        roles: new Set(roles),
      };
    });
  }, [data]);

  // Catalog order first, then anything the backend has that the catalog lacks.
  const groupOrder = useMemo(() => {
    const order = PERMISSION_CATALOG.map((g) => g.group);
    if (rows.some((r) => !r.described)) order.push(UNDESCRIBED);
    return order;
  }, [rows]);

  const groupItems = useMemo<Record<string, string>>(
    () => ({ [ALL_GROUPS]: "All groups", ...Object.fromEntries(groupOrder.map((g) => [g, g])) }),
    [groupOrder],
  );

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const visible = rows.filter(
      (r) =>
        (group === ALL_GROUPS || r.group === group) &&
        (!q ||
          r.key.toLowerCase().includes(q) ||
          r.label.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.menus.some((m) => m.toLowerCase().includes(q))),
    );
    return groupOrder
      .map((g) => ({ group: g, rows: visible.filter((r) => r.group === g) }))
      .filter((g) => g.rows.length > 0);
  }, [rows, search, group, groupOrder]);

  const roles = data?.roles ?? [];
  const shown = grouped.reduce((n, g) => n + g.rows.length, 0);

  return (
    <Card>
      <CardContent className="space-y-4 pt-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search key, name, description or menu…"
              className="pl-8"
              aria-label="Search permissions"
            />
          </div>
          <Select items={groupItems} value={group} onValueChange={(v) => setGroup(v ?? ALL_GROUPS)}>
            <SelectTrigger className="w-52" aria-label="Filter by group">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(groupItems).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-xs text-muted-foreground tabular-nums">
            {shown} of {rows.length} keys
          </span>
        </div>

        {isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading permission keys…</p>
        ) : isError ? (
          <p className="py-6 text-sm text-danger">Couldn’t load the permission matrix.</p>
        ) : shown === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">No permission keys match.</p>
        ) : (
          <div className="max-h-[70vh] overflow-auto rounded-lg bg-muted/30">
            <table className="w-full min-w-[960px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="text-left text-xs font-medium text-muted-foreground">
                  <th className="sticky top-0 z-10 bg-muted px-3 py-2.5 font-medium">Permission</th>
                  <th className="sticky top-0 z-10 bg-muted px-3 py-2.5 font-medium">What it does</th>
                  <th className="sticky top-0 z-10 bg-muted px-3 py-2.5 font-medium">Sidebar menu</th>
                  {roles.map((role) => (
                    <th
                      key={role}
                      className="sticky top-0 z-10 w-20 bg-muted px-2 py-2.5 text-center font-medium"
                    >
                      {ROLE_SHORT[role] ?? role}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grouped.map((g) => (
                  <GroupRows key={g.group} group={g.group} rows={g.rows} roles={roles} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function GroupRows({ group, rows, roles }: { group: string; rows: MatrixRow[]; roles: Role[] }) {
  return (
    <>
      <tr>
        <td
          colSpan={3 + roles.length}
          className="bg-background/60 px-3 pt-4 pb-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
        >
          {group}
        </td>
      </tr>
      {rows.map((r) => (
        <tr key={r.key} className="align-top transition-colors hover:bg-muted/60">
          <td className="border-t border-border/50 px-3 py-2.5">
            <div className="font-medium">{r.label}</div>
            <code className="font-mono text-[11px] text-muted-foreground">{r.key}</code>
          </td>
          <td className="border-t border-border/50 px-3 py-2.5 text-muted-foreground">
            {r.described ? r.description : <StatusBadge label={UNDESCRIBED} tone="warning" />}
          </td>
          <td className="border-t border-border/50 px-3 py-2.5 text-muted-foreground">
            {r.menus.length ? r.menus.join(", ") : <span className="text-muted-foreground/60">—</span>}
          </td>
          {roles.map((role) => (
            <td key={role} className="border-t border-border/50 px-2 py-2.5 text-center">
              {r.roles.has(role) ? (
                <Check className="mx-auto size-4 text-success" aria-label="Granted by default" />
              ) : (
                <Minus className="mx-auto size-4 text-muted-foreground/40" aria-label="Not granted" />
              )}
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
