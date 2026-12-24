"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { RotateCcw, Search, X } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useCreatePermissionOverride,
  useDeletePermissionOverride,
  useEffectivePermissions,
  useRegions,
  useUser,
  useUsers,
} from "@/features/identity/hooks";
import { useAuth } from "@/features/auth/AuthProvider";
import { PermissionOverrideForm } from "@/features/identity/components/permission-override-form";
import { PermissionMatrixTable } from "@/features/identity/components/permission-matrix-table";
import { EmployeeAvatar } from "@/features/hrms/employees/components/employee-avatar";
import { ALL_SECTIONS, isGroup, menusForKey, type NavLeaf } from "@/components/layout/nav-config";
import { PERMISSION_CATALOG } from "@/lib/permission-catalog";
import { ROLES, isSuperAdmin } from "@/lib/permissions";
import { getApiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { EffectivePermissions, PermissionOverride } from "@/types/entities";

// ─── User picker ────────────────────────────────────────────────────────────

function UserList({
  selectedUserId,
  onSelect,
}: {
  selectedUserId: string | null;
  onSelect: (userId: string) => void;
}) {
  const [search, setSearch] = useState("");
  const { data, isLoading } = useUsers({ search: search || undefined, pageSize: 50 });
  const users = data?.items ?? [];

  return (
    <Card className="h-fit lg:sticky lg:top-4">
      <CardHeader className="pb-3">
        <CardTitle className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Select user
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email…"
            className="pl-8"
            aria-label="Search users"
          />
        </div>
        <div className="-mx-2 max-h-[34rem] space-y-0.5 overflow-y-auto">
          {isLoading ? (
            <p className="p-3 text-sm text-muted-foreground">Loading…</p>
          ) : users.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">No users found.</p>
          ) : (
            users.map((u) => {
              const selected = selectedUserId === u.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onSelect(u.id)}
                  aria-current={selected ? "true" : undefined}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors",
                    selected ? "bg-primary/10" : "hover:bg-muted",
                  )}
                >
                  <EmployeeAvatar name={u.name} size="sm" />
                  <span className="min-w-0">
                    <span className={cn("block truncate text-sm font-medium", selected && "text-primary")}>
                      {u.name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {ROLES[u.role]?.label ?? u.role}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Selected user header ───────────────────────────────────────────────────

function SelectedUserHeader({
  userId,
  perms,
  onReset,
  resetting,
}: {
  userId: string;
  perms: EffectivePermissions;
  onReset: () => Promise<void>;
  resetting: boolean;
}) {
  const { data: user } = useUser(userId);
  const { data: regions } = useRegions();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const region = regions?.find((r) => r.id === user?.regionId);
  const count = perms.overrides?.length ?? 0;
  const name = user?.name ?? userId;

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-3 py-4">
        <EmployeeAvatar name={name} size="lg" />
        <div className="min-w-48 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold break-words">{name}</h2>
            <StatusBadge label={ROLES[perms.role]?.label ?? perms.role} tone="info" />
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {[user?.email, region?.name].filter(Boolean).join(" · ") || "\u00a0"}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span className="text-xs text-muted-foreground tabular-nums">
            {count === 0 ? "Role defaults only" : `${count} active override${count === 1 ? "" : "s"}`}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={count === 0 || resetting}
            onClick={() => setConfirmOpen(true)}
          >
            <RotateCcw className="size-3.5" />
            Reset to role defaults
          </Button>
        </div>
      </CardContent>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset {name}’s access?</DialogTitle>
            <DialogDescription>
              Removes all {count} override{count === 1 ? "" : "s"}. {name} goes back to exactly what the{" "}
              {ROLES[perms.role]?.label ?? perms.role} role allows, including the sidebar menu.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button
              variant="destructive"
              disabled={resetting}
              onClick={async () => {
                await onReset();
                setConfirmOpen(false);
              }}
            >
              {resetting ? "Resetting…" : "Reset access"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

// ─── Toggle row (shared by both inner tabs) ─────────────────────────────────

function OverrideBadge({ override }: { override?: PermissionOverride }) {
  if (!override) return null;
  return (
    <StatusBadge
      label={override.effect === "GRANT" ? "Granted" : "Denied"}
      tone={override.effect === "GRANT" ? "success" : "danger"}
    />
  );
}

function MenuRow({
  item,
  granted,
  override,
  disabled,
  onToggle,
}: {
  item: NavLeaf;
  granted: boolean;
  override?: PermissionOverride;
  disabled: boolean;
  onToggle: () => void;
}) {
  const Icon = item.icon;
  const others = menusForKey(item.permission).filter((label) => label !== item.label);
  return (
    <div className="flex items-center gap-3 px-3 py-2.5">
      <div
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-md",
          granted ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("text-sm font-medium", !granted && "text-muted-foreground")}>{item.label}</span>
          <OverrideBadge override={override} />
        </div>
        <p className="truncate text-xs text-muted-foreground">
          <span className="font-mono">{item.href}</span>
          <span className="mx-1.5 text-muted-foreground/50">·</span>
          <span className="font-mono">{item.permission}</span>
          {others.length ? <span> — also controls {others.join(", ")}</span> : null}
        </p>
      </div>
      <Switch
        checked={granted}
        onCheckedChange={onToggle}
        disabled={disabled}
        aria-label={`Show ${item.label} in the sidebar`}
      />
    </div>
  );
}

// ─── Permissions panel ──────────────────────────────────────────────────────

function UserPermissionsPanel({ userId }: { userId: string }) {
  const { data, isLoading } = useEffectivePermissions(userId);
  const createOverride = useCreatePermissionOverride(userId);
  const deleteOverride = useDeletePermissionOverride(userId);
  const [resetting, setResetting] = useState(false);
  const [search, setSearch] = useState("");
  const isMutating = createOverride.isPending || deleteOverride.isPending || resetting;

  const overrideByKey = useMemo(
    () => new Map((data?.overrides ?? []).map((o) => [o.permissionKey, o] as const)),
    [data?.overrides],
  );
  const effective = useMemo(() => new Set(data?.effectivePermissions ?? []), [data?.effectivePermissions]);

  const catalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return PERMISSION_CATALOG;
    return PERMISSION_CATALOG.map((g) => ({
      ...g,
      items: g.items.filter(
        (i) =>
          i.key.toLowerCase().includes(q) ||
          i.label.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q) ||
          g.group.toLowerCase().includes(q),
      ),
    })).filter((g) => g.items.length > 0);
  }, [search]);

  async function onToggle(permissionKey: string) {
    if (!data) return;
    const wantGranted = !effective.has(permissionKey);
    const isDefaultGranted = data.roleDefaults?.includes(permissionKey) ?? false;

    try {
      if (wantGranted === isDefaultGranted) {
        // Back to the role default — remove whatever override exists.
        if (overrideByKey.has(permissionKey)) {
          await deleteOverride.mutateAsync(permissionKey);
        }
      } else {
        await createOverride.mutateAsync({
          permissionKey,
          effect: wantGranted ? "GRANT" : "DENY",
          reason: "Toggled from Permissions Management",
        });
      }
      toast.success(wantGranted ? "Access enabled" : "Access removed");
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  async function onRemoveOverride(permissionKey: string) {
    try {
      await deleteOverride.mutateAsync(permissionKey);
      toast.success("Override removed — reverted to role default");
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  async function onReset() {
    if (!data) return;
    setResetting(true);
    try {
      for (const o of data.overrides ?? []) {
        await deleteOverride.mutateAsync(o.permissionKey);
      }
      toast.success("Access reset to role defaults");
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setResetting(false);
    }
  }

  if (isLoading || !data) {
    return (
      <Card>
        <CardContent className="py-6">
          <p className="text-sm text-muted-foreground">Loading permissions…</p>
        </CardContent>
      </Card>
    );
  }

  const roleLabel = ROLES[data.role]?.label ?? data.role;
  const overrideCount = data.overrides?.length ?? 0;

  return (
    <div className="min-w-0 space-y-4">
      <SelectedUserHeader userId={userId} perms={data} onReset={onReset} resetting={resetting} />

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">User overrides</CardTitle>
          <p className="text-sm text-muted-foreground">
            Grant or deny access beyond the {roleLabel} role default. Switching a menu item off hides it from this
            user’s sidebar and blocks the feature behind it.
          </p>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="menu">
            <TabsList className="max-w-full overflow-x-auto">
              <TabsTrigger value="menu">Sidebar menu</TabsTrigger>
              <TabsTrigger value="all">All permissions</TabsTrigger>
            </TabsList>

            <TabsContent value="menu" className="space-y-5 pt-3">
              {ALL_SECTIONS.map((section) => {
                const SectionIcon = section.icon;
                return (
                  <div key={section.id} className="space-y-1.5">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                      <SectionIcon className="size-3.5" />
                      {section.title}
                    </h3>
                    <div className="divide-y divide-border/60 rounded-lg bg-muted/30">
                      {section.entries.map((entry) =>
                        isGroup(entry) ? (
                          <div key={entry.id}>
                            <p className="px-3 pt-2.5 text-xs font-medium text-muted-foreground">{entry.label}</p>
                            {entry.children.map((child) => (
                              <MenuRow
                                key={child.href}
                                item={child}
                                granted={effective.has(child.permission)}
                                override={overrideByKey.get(child.permission)}
                                disabled={isMutating}
                                onToggle={() => onToggle(child.permission)}
                              />
                            ))}
                          </div>
                        ) : (
                          <MenuRow
                            key={entry.href}
                            item={entry}
                            granted={effective.has(entry.permission)}
                            override={overrideByKey.get(entry.permission)}
                            disabled={isMutating}
                            onToggle={() => onToggle(entry.permission)}
                          />
                        ),
                      )}
                    </div>
                  </div>
                );
              })}
            </TabsContent>

            <TabsContent value="all" className="space-y-5 pt-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search permissions…"
                  className="pl-8"
                  aria-label="Search permissions"
                />
              </div>
              {catalog.length === 0 ? (
                <p className="text-sm text-muted-foreground">No permissions match.</p>
              ) : (
                catalog.map((group) => (
                  <div key={group.group} className="space-y-1.5">
                    <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                      {group.group}
                    </h3>
                    <div className="divide-y divide-border/60 rounded-lg bg-muted/30">
                      {group.items.map((perm) => {
                        const granted = effective.has(perm.key);
                        const menus = menusForKey(perm.key);
                        return (
                          <div key={perm.key} className="flex items-center justify-between gap-4 px-3 py-2.5">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium">{perm.label}</span>
                                <OverrideBadge override={overrideByKey.get(perm.key)} />
                              </div>
                              <p className="text-xs text-muted-foreground">{perm.description}</p>
                              <p className="truncate text-[11px] text-muted-foreground/80">
                                <span className="font-mono">{perm.key}</span>
                                {menus.length ? <span> · Menu: {menus.join(", ")}</span> : null}
                              </p>
                            </div>
                            <Switch
                              checked={granted}
                              onCheckedChange={() => onToggle(perm.key)}
                              disabled={isMutating}
                              aria-label={perm.label}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {overrideCount > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Active overrides</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {data.overrides.map((override) => (
              <div
                key={override.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-muted/40 px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-mono text-xs font-medium">{override.permissionKey}</span>
                    <OverrideBadge override={override} />
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {override.reason || "No reason given"}
                    {override.expiresAt ? ` · expires ${new Date(override.expiresAt).toLocaleDateString()}` : ""}
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Remove override ${override.permissionKey}`}
                  disabled={isMutating}
                  onClick={() => onRemoveOverride(override.permissionKey)}
                >
                  <X className="size-4" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Free-form entry: any key (including ones not in the catalog) plus an optional expiry. */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Add an override</CardTitle>
        </CardHeader>
        <CardContent>
          <PermissionOverrideForm userId={userId} />
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Page ───────────────────────────────────────────────────────────────────

function UserAccessTab({ initialUserId }: { initialUserId: string | null }) {
  const [selectedUserId, setSelectedUserId] = useState<string | null>(initialUserId);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <UserList selectedUserId={selectedUserId} onSelect={setSelectedUserId} />
      {selectedUserId ? (
        <UserPermissionsPanel key={selectedUserId} userId={selectedUserId} />
      ) : (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-sm text-muted-foreground">Select a user to manage their access.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function PermissionsPage() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  // Lets the user-details page's "Manage permissions" link deep-link straight to that user.
  const initialUserId = searchParams.get("userId");
  const superAdmin = isSuperAdmin(user?.role);

  return (
    <div>
      <PageHeader
        title="Permissions Management"
        description="Choose what each user can see in the sidebar and do in the app, beyond their role default."
      />
      {superAdmin ? (
        <Tabs defaultValue="users">
          <TabsList className="max-w-full overflow-x-auto">
            <TabsTrigger value="users">User access</TabsTrigger>
            <TabsTrigger value="keys">Permission keys</TabsTrigger>
          </TabsList>
          <TabsContent value="users" className="pt-2">
            <UserAccessTab initialUserId={initialUserId} />
          </TabsContent>
          <TabsContent value="keys" className="pt-2">
            <PermissionMatrixTable />
          </TabsContent>
        </Tabs>
      ) : (
        <UserAccessTab initialUserId={initialUserId} />
      )}
    </div>
  );
}
