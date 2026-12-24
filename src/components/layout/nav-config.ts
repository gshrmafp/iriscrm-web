// Sidebar menu definition, shared by the sidebar and Admin → Permissions.
// Every menu item names the permission key that controls it, so granting or
// denying that key for one user (a permission override) shows or hides the item
// for that user. A section is shown when at least one of its items is.
import {
  LayoutDashboard,
  Users,
  Target,
  Package,
  MapPin,
  ShieldCheck,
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
} from "lucide-react";
import { HR_PERMISSIONS } from "@/features/auth/use-my-permissions";

export type NavIcon = typeof LayoutDashboard;

export interface NavLeaf {
  href: string;
  label: string;
  icon: NavIcon;
  /** Permission key needed to see this item (the API enforces it regardless). */
  permission: string;
}

export interface NavGroup {
  id: string;
  label: string;
  icon: NavIcon;
  children: NavLeaf[];
}

export type NavEntry = NavLeaf | NavGroup;

export interface NavSection {
  id: string;
  title: string;
  icon: NavIcon;
  entries: NavEntry[];
}

export const isGroup = (entry: NavEntry): entry is NavGroup => "children" in entry;

export const SALES_PERMISSIONS = {
  DASHBOARD_VIEW: "sales.dashboard.view",
  LEAD_VIEW: "sales.lead.view",
  OPPORTUNITY_VIEW: "sales.opportunity.view",
  QUERY_VIEW: "sales.query.view",
  CATALOG_VIEW: "sales.catalog.view",
} as const;

export const ADMIN_PERMISSIONS = {
  REGION_CONFIGURE: "identity.region.configure",
  USER_MANAGE: "identity.user.manage",
  PERMISSION_OVERRIDE_MANAGE: "identity.permission_override.manage",
  PICKLIST_MANAGE: "picklist.manage",
  BRANDING_MANAGE: "settings.branding.manage",
} as const;

export const SECTIONS: NavSection[] = [
  {
    id: "sales",
    title: "Sales Pipeline",
    icon: Briefcase,
    entries: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, permission: SALES_PERMISSIONS.DASHBOARD_VIEW },
      { href: "/leads", label: "Leads", icon: Users, permission: SALES_PERMISSIONS.LEAD_VIEW },
      { href: "/opportunities", label: "Opportunities", icon: Target, permission: SALES_PERMISSIONS.OPPORTUNITY_VIEW },
      { href: "/sales-queries/dashboard", label: "Query Dashboard", icon: BarChart3, permission: SALES_PERMISSIONS.QUERY_VIEW },
      { href: "/catalog/items", label: "Catalog", icon: Package, permission: SALES_PERMISSIONS.CATALOG_VIEW },
    ],
  },
  {
    id: "hrms",
    title: "HRMS",
    icon: IdCard,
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
          { href: "/hr/employees", label: "Directory", icon: Contact, permission: HR_PERMISSIONS.EMPLOYEE_VIEW },
          { href: "/hr/employees/new", label: "Onboard Employee", icon: UserPlus, permission: HR_PERMISSIONS.EMPLOYEE_MANAGE },
        ],
      },
      {
        id: "hr-organization",
        label: "Organization",
        icon: Building2,
        children: [
          { href: "/hr/organization/chart", label: "Org Chart", icon: Network, permission: HR_PERMISSIONS.EMPLOYEE_VIEW },
          { href: "/hr/organization", label: "Departments & Setup", icon: Settings2, permission: HR_PERMISSIONS.ORG_MANAGE },
        ],
      },
      { href: "/hr/me", label: "My Profile", icon: UserRound, permission: HR_PERMISSIONS.EMPLOYEE_VIEW },
    ],
  },
];

export const ADMIN_SECTION: NavSection = {
  id: "admin",
  title: "Administration",
  icon: ShieldCheck,
  entries: [
    { href: "/admin/regions", label: "Regions", icon: MapPin, permission: ADMIN_PERMISSIONS.REGION_CONFIGURE },
    { href: "/admin/users", label: "Users", icon: Users, permission: ADMIN_PERMISSIONS.USER_MANAGE },
    { href: "/admin/permissions", label: "Permissions", icon: KeyRound, permission: ADMIN_PERMISSIONS.PERMISSION_OVERRIDE_MANAGE },
    { href: "/admin/picklists", label: "Picklists", icon: ListChecks, permission: ADMIN_PERMISSIONS.PICKLIST_MANAGE },
    { href: "/admin/branding", label: "Branding & Theme", icon: Palette, permission: ADMIN_PERMISSIONS.BRANDING_MANAGE },
  ],
};

export const ALL_SECTIONS: NavSection[] = [...SECTIONS, ADMIN_SECTION];

export const leavesOf = (entries: NavEntry[]): NavLeaf[] => entries.flatMap((e) => (isGroup(e) ? e.children : [e]));

/** A menu item with the section and group it sits in (for the Permissions page). */
export interface MenuItemRef extends NavLeaf {
  section: string;
  group?: string;
}

export const ALL_MENU_ITEMS: MenuItemRef[] = ALL_SECTIONS.flatMap((s) =>
  s.entries.flatMap((e) =>
    isGroup(e)
      ? e.children.map((c) => ({ ...c, section: s.title, group: e.label }))
      : [{ ...e, section: s.title }],
  ),
);

/** Sidebar menu labels a permission key controls, e.g. "hr.leave.apply" → ["My Leave", "Team Calendar", "Holidays"]. */
export function menusForKey(key: string): string[] {
  return ALL_MENU_ITEMS.filter((m) => m.permission === key).map((m) => m.label);
}
