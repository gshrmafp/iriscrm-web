"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, GitFork, List, LocateFixed, Search, ZoomIn, ZoomOut } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, employeeStatusTone } from "@/components/status-badge";
import { useOrgChart } from "@/features/hrms/organization/hooks";
import { EmployeeAvatar } from "@/features/hrms/employees/components/employee-avatar";
import { LIFECYCLE_LABELS } from "@/features/hrms/constants";
import { cn } from "@/lib/utils";
import { ROLES } from "@/lib/permissions";
import { OrgTree, type TreeNode } from "@/features/hrms/organization/components/org-tree";
import { DepartmentFilter } from "@/features/hrms/organization/components/department-filter";
import type { OrgChartNode } from "@/types/entities";

type View = "tree" | "list";
const ZOOM_STEPS = [0.5, 0.65, 0.8, 1, 1.15];

// The API returns a flat, scoped list. Anyone whose manager isn't in the list
// (no manager, or a manager outside your view) becomes a root.
function buildTree(nodes: OrgChartNode[]): TreeNode[] {
  const byId = new Map<string, TreeNode>(nodes.map((n) => [n.userId, { ...n, children: [], teamSize: 0 }]));
  const roots: TreeNode[] = [];
  for (const node of byId.values()) {
    const parent = node.reportingToId ? byId.get(node.reportingToId) : undefined;
    if (parent && parent !== node) parent.children.push(node);
    else roots.push(node);
  }
  const size = (n: TreeNode, seen: Set<string>): number => {
    if (seen.has(n.userId)) return 0; // guards against bad data loops
    seen.add(n.userId);
    n.teamSize = n.children.reduce((sum, c) => sum + 1 + size(c, seen), 0);
    return n.teamSize;
  };
  const seen = new Set<string>();
  roots.forEach((r) => size(r, seen));
  // Big teams first, then alphabetical.
  const sort = (list: TreeNode[]) => {
    list.sort((a, b) => b.teamSize - a.teamSize || a.name.localeCompare(b.name));
    list.forEach((n) => sort(n.children));
  };
  sort(roots);
  return roots;
}

function matches(node: OrgChartNode, query: string) {
  const q = query.toLowerCase();
  return (
    node.name.toLowerCase().includes(q) ||
    node.userId.toLowerCase().includes(q) ||
    (node.designation?.name.toLowerCase().includes(q) ?? false)
  );
}

// Ids of every ancestor of a matching node, so search results are visible.
function ancestorsOfMatches(roots: TreeNode[], query: string): Set<string> {
  const open = new Set<string>();
  const walk = (node: TreeNode, path: string[]): boolean => {
    let hit = matches(node, query);
    for (const child of node.children) if (walk(child, [...path, node.userId])) hit = true;
    if (hit) path.forEach((id) => open.add(id));
    return hit || matches(node, query);
  };
  roots.forEach((r) => walk(r, []));
  return open;
}

// Your managers, nearest first, so the default view opens the path down to you.
function selfPath(nodes: OrgChartNode[]): string[] {
  const byId = new Map(nodes.map((n) => [n.userId, n]));
  const self = nodes.find((n) => n.isSelf);
  const path: string[] = [];
  let current = self?.reportingToId ? byId.get(self.reportingToId) : undefined;
  while (current && !path.includes(current.userId)) {
    path.push(current.userId);
    current = current.reportingToId ? byId.get(current.reportingToId) : undefined;
  }
  return path;
}

