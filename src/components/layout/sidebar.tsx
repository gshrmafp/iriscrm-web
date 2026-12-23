"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Target,
  Package,
  MapPin,
  ShieldCheck,
  ChevronDown,
  Briefcase,
  BarChart3,
  UserRound,
  IdCard,
  Network,
  Building2,
  UserPlus,
  Contact,
  Settings2,
  ListChecks,
  KeyRound,
  Fingerprint,
  CalendarCheck,
  LayoutList,
  Camera,
  FilePenLine,
  Settings,
  Palmtree,
  CalendarHeart,
  CalendarRange,
  PartyPopper,
  SlidersHorizontal,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/layout/brand-logo";
import { useAuth } from "@/features/auth/AuthProvider";
import { isRegionalAdminOrAbove } from "@/lib/permissions";
import { HR_PERMISSIONS, useMyPermissions } from "@/features/auth/use-my-permissions";
import { motion, AnimatePresence } from "framer-motion";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type Icon = typeof LayoutDashboard;

interface NavLeaf {
  href: string;
  label: string;
  icon: Icon;
  /** Permission key needed to see this item (the API enforces it regardless). */
  permission?: string;
}

interface NavGroup {
  id: string;
  label: string;
  icon: Icon;
  children: NavLeaf[];
}

type NavEntry = NavLeaf | NavGroup;

interface NavSection {
  id: string;
  title: string;
  icon: Icon;
  /** Permission needed to see the section at all. */
  permission?: string;
  entries: NavEntry[];
}

const isGroup = (entry: NavEntry): entry is NavGroup => "children" in entry;

const SECTIONS: NavSection[] = [
  {
    id: "sales",
    title: "Sales Pipeline",
    icon: Briefcase,
    permission: "sales.lead.view",
    entries: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/leads", label: "Leads", icon: Users },
      { href: "/opportunities", label: "Opportunities", icon: Target },
      { href: "/sales-queries/dashboard", label: "Query Dashboard", icon: BarChart3 },
      { href: "/catalog/items", label: "Catalog", icon: Package },
    ],
  },
  {
    id: "hrms",
    title: "HRMS",
    icon: IdCard,
    permission: HR_PERMISSIONS.EMPLOYEE_VIEW,
    entries: [
      {
        id: "hr-attendance",
        label: "Attendance",
        icon: Fingerprint,
        children: [
          { href: "/hr/attendance", label: "My Attendance", icon: CalendarCheck, permission: HR_PERMISSIONS.ATTENDANCE_SELF },
          { href: "/hr/attendance/team", label: "Team Board", icon: LayoutList, permission: HR_PERMISSIONS.ATTENDANCE_TEAM },
          { href: "/hr/attendance/log", label: "Punch Log", icon: Camera, permission: HR_PERMISSIONS.ATTENDANCE_TEAM },
          { href: "/hr/attendance/regularizations", label: "Corrections", icon: FilePenLine, permission: HR_PERMISSIONS.ATTENDANCE_SELF },
          { href: "/hr/attendance/settings", label: "Geofences & Shifts", icon: Settings, permission: HR_PERMISSIONS.SHIFT_MANAGE },
        ],
      },
      {
        id: "hr-leave",
        label: "Leave",
        icon: Palmtree,
        children: [
          { href: "/hr/leave", label: "My Leave", icon: CalendarHeart, permission: HR_PERMISSIONS.LEAVE_APPLY },
          { href: "/hr/leave/approvals", label: "Approvals", icon: ListChecks, permission: HR_PERMISSIONS.LEAVE_APPROVE },
          { href: "/hr/leave/calendar", label: "Team Calendar", icon: CalendarRange, permission: HR_PERMISSIONS.LEAVE_APPLY },
          { href: "/hr/leave/holidays", label: "Holidays", icon: PartyPopper, permission: HR_PERMISSIONS.LEAVE_APPLY },
          { href: "/hr/leave/reports", label: "Leave Reports", icon: BarChart3, permission: HR_PERMISSIONS.LEAVE_MANAGE },
          { href: "/hr/leave/settings", label: "Leave Settings", icon: SlidersHorizontal, permission: HR_PERMISSIONS.LEAVE_MANAGE },
        ],
      },
      {
        id: "hr-employees",
        label: "Employees",
        icon: Users,
        children: [
          { href: "/hr/employees", label: "Directory", icon: Contact },
          { href: "/hr/employees/new", label: "Onboard Employee", icon: UserPlus, permission: HR_PERMISSIONS.EMPLOYEE_MANAGE },
        ],
      },
      {
        id: "hr-organization",
        label: "Organization",
        icon: Building2,
        children: [
          { href: "/hr/organization/chart", label: "Org Chart", icon: Network },
          { href: "/hr/organization", label: "Departments & Setup", icon: Settings2, permission: HR_PERMISSIONS.ORG_MANAGE },
        ],
      },
      { href: "/hr/me", label: "My Profile", icon: UserRound },
    ],
  },
];

