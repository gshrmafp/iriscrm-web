// Maps a pathname to a human-readable section label for the browser tab
// title. Ordered most-specific first — checked as a prefix match, so a
// nested route (e.g. "/catalog/price-rules") must appear before its parent
// ("/catalog") or the parent would always win.
const ROUTE_TITLES: { prefix: string; label: string }[] = [
  { prefix: "/admin/users/", label: "User Permissions" }, // /admin/users/:id/permissions
  { prefix: "/admin/regions", label: "Regions" },
  { prefix: "/admin/users", label: "Users" },
  { prefix: "/admin/permissions", label: "Permissions" },
  { prefix: "/admin/picklists", label: "Picklists" },
  { prefix: "/admin/branding", label: "Branding & Theme" },
  { prefix: "/catalog/price-rules", label: "Price Rules" },
  { prefix: "/catalog", label: "Catalog" },
  { prefix: "/leads/", label: "Lead Details" },
  { prefix: "/leads", label: "Leads" },
  { prefix: "/opportunities/", label: "Opportunity Details" },
  { prefix: "/opportunities", label: "Opportunities" },
  { prefix: "/sales-queries/", label: "Sales Query Details" },
  { prefix: "/sales-queries", label: "Sales Queries" },
  { prefix: "/hr/attendance/team", label: "Team Attendance" },
  { prefix: "/hr/attendance/log", label: "Punch Log" },
  { prefix: "/hr/attendance/regularizations", label: "Attendance Corrections" },
  { prefix: "/hr/attendance/settings", label: "Attendance Settings" },
  { prefix: "/hr/attendance/employees/", label: "Employee Attendance" },
  { prefix: "/hr/attendance", label: "My Attendance" },
  { prefix: "/hr/leave/approvals", label: "Leave Approvals" },
  { prefix: "/hr/leave/calendar", label: "Team Leave Calendar" },
  { prefix: "/hr/leave/holidays", label: "Holidays" },
  { prefix: "/hr/leave/reports", label: "Leave Reports" },
  { prefix: "/hr/leave/settings/opening-balances", label: "Opening Balances" },
  { prefix: "/hr/leave/settings", label: "Leave Settings" },
  { prefix: "/hr/leave", label: "My Leave" },
  { prefix: "/hr/employees/new", label: "Onboard Employee" },
  { prefix: "/hr/employees/", label: "Employee Profile" },
  { prefix: "/hr/organization/chart", label: "Org Chart" },
  { prefix: "/hr/organization", label: "Organization" },
  { prefix: "/hr/employees", label: "Employees" },
  { prefix: "/hr/me", label: "My Profile" },
  { prefix: "/dashboard", label: "Dashboard" },
  { prefix: "/profile", label: "Profile" },
  { prefix: "/settings", label: "Settings" },
];

export function getSectionTitle(pathname: string): string {
  const match = ROUTE_TITLES.find((route) => pathname.startsWith(route.prefix));
  return match?.label ?? "Dashboard";
}
