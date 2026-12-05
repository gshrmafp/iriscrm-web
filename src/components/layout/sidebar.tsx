"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Target,
  FileText,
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
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/features/auth/AuthProvider";
import { isRegionalAdminOrAbove } from "@/lib/permissions";
import { HR_PERMISSIONS, useMyPermissions } from "@/features/auth/use-my-permissions";
import { motion, AnimatePresence } from "framer-motion";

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

function LeafLink({ leaf, active, nested = false }: { leaf: NavLeaf; active: boolean; nested?: boolean }) {
  const Icon = leaf.icon;
  if (nested) {
    return (
      <Link
        href={leaf.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex items-center gap-2.5 rounded-md py-1.5 pl-3 pr-2 text-[13px] transition-colors",
          active
            ? "bg-sidebar-primary/10 font-semibold text-sidebar-primary"
            : "font-medium text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        )}
      >
        {/* Tree connector: highlights on the active row. */}
        <span
          aria-hidden
          className={cn(
            "absolute -left-[13px] top-1/2 h-px w-2.5 -translate-y-1/2",
            active ? "bg-sidebar-primary" : "bg-sidebar-border",
          )}
        />
        <Icon className="size-4 shrink-0" />
        <span className="truncate">{leaf.label}</span>
      </Link>
    );
  }
  return (
    <Link
      href={leaf.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150",
        active
          ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
          : "text-sidebar-foreground/65 hover:translate-x-0.5 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
      )}
    >
      <Icon className="size-[18px] shrink-0" />
      <span className="truncate">{leaf.label}</span>
    </Link>
  );
}

function GroupItem({
  group,
  activeHref,
  open,
  onToggle,
}: {
  group: NavGroup;
  activeHref?: string;
  open: boolean;
  onToggle: () => void;
}) {
  const Icon = group.icon;
  const containsActive = group.children.some((c) => c.href === activeHref);
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={cn(
          "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
          containsActive
            ? "text-sidebar-foreground"
            : "text-sidebar-foreground/65 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        )}
      >
        <Icon className={cn("size-[18px] shrink-0", containsActive && "text-sidebar-primary")} />
        <span className="truncate">{group.label}</span>
        <Chevron open={open} className="ml-auto text-sidebar-foreground/45" />
      </button>
      <Collapse open={open}>
        <div className="ml-[21px] mt-0.5 space-y-0.5 border-l border-sidebar-border pb-1 pl-3">
          {group.children.map((child) => (
            <LeafLink key={child.href} leaf={child} active={child.href === activeHref} nested />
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
}: {
  section: NavSection;
  activeHref?: string;
  collapsed: Record<string, boolean>;
  toggle: (id: string, currentlyOpen: boolean) => void;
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
        className="mb-1 flex w-full items-center gap-2 rounded-md px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 transition-colors hover:text-sidebar-foreground disabled:cursor-default disabled:hover:text-muted-foreground/80"
      >
        <SectionIcon className={cn("size-3.5", containsActive && "text-sidebar-primary")} />
        <span>{section.title}</span>
        {containsActive ? <span className="size-1.5 rounded-full bg-sidebar-primary" aria-hidden /> : null}
        <Chevron open={open} className="ml-auto" />
      </button>
      <Collapse open={open}>
        <div className="space-y-1 pb-2">
          {section.entries.map((entry) => {
            if (!isGroup(entry)) {
              return <LeafLink key={entry.href} leaf={entry} active={entry.href === activeHref} />;
            }
            const groupHasActive = entry.children.some((c) => c.href === activeHref);
            const groupOpen = groupHasActive || !collapsed[entry.id];
            return (
              <GroupItem
                key={entry.id}
                group={entry}
                activeHref={activeHref}
                open={groupOpen}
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

export function Sidebar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { has, isLoading } = useMyPermissions();
  const { collapsed, toggle } = useCollapsed();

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

  return (
    <aside className="sticky top-0 relative z-10 hidden h-screen w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
      <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-sidebar-border px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <FileText className="size-[18px]" />
        </div>
        <span className="text-[15px] font-semibold tracking-tight text-sidebar-foreground">IRIS CRM</span>
      </div>

      <nav className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-3" aria-label="Main">
        {sections.map((section, index) => (
          <div key={section.id} className={cn(index > 0 && "border-t border-sidebar-border/70 pt-4")}>
            <SidebarSection section={section} activeHref={activeHref} collapsed={collapsed} toggle={toggle} />
          </div>
        ))}
      </nav>
    </aside>
  );
}