const ADMIN_SECTION: NavSection = {
  id: "admin",
  title: "Administration",
  icon: ShieldCheck,
  entries: [
    { href: "/admin/regions", label: "Regions", icon: MapPin },
    { href: "/admin/users", label: "Users", icon: Users },
    { href: "/admin/permissions", label: "Permissions", icon: KeyRound },
    { href: "/admin/picklists", label: "Picklists", icon: ListChecks },
    { href: "/admin/branding", label: "Branding & Theme", icon: Palette, permission: "settings.branding.manage" },
  ],
};

// Sibling routes can share a path prefix ("/hr/organization" is a prefix of
// "/hr/organization/chart"; "/hr/employees" of "/hr/employees/new"). Only the
// single most specific (longest) matching href across the whole sidebar is
// active, so exactly one item is highlighted.
function findActiveHref(pathname: string, leaves: NavLeaf[]): string | undefined {
  let best: string | undefined;
  for (const leaf of leaves) {
    const matches = pathname === leaf.href || pathname.startsWith(`${leaf.href}/`);
    if (matches && (!best || leaf.href.length > best.length)) best = leaf.href;
  }
  return best;
}

const leavesOf = (entries: NavEntry[]): NavLeaf[] => entries.flatMap((e) => (isGroup(e) ? e.children : [e]));

// Open/closed state per section or group, remembered per browser. Anything
// holding the current page is always forced open so you never lose your place.
const STORAGE_KEY = "iris.sidebar.collapsed";

const CHANGE_EVENT = "iris-sidebar-change";

function readCollapsed(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "{}";
  } catch {
    return "{}"; // storage unavailable — everything open
  }
}

function subscribeCollapsed(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function useCollapsed() {
  // Server render (and first paint) uses "everything open"; the saved state
  // applies right after hydration without a mismatch.
  const raw = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => "{}");
  const collapsed = useMemo<Record<string, boolean>>(() => {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }, [raw]);
  const toggle = (id: string, currentlyOpen: boolean) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...collapsed, [id]: currentlyOpen }));
    } catch {
      /* ignore — the toggle just won't be remembered */
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  };
  return { collapsed, toggle };
}

// ── Layout: width + minimized, remembered per browser ───────────────────────

const LAYOUT_KEY = "iris.sidebar.layout";
const LAYOUT_EVENT = "iris-sidebar-layout";
export const SIDEBAR_DEFAULT_WIDTH = 256;
const MIN_WIDTH = 216;
const MAX_WIDTH = 320;
const RAIL_WIDTH = 64;
/** Dragging the edge further left than this snaps the sidebar to the icon rail. */
const SNAP_TO_RAIL = 150;

type SidebarLayout = { width: number; minimized: boolean };

const clampWidth = (w: number) => Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(w)));

function readLayoutRaw(): string {
  try {
    return window.localStorage.getItem(LAYOUT_KEY) ?? "";
  } catch {
    return "";
  }
}

