"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { Building2, ChevronDown, ChevronUp } from "lucide-react";
import { EmployeeAvatar } from "@/features/hrms/employees/components/employee-avatar";
import { LIFECYCLE_LABELS } from "@/features/hrms/constants";
import { StatusBadge, employeeStatusTone } from "@/components/status-badge";
import { cn } from "@/lib/utils";
import { ROLES } from "@/lib/permissions";
import type { OrgChartNode } from "@/types/entities";

export type TreeNode = OrgChartNode & { children: TreeNode[]; teamSize: number };

function NodeCard({
  node,
  open,
  onToggle,
  highlighted,
}: {
  node: TreeNode;
  open: boolean;
  onToggle: () => void;
  highlighted: boolean;
}) {
  const directs = node.children.length;
  return (
    <div
      data-self={node.isSelf ? "true" : undefined}
      className={cn(
        "relative w-52 rounded-xl border bg-card px-3 pb-3 pt-3 text-center shadow-xs transition-shadow hover:shadow-md",
        node.context && "border-dashed bg-muted/40 shadow-none",
        node.isSelf && "border-primary bg-primary/[0.04] ring-2 ring-primary/25",
        highlighted && "border-primary ring-2 ring-primary/30",
      )}
    >
      {node.isSelf ? (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">
          You
        </span>
      ) : null}
      <div className="flex justify-center">
        <EmployeeAvatar name={node.name} />
      </div>
      {node.context ? (
        <p className="mt-2 truncate text-sm font-semibold" title={`${node.name} — in your reporting line`}>
          {node.name}
        </p>
      ) : (
        <Link href={`/hr/employees/${node.userId}`} className="mt-2 block truncate text-sm font-semibold hover:underline" title={node.name}>
          {node.name}
        </Link>
      )}
      <p className="truncate text-xs text-muted-foreground">
        {node.designation?.name ?? ROLES[node.role]?.label ?? node.role}
      </p>
      {node.department || node.region ? (
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground/80">
          {[node.department?.name, node.region?.name].filter(Boolean).join(" · ")}
        </p>
      ) : null}
      {node.lifecycleStatus !== "CONFIRMED" ? (
        <div className="mt-1.5 flex justify-center">
          <StatusBadge label={LIFECYCLE_LABELS[node.lifecycleStatus]} tone={employeeStatusTone(node.lifecycleStatus)} />
        </div>
      ) : null}
      {directs > 0 ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-label={`${open ? "Hide" : "Show"} ${node.name}'s team`}
          className="absolute -bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground shadow-xs hover:text-foreground"
        >
          {/* A manager above you: only your branch is visible, so their real team size is unknown. */}
          {node.context ? null : directs}
          {!node.context && node.teamSize > directs ? <span className="text-muted-foreground/70">/ {node.teamSize}</span> : null}
          {open ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
        </button>
      ) : null}
    </div>
  );
}

function TreeBranch({
  node,
  expanded,
  toggle,
  isHighlighted,
}: {
  node: TreeNode;
  expanded: Set<string>;
  toggle: (id: string) => void;
  isHighlighted: (node: OrgChartNode) => boolean;
}) {
  const open = expanded.has(node.userId) && node.children.length > 0;
  const itemRef = useRef<HTMLLIElement>(null);
  const onToggle = () => {
    const opening = !open;
    toggle(node.userId);
    // The tree widens when a team opens; bring this person and their team into view.
    if (opening) {
      requestAnimationFrame(() =>
        itemRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" }),
      );
    }
  };
  return (
    <li ref={itemRef}>
      <NodeCard node={node} open={open} onToggle={onToggle} highlighted={isHighlighted(node)} />
      {open ? (
        <ul>
          {node.children.map((child) => (
            <TreeBranch key={child.userId} node={child} expanded={expanded} toggle={toggle} isHighlighted={isHighlighted} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

// Top-down org chart. Several top-level people (no manager, or a manager
// outside your view) hang under one "Organization" card so it stays one tree.
export function OrgTree({
  roots,
  expanded,
  toggle,
  isHighlighted,
  zoom,
  focusSignal = 0,
}: {
  roots: TreeNode[];
  expanded: Set<string>;
  toggle: (id: string) => void;
  isHighlighted: (node: OrgChartNode) => boolean;
  zoom: number;
  /** Bump to scroll your own card into view. */
  focusSignal?: number;
}) {
  // Start scrolled to the middle so the top of the tree is in view.
  const scroller = useRef<HTMLDivElement>(null);
  const rootKey = roots.map((r) => r.userId).join(",");
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = Math.max(0, (el.scrollWidth - el.clientWidth) / 2);
  }, [rootKey, zoom]);
  useEffect(() => {
    if (!focusSignal) return;
    // Wait a frame so a just-expanded path has rendered.
    const id = requestAnimationFrame(() =>
      scroller.current?.querySelector('[data-self="true"]')?.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" }),
    );
    return () => cancelAnimationFrame(id);
  }, [focusSignal]);

  const branches = roots.map((root) => (
    <TreeBranch key={root.userId} node={root} expanded={expanded} toggle={toggle} isHighlighted={isHighlighted} />
  ));

  return (
    <div ref={scroller} className="custom-scrollbar max-h-[calc(100vh-17rem)] min-h-80 overflow-auto rounded-lg bg-muted/30 p-6">
      <div className="mx-auto w-max min-w-full" style={{ zoom }}>
        <ul className="org-tree">
          {roots.length === 1 ? (
            branches
          ) : (
            <li>
              <div className="w-52 rounded-xl border border-dashed bg-card px-3 py-3 text-center">
                <div className="flex justify-center">
                  <span className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Building2 className="size-4" />
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold">Organization</p>
                <p className="text-xs text-muted-foreground">{roots.length} top-level people</p>
              </div>
              <ul>{branches}</ul>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