function NodeRow({
  node,
  depth,
  expanded,
  toggle,
  query,
}: {
  node: TreeNode;
  depth: number;
  expanded: Set<string>;
  toggle: (id: string) => void;
  query: string;
}) {
  const isOpen = expanded.has(node.userId);
  const highlighted = query.length > 1 && matches(node, query);
  return (
    <li>
      <div
        className={cn(
        "flex items-center gap-2 rounded-lg py-1.5 pr-2 transition-colors hover:bg-muted/60",
        node.isSelf && "bg-primary/[0.06]",
        highlighted && "bg-primary/10",
      )}
        style={{ paddingLeft: `${depth * 22 + 4}px` }}
      >
        {node.children.length > 0 ? (
          <button
            type="button"
            onClick={() => toggle(node.userId)}
            className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted"
            aria-label={isOpen ? `Collapse ${node.name}'s team` : `Expand ${node.name}'s team`}
            aria-expanded={isOpen}
          >
            {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
          </button>
        ) : (
          <span className="size-6 shrink-0" />
        )}
        <EmployeeAvatar name={node.name} size="sm" />
        {node.context ? (
          <div className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{node.name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {[node.designation?.name ?? ROLES[node.role]?.label, node.department?.name, node.region?.name].filter(Boolean).join(" · ") || "Manager"}
            </span>
          </div>
        ) : (
          <Link href={`/hr/employees/${node.userId}`} className="min-w-0 flex-1 hover:underline">
            <span className="block truncate text-sm font-medium">{node.name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {[node.designation?.name ?? ROLES[node.role]?.label, node.department?.name, node.region?.name].filter(Boolean).join(" · ") || node.userId}
            </span>
          </Link>
        )}
        {node.isSelf ? (
          <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">You</span>
        ) : null}
        {node.lifecycleStatus !== "CONFIRMED" ? (
          <span className="hidden sm:inline">
            <StatusBadge label={LIFECYCLE_LABELS[node.lifecycleStatus]} tone={employeeStatusTone(node.lifecycleStatus)} />
          </span>
        ) : null}
        {node.teamSize > 0 && !node.context ? (
          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground" title="Everyone in their reporting line">
            {node.teamSize}
          </span>
        ) : null}
      </div>
      {isOpen && node.children.length > 0 ? (
        <ul>
          {node.children.map((child) => (
            <NodeRow key={child.userId} node={child} depth={depth + 1} expanded={expanded} toggle={toggle} query={query} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export default function OrgChartPage() {
  const [departmentId, setDepartmentId] = useState("");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("tree");
  const [zoomIndex, setZoomIndex] = useState(3);
  const { data: nodes = [], isLoading } = useOrgChart(departmentId ? { departmentId } : {});
  const roots = useMemo(() => buildTree(nodes), [nodes]);
  const managersAbove = useMemo(() => selfPath(nodes), [nodes]);
  const hasContext = nodes.some((n) => n.context);
  const hasSelf = nodes.some((n) => n.isSelf);
  // Scroll to your card once the chart loads, and again on "My position".
  const [focusClicks, setFocusClicks] = useState(0);
  const focusSignal = (hasSelf ? 1 : 0) + focusClicks;

  // null = default view (roots open); otherwise the user's explicit choice.
  const [manual, setManual] = useState<Set<string> | null>(null);
  // Default view: List opens the top level; Tree opens one level when there's a
  // single head, otherwise shows the top-level row collapsed so it stays readable.
  // Your managers are always open so you can see your place in the chart.
  const defaultOpen = useMemo(() => {
    const open = view === "tree" && roots.length > 1 ? new Set<string>() : new Set(roots.map((r) => r.userId));
    managersAbove.forEach((id) => open.add(id));
    return open;
  }, [roots, view, managersAbove]);
  const searchOpen = useMemo(() => (query.length > 1 ? ancestorsOfMatches(roots, query) : null), [roots, query]);
  const expanded = searchOpen ? new Set([...(manual ?? defaultOpen), ...searchOpen]) : (manual ?? defaultOpen);

  const toggle = (id: string) => {
    const next = new Set(expanded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setManual(next);
  };
  const expandAll = () => setManual(new Set(nodes.map((n) => n.userId)));
  const isHighlighted = (node: OrgChartNode) => query.length > 1 && matches(node, query);
  const collapseAll = () => setManual(new Set());
  const showMe = () => {
    setQuery("");
    setManual(null);
    setFocusClicks((n) => n + 1);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Org chart"
        description={
          hasContext
            ? "Your reporting line up to the top, plus the people you can see. Numbers show everyone in a person's reporting line."
            : "Reporting lines across the people you can see. Numbers show everyone in a person's reporting line."
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a person or designation…" className="pl-8" />
        </div>
        <DepartmentFilter value={departmentId} onChange={setDepartmentId} />
        <div className="flex rounded-lg border p-0.5" role="tablist" aria-label="Chart view">
          {([
            { id: "tree", label: "Tree", icon: GitFork },
            { id: "list", label: "List", icon: List },
          ] as const).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              onClick={() => setView(id)}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                view === id ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className={cn("size-3.5", id === "tree" && "rotate-180")} /> {label}
            </button>
          ))}
        </div>
        {view === "tree" ? (
          <div className="flex items-center rounded-lg border p-0.5">
            <Button variant="ghost" size="icon-sm" aria-label="Zoom out" disabled={zoomIndex === 0} onClick={() => setZoomIndex((i) => i - 1)}>
              <ZoomOut className="size-4" />
            </Button>
            <span className="w-10 text-center text-xs tabular-nums text-muted-foreground">{Math.round(ZOOM_STEPS[zoomIndex] * 100)}%</span>
            <Button variant="ghost" size="icon-sm" aria-label="Zoom in" disabled={zoomIndex === ZOOM_STEPS.length - 1} onClick={() => setZoomIndex((i) => i + 1)}>
              <ZoomIn className="size-4" />
            </Button>
          </div>
        ) : null}
        {hasSelf ? (
          <Button variant="outline" size="sm" onClick={showMe}>
            <LocateFixed className="size-3.5" /> My position
          </Button>
        ) : null}
        <Button variant="outline" size="sm" onClick={expandAll}>
          <ChevronsUpDown className="size-3.5" /> Expand all
        </Button>
        <Button variant="outline" size="sm" onClick={collapseAll}>
          <ChevronsDownUp className="size-3.5" /> Collapse
        </Button>
      </div>
      <Card>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : roots.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No one to show for these filters.</p>
          ) : view === "tree" ? (
            <div className="space-y-3">
              {hasSelf ? (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-3 rounded border-2 border-primary bg-primary/10" /> You
                  </span>
                  {managersAbove.length ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-3 rounded border border-dashed border-muted-foreground/60 bg-muted" />
                      {managersAbove.length === 1 ? "Your manager" : `Your reporting line (${managersAbove.length} levels above you)`}
                    </span>
                  ) : null}
                  {hasContext ? <span className="text-muted-foreground/80">Dashed cards are shown for reference — their profiles aren&apos;t in your view.</span> : null}
                </div>
              ) : null}
              <OrgTree
                roots={roots}
                expanded={expanded}
                toggle={toggle}
                isHighlighted={isHighlighted}
                zoom={ZOOM_STEPS[zoomIndex]}
                focusSignal={view === "tree" ? focusSignal : 0}
              />
            </div>
          ) : (
            <ul className="space-y-0.5">
              {roots.map((root) => (
                <NodeRow key={root.userId} node={root} depth={0} expanded={expanded} toggle={toggle} query={query} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