function subscribeLayout(onChange: () => void) {
  window.addEventListener(LAYOUT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(LAYOUT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function useSidebarLayout() {
  const raw = useSyncExternalStore(subscribeLayout, readLayoutRaw, () => "");
  const layout = useMemo<SidebarLayout>(() => {
    try {
      const saved = raw ? (JSON.parse(raw) as Partial<SidebarLayout>) : {};
      return {
        width: clampWidth(saved.width ?? SIDEBAR_DEFAULT_WIDTH),
        // No saved choice yet: start minimized on tablet-sized screens.
        minimized: saved.minimized ?? (typeof window !== "undefined" && window.innerWidth < 1024),
      };
    } catch {
      return { width: SIDEBAR_DEFAULT_WIDTH, minimized: false };
    }
  }, [raw]);

  const update = useCallback(
    (patch: Partial<SidebarLayout>) => {
      try {
        window.localStorage.setItem(LAYOUT_KEY, JSON.stringify({ ...layout, ...patch }));
      } catch {
        /* not remembered — fine */
      }
      window.dispatchEvent(new Event(LAYOUT_EVENT));
    },
    [layout],
  );

  return { ...layout, update };
}

// ── Navigation data for the signed-in user ──────────────────────────────────

function useNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { has, isLoading } = useMyPermissions();

  // Until permissions load, show Sales to everyone except HR admins (who have
  // no Sales access) so the sidebar doesn't flash empty.
  const canSee = (permission?: string, sectionId?: string) => {
    if (!permission) return true;
    if (isLoading) return sectionId === "sales" && user?.role !== "HR_ADMIN";
    return has(permission);
  };

  const filterEntries = (entries: NavEntry[]): NavEntry[] =>
    entries
      .map((entry) => (isGroup(entry) ? { ...entry, children: entry.children.filter((c) => canSee(c.permission)) } : entry))
      .filter((entry) => (isGroup(entry) ? entry.children.length > 0 : canSee(entry.permission)));

  const sections = [
    ...SECTIONS.filter((s) => canSee(s.permission, s.id)),
    ...(isRegionalAdminOrAbove(user?.role) ? [ADMIN_SECTION] : []),
  ].map((s) => ({ ...s, entries: filterEntries(s.entries) }));

  const activeHref = findActiveHref(pathname, sections.flatMap((s) => leavesOf(s.entries)));
  return { sections, activeHref, pathname };
}

// ── Pieces ──────────────────────────────────────────────────────────────────

function Collapse({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeInOut" }}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function Chevron({ open, className }: { open: boolean; className?: string }) {
  return (
    <motion.span animate={{ rotate: open ? 0 : -90 }} transition={{ duration: 0.15 }} className={cn("flex", className)}>
      <ChevronDown className="size-3.5" />
    </motion.span>
  );
}

type OnNavigate = (() => void) | undefined;

function LeafLink({ leaf, active, nested = false, onNavigate }: { leaf: NavLeaf; active: boolean; nested?: boolean; onNavigate?: OnNavigate }) {
  const Icon = leaf.icon;
  if (nested) {
    return (
      <Link
        href={leaf.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex items-center gap-2.5 rounded-md py-1.5 pl-3 pr-2 text-[13px] transition-colors",
          active
            ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
            : "font-medium text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        )}
      >
        <span aria-hidden className={cn("absolute -left-[13px] top-1/2 h-px w-2.5 -translate-y-1/2", active ? "bg-sidebar-primary" : "bg-sidebar-border")} />
        <Icon className="size-4 shrink-0" />
        <span className="truncate">{leaf.label}</span>
      </Link>
    );
  }
  return (
    <Link
      href={leaf.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150",
        active ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
      )}
    >
      <Icon className="size-[18px] shrink-0" />
      <span className="truncate">{leaf.label}</span>
    </Link>
  );
}

/** The sub-pages of a group, shown in a panel beside the sidebar on hover. */
function GroupFlyout({ group, activeHref }: { group: NavGroup; activeHref?: string }) {
  return (
    <PopoverContent
      side="right"
      align="start"
      sideOffset={10}
      initialFocus={false}
      className="w-56 gap-0 border border-sidebar-border bg-sidebar p-1.5 text-sidebar-foreground"
    >
      <p className="px-2 pb-1.5 pt-1 text-2xs font-semibold uppercase tracking-wider text-sidebar-foreground/70">{group.label}</p>
      <ul className="space-y-0.5">
        {group.children.map((child) => {
          const ChildIcon = child.icon;
          const active = child.href === activeHref;
          return (
            <li key={child.href}>
              <Link
                href={child.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] font-medium transition-colors",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
              >
                <ChildIcon className="size-4 shrink-0" />
                <span className="truncate">{child.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </PopoverContent>
  );
}

/**
 * A group in the full sidebar. Click expands it inline; while it's closed,
 * hovering shows its pages in a flyout (no list jumping under the mouse).
 */
function GroupItem({
  group,
  activeHref,
  open,
  onToggle,
  flyouts,
  onNavigate,
}: {
  group: NavGroup;
  activeHref?: string;
  open: boolean;
  onToggle: () => void;
  flyouts: boolean;
  onNavigate?: OnNavigate;
}) {
  const Icon = group.icon;
  const pathname = usePathname();
  const containsActive = group.children.some((c) => c.href === activeHref);
  const [flyoutOpen, setFlyoutOpen] = useState(false);
  const [flyoutPath, setFlyoutPath] = useState(pathname);
  // Close the flyout after navigating from it.
  if (flyoutPath !== pathname) {
    setFlyoutPath(pathname);
    setFlyoutOpen(false);
  }

  const buttonClass = cn(
    "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
    containsActive ? "text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
    flyoutOpen && "bg-sidebar-accent text-sidebar-accent-foreground",
  );
  const label = (
    <>
      <Icon className="size-[18px] shrink-0" />
      <span className="truncate">{group.label}</span>
      <Chevron open={open} className="ml-auto text-sidebar-foreground/70" />
    </>
  );

  return (
    <div>
      {flyouts ? (
        <Popover
          open={flyoutOpen && !open}
          onOpenChange={(next, details) => {
            // Clicks toggle the inline list instead (handled below).
            if (details.reason === "trigger-press") return;
            setFlyoutOpen(next);
          }}
        >
          <PopoverTrigger
            openOnHover
            delay={120}
            closeDelay={120}
            aria-expanded={open}
            onClick={() => {
              setFlyoutOpen(false);
              onToggle();
            }}
            className={buttonClass}
          >
            {label}
          </PopoverTrigger>
          <GroupFlyout group={group} activeHref={activeHref} />
        </Popover>
      ) : (
        <button type="button" onClick={onToggle} aria-expanded={open} className={buttonClass}>
          {label}
        </button>
      )}
      <Collapse open={open}>
        <div className="ml-[21px] mt-0.5 space-y-0.5 border-l border-sidebar-border pb-1 pl-3">
          {group.children.map((child) => (
            <LeafLink key={child.href} leaf={child} active={child.href === activeHref} nested onNavigate={onNavigate} />
          ))}
        </div>
      </Collapse>
    </div>
  );
}

function SidebarSection({
  section,
  activeHref,
  collapsed,
  toggle,
  flyouts,
  onNavigate,
}: {
  section: NavSection;
  activeHref?: string;
  collapsed: Record<string, boolean>;
  toggle: (id: string, currentlyOpen: boolean) => void;
  flyouts: boolean;
  onNavigate?: OnNavigate;
}) {
  const containsActive = leavesOf(section.entries).some((l) => l.href === activeHref);
  const open = containsActive || !collapsed[section.id];
  const SectionIcon = section.icon;

  return (
    <div>
      <button
        type="button"
        onClick={() => toggle(section.id, open)}
        disabled={containsActive}
        aria-expanded={open}
        title={containsActive ? "Contains the page you're on" : undefined}
        className="mb-1 flex w-full items-center gap-2 rounded-md px-2 py-1 text-2xs font-semibold uppercase tracking-wider text-sidebar-foreground/70 transition-colors hover:text-sidebar-accent-foreground disabled:cursor-default disabled:hover:text-sidebar-foreground/70"
      >
        <SectionIcon className="size-3.5" />
        <span className="truncate">{section.title}</span>
        {containsActive ? <span className="size-1.5 shrink-0 rounded-full bg-sidebar-primary" aria-hidden /> : null}
        <Chevron open={open} className="ml-auto" />
      </button>
      <Collapse open={open}>
        <div className="space-y-1 pb-2">
          {section.entries.map((entry) => {
            if (!isGroup(entry)) {
              return <LeafLink key={entry.href} leaf={entry} active={entry.href === activeHref} onNavigate={onNavigate} />;
            }
            const groupHasActive = entry.children.some((c) => c.href === activeHref);
            const groupOpen = groupHasActive || !collapsed[entry.id];
            return (
              <GroupItem
                key={entry.id}
                group={entry}
                activeHref={activeHref}
                open={groupOpen}
                flyouts={flyouts}
                onNavigate={onNavigate}
                onToggle={() => {
                  if (!groupHasActive) toggle(entry.id, groupOpen);
                }}
              />
            );
          })}
        </div>
      </Collapse>
    </div>
  );
}

/** Full navigation list (expanded sidebar and the mobile sheet). */
function FullNav({ flyouts, onNavigate }: { flyouts: boolean; onNavigate?: OnNavigate }) {
  const { sections, activeHref } = useNav();
  const { collapsed, toggle } = useCollapsed();
  return (
    <nav className="custom-scrollbar flex-1 space-y-4 overflow-y-auto overflow-x-hidden p-3" aria-label="Main">
      {sections.map((section, index) => (
        <div key={section.id} className={cn(index > 0 && "border-t border-sidebar-border/70 pt-4")}>
          <SidebarSection section={section} activeHref={activeHref} collapsed={collapsed} toggle={toggle} flyouts={flyouts} onNavigate={onNavigate} />
        </div>
      ))}
    </nav>
  );
}

/** Rail labels match the sidebar instead of the default dark tooltip. */
const RAIL_TOOLTIP = "border border-sidebar-border bg-sidebar px-2.5 py-1.5 text-[13px] text-sidebar-accent-foreground";

const railItemClass = (active: boolean, highlighted = false) =>
  cn(
    "relative mx-auto flex size-10 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
    active
      ? "bg-sidebar-primary text-sidebar-primary-foreground"
      : highlighted
        ? "bg-sidebar-accent text-sidebar-accent-foreground"
        : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
  );

function RailGroup({ group, activeHref }: { group: NavGroup; activeHref?: string }) {
  const Icon = group.icon;
  const pathname = usePathname();
  const containsActive = group.children.some((c) => c.href === activeHref);
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  if (openedAt !== pathname) {
    setOpenedAt(pathname);
    setOpen(false);
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger openOnHover delay={80} closeDelay={150} aria-label={group.label} className={railItemClass(false, containsActive || open)}>
        <Icon className="size-[18px]" />
        {containsActive ? <span aria-hidden className="absolute -left-3 top-2 h-6 w-[3px] rounded-r-full bg-sidebar-primary" /> : null}
      </PopoverTrigger>
      <GroupFlyout group={group} activeHref={activeHref} />
    </Popover>
  );
}

function RailLeaf({ leaf, active }: { leaf: NavLeaf; active: boolean }) {
  const Icon = leaf.icon;
  return (
    <Tooltip>
      <TooltipTrigger
        delay={80}
        render={<Link href={leaf.href} aria-label={leaf.label} aria-current={active ? "page" : undefined} className={railItemClass(active)} />}
      >
        <Icon className="size-[18px]" />
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={10} className={RAIL_TOOLTIP}>
        {leaf.label}
      </TooltipContent>
    </Tooltip>
  );
}

/** Icon-only navigation for the minimized sidebar. */
function RailNav() {
  const { sections, activeHref } = useNav();
  return (
    <nav className="custom-scrollbar flex-1 space-y-3 overflow-y-auto overflow-x-hidden px-3 py-3" aria-label="Main">
      {sections.map((section, index) => (
        <div key={section.id} className={cn("space-y-1", index > 0 && "border-t border-sidebar-border/70 pt-3")}>
          {section.entries.map((entry) =>
            isGroup(entry) ? (
              <RailGroup key={entry.id} group={entry} activeHref={activeHref} />
            ) : (
              <RailLeaf key={entry.href} leaf={entry} active={entry.href === activeHref} />
            ),
          )}
        </div>
      ))}
    </nav>
  );
}

// ── Desktop sidebar ─────────────────────────────────────────────────────────

const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export function Sidebar() {
  const { width, minimized, update } = useSidebarLayout();
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const drag = useRef<{ startX: number; startWidth: number; raw: number } | null>(null);

  const toggleMinimized = useCallback(() => update({ minimized: !minimized }), [minimized, update]);

  // Ctrl/⌘ + B toggles the sidebar (ignored while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "b" || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return;
      e.preventDefault();
      toggleMinimized();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleMinimized]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startX: e.clientX, startWidth: width, raw: width };
    setDragWidth(width);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const raw = drag.current.startWidth + (e.clientX - drag.current.startX);
    drag.current.raw = raw;
    setDragWidth(clampWidth(raw));
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    const { raw, startWidth } = drag.current;
    drag.current = null;
    setDragWidth(null);
    if (raw < SNAP_TO_RAIL) update({ minimized: true, width: startWidth });
    else update({ width: clampWidth(raw) });
  };
  const onHandleKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      update({ width: clampWidth(width + (e.key === "ArrowRight" ? 16 : -16)) });
    } else if (e.key === "Home" || e.key === "Enter") {
      e.preventDefault();
      update({ width: SIDEBAR_DEFAULT_WIDTH });
    }
  };

  const shown = minimized ? RAIL_WIDTH : (dragWidth ?? width);
  const shortcut = isMac() ? "⌘B" : "Ctrl+B";

  return (
    <aside
      style={{ width: shown }}
      data-state={minimized ? "minimized" : "expanded"}
      className={cn(
        "sticky top-0 z-20 hidden h-screen shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex",
        dragWidth === null && "transition-[width] duration-200 ease-out",
        dragWidth !== null && "select-none",
      )}
    >
      <div className={cn("flex h-16 shrink-0 items-center border-b border-sidebar-border", minimized ? "justify-center" : "px-5")}>
        <Link href="/dashboard" aria-label="Home" className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
          <BrandLogo tone="onDark" compact={minimized} />
        </Link>
      </div>

      {minimized ? <RailNav /> : <FullNav flyouts />}

      <div className={cn("shrink-0 border-t border-sidebar-border p-3", minimized && "px-3")}>
        <Tooltip>
          <TooltipTrigger
            delay={200}
            render={
              <button
                type="button"
                onClick={toggleMinimized}
                aria-label={minimized ? "Expand sidebar" : "Collapse sidebar"}
                className={cn(
                  "flex h-9 items-center gap-3 rounded-md text-sm font-medium text-sidebar-foreground transition-colors outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                  minimized ? "mx-auto w-10 justify-center" : "w-full px-3",
                )}
              />
            }
          >
            {minimized ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
            {minimized ? null : (
              <>
                <span>Collapse</span>
                <kbd className="ml-auto rounded-xs border border-sidebar-border px-1.5 py-px font-sans text-2xs text-sidebar-foreground/80">{shortcut}</kbd>
              </>
            )}
          </TooltipTrigger>
          {minimized ? (
            <TooltipContent side="right" sideOffset={10} className={RAIL_TOOLTIP}>
              Expand sidebar · {shortcut}
            </TooltipContent>
          ) : null}
        </Tooltip>
      </div>

      {/* Drag the right edge to resize; double-click resets. */}
      {minimized ? null : (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize sidebar"
          aria-valuemin={MIN_WIDTH}
          aria-valuemax={MAX_WIDTH}
          aria-valuenow={shown}
          tabIndex={0}
          title="Drag to resize · double-click to reset"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={() => update({ width: SIDEBAR_DEFAULT_WIDTH })}
          onKeyDown={onHandleKey}
          className="group/resize absolute inset-y-0 -right-1.5 z-30 w-3 cursor-col-resize touch-none outline-none"
        >
          <span
            aria-hidden
            className={cn(
              "absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 transition-colors",
              dragWidth !== null ? "bg-sidebar-primary" : "bg-transparent group-hover/resize:bg-sidebar-primary/70 group-focus-visible/resize:bg-sidebar-primary",
            )}
          />
        </div>
      )}
    </aside>
  );
}

// ── Mobile: menu button + slide-in sheet ────────────────────────────────────

export function MobileNavButton() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [openedAt, setOpenedAt] = useState(pathname);
  if (openedAt !== pathname) {
    setOpenedAt(pathname);
    setOpen(false);
  }
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <button
            type="button"
            aria-label="Open menu"
            className="-ml-1 flex size-9 shrink-0 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted md:hidden"
          />
        }
      >
        <Menu className="size-5" />
      </SheetTrigger>
      <SheetContent
        side="left"
        showCloseButton={false}
        className="w-72 max-w-[85vw] gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
      >
        <SheetTitle className="sr-only">Main menu</SheetTitle>
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-sidebar-border pl-5 pr-3">
          <BrandLogo tone="onDark" />
          <SheetClose
            render={
              <button
                type="button"
                aria-label="Close menu"
                className="flex size-9 items-center justify-center rounded-md text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              />
            }
          >
            <X className="size-5" />
          </SheetClose>
        </div>
        <FullNav flyouts={false} onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
