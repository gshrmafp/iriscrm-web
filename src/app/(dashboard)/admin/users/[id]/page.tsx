"use client";

import { use, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, CalendarDays, ExternalLink, Mail, MapPin, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, employeeStatusTone } from "@/components/status-badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/features/auth/AuthProvider";
import { HR_PERMISSIONS, useMyPermissions } from "@/features/auth/use-my-permissions";
import { useRegions, useUpdateUser, useUpdateUserStatus, useUser, useUserDirectory } from "@/features/identity/hooks";
import { ResetPasswordCard } from "@/features/identity/components/reset-password-card";
import { useEmployee } from "@/features/hrms/employees/hooks";
import { EmployeeAvatar } from "@/features/hrms/employees/components/employee-avatar";
import { EmployeeDetailsForm } from "@/features/hrms/employees/components/employee-edit-sheet";
import { StatutoryPanel } from "@/features/hrms/employees/components/statutory-panel";
import { FormActions, FormField, FormLayout, FormSection } from "@/features/hrms/employees/components/form-layout";
import { LIFECYCLE_LABELS } from "@/features/hrms/constants";
import { applyServerErrors, getApiErrorMessage } from "@/lib/api-client";
import { email, personName } from "@/lib/validation/fields";
import { fieldInput } from "@/lib/validation/input-props";
import { ROLES } from "@/lib/permissions";
import type { Role } from "@/types/entities";

const ROLE_OPTIONS = Object.keys(ROLES) as Role[];
const ROLE_ITEMS = Object.fromEntries(ROLE_OPTIONS.map((r) => [r, ROLES[r].label]));

const schema = z.object({
  name: personName(),
  email: email(),
  role: z.custom<Role>((val) => ROLE_OPTIONS.includes(val as Role), "Pick a role"),
  regionId: z.string().min(1, "Region is required"),
  reportingToId: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

function toForm(u: { name: string; email: string; role: Role; regionId: string; reportingToId?: string | null }): FormValues {
  return { name: u.name, email: u.email, role: u.role, regionId: u.regionId, reportingToId: u.reportingToId ?? undefined };
}

function Meta({ icon: Icon, children }: { icon: typeof Mail; children: React.ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <Icon className="size-3.5 shrink-0" />
      <span className="truncate">{children}</span>
    </span>
  );
}

export default function UserDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const { has } = useMyPermissions();
  const { data: user, isLoading } = useUser(id);
  const { data: regions = [] } = useRegions();
  const { data: directory = [] } = useUserDirectory();
  const updateUser = useUpdateUser(id);
  const updateStatus = useUpdateUserStatus();

  const canManageHr = has(HR_PERMISSIONS.EMPLOYEE_MANAGE);
  // Not every account has an HR record (e.g. the bootstrap Super Admin) —
  // the employee tabs only show when one exists.
  const { data: employee, isLoading: employeeLoading } = useEmployee(canManageHr && user ? user.id : "");

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors, isDirty },
  } = useForm<FormValues>({ resolver: zodResolver(schema), mode: "onTouched" });

  // Data arrives async, so populate (and re-populate after saves) here.
  useEffect(() => {
    if (user) reset(toForm(user));
  }, [user, reset]);

  // Keep the user's current region selectable even if it's been deactivated,
  // but don't offer other inactive regions.
  const currentRegionId = watch("regionId");
  const regionOptions: ComboboxOption[] = useMemo(
    () =>
      regions
        .filter((region) => region.active || region.id === currentRegionId)
        .map((region) => ({ value: region.id, label: region.name, description: region.code })),
    [regions, currentRegionId],
  );
  const managerOptions: ComboboxOption[] = useMemo(
    () => directory.filter((u) => u.id !== id).map((u) => ({ value: u.id, label: u.name, description: u.email })),
    [directory, id],
  );

  async function onSubmit(values: FormValues) {
    try {
      await updateUser.mutateAsync({ ...values, reportingToId: values.reportingToId || null });
      toast.success("Account updated");
    } catch (error) {
      toast.error(applyServerErrors(error, setError, ["name", "email", "role", "regionId", "reportingToId"]));
    }
  }

  async function onToggleStatus(next: boolean) {
    if (!user) return;
    try {
      await updateStatus.mutateAsync({ id: user.id, status: next ? "ACTIVE" : "INACTIVE" });
      toast.success(next ? "Login enabled" : "Login disabled");
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  if (isLoading || !user) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const isSelf = user.id === currentUser?.id;
  const isActive = user.status === "ACTIVE";
  const canResetPassword = currentUser?.role === "SUPER_ADMIN" && !isSelf;
  const regionName = regions.find((r) => r.id === user.regionId)?.name;
  const managerName = directory.find((u) => u.id === user.reportingToId)?.name;

  return (
    <div className="space-y-5">
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        All users
      </Link>

      {/* Identity header */}
      <Card>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <EmployeeAvatar name={user.name} size="lg" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-semibold tracking-tight">{user.name}</h1>
              <StatusBadge label={ROLES[user.role]?.label ?? user.role} tone="info" />
              {employee ? (
                <StatusBadge
                  label={LIFECYCLE_LABELS[employee.lifecycleStatus]}
                  tone={employeeStatusTone(employee.lifecycleStatus)}
                />
              ) : null}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
              <Meta icon={Mail}>{user.email}</Meta>
              <Meta icon={MapPin}>{regionName ?? "No region"}</Meta>
              <Meta icon={UserRound}>Reports to {managerName ?? "—"}</Meta>
              {user.createdAt ? (
                <Meta icon={CalendarDays}>
                  Added{" "}
                  {new Date(user.createdAt).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </Meta>
              ) : null}
              <span className="font-mono text-xs leading-5">{user.id}</span>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
            <label className="flex items-center gap-2.5 text-sm">
              <span className="text-muted-foreground">Login</span>
              <Switch
                checked={isActive}
                onCheckedChange={onToggleStatus}
                disabled={updateStatus.isPending || isSelf}
                aria-label={isActive ? "Disable login" : "Enable login"}
              />
              <span className={isActive ? "font-medium text-success" : "font-medium text-muted-foreground"}>
                {isActive ? "Active" : "Disabled"}
              </span>
            </label>
            <div className="flex flex-wrap gap-2">
              {employee ? (
                <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`/hr/employees/${user.id}`} />}>
                  <ExternalLink className="size-3.5" />
                  HR profile
                </Button>
              ) : null}
              <Button variant="outline" size="sm" onClick={() => router.push(`/admin/permissions?userId=${user.id}`)}>
                <ShieldCheck className="size-3.5" />
                Permissions
              </Button>
            </div>
          </div>
        </CardContent>
        {isSelf ? (
          <p className="px-6 pb-4 text-xs text-muted-foreground">You can&apos;t disable your own login.</p>
        ) : null}
      </Card>

      <Tabs defaultValue="account">
        <TabsList className="max-w-full overflow-x-auto">
          <TabsTrigger value="account">Account</TabsTrigger>
          {employee ? <TabsTrigger value="employee">Employment & personal</TabsTrigger> : null}
          {employee ? <TabsTrigger value="statutory">Bank & statutory</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="account" className="mt-4 space-y-5">
          <Card>
            <CardContent>
              <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <FormLayout layout="page">
                  <FormSection title="Account" description="Name and sign-in email. The email is their login.">
                    <FormField label="Full name" htmlFor="name" error={errors.name?.message}>
                      <Input id="name" {...fieldInput("personName", register("name"))} autoComplete="off" />
                    </FormField>
                    <FormField label="Work email" htmlFor="email" error={errors.email?.message}>
                      <Input id="email" {...fieldInput("email", register("email"))} autoComplete="off" />
                    </FormField>
                  </FormSection>
                  <FormSection
                    title="Access"
                    description="Role sets default permissions; region limits what data they see."
                  >
                    <FormField label="Role" error={errors.role?.message}>
                      <Select
                        items={ROLE_ITEMS}
                        value={watch("role") ?? user.role}
                        onValueChange={(value) => setValue("role", value as Role, { shouldDirty: true })}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLE_OPTIONS.map((role) => (
                            <SelectItem key={role} value={role}>
                              {ROLES[role].label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormField>
                    <FormField label="Region / branch" error={errors.regionId?.message}>
                      <Combobox
                        items={regionOptions}
                        value={watch("regionId") || null}
                        onValueChange={(value) =>
                          setValue("regionId", value ?? "", { shouldValidate: true, shouldDirty: true })
                        }
                        placeholder="Search a region…"
                        emptyMessage="No regions found."
                      />
                    </FormField>
                  </FormSection>
                  <FormSection title="Reporting" description="Their manager approves leave and sees their work.">
                    <FormField label="Reports to" optional className="sm:col-span-2">
                      <Combobox
                        items={managerOptions}
                        value={watch("reportingToId") || null}
                        onValueChange={(value) => setValue("reportingToId", value ?? undefined, { shouldDirty: true })}
                        placeholder="Search by name or email…"
                        emptyMessage="No people found."
                      />
                    </FormField>
                  </FormSection>
                </FormLayout>
                <FormActions dirty={isDirty}>
                  {isDirty ? (
                    <Button type="button" variant="ghost" onClick={() => reset(toForm(user))}>
                      Discard
                    </Button>
                  ) : null}
                  <Button type="submit" disabled={updateUser.isPending || !isDirty}>
                    {updateUser.isPending ? "Saving…" : "Save changes"}
                  </Button>
                </FormActions>
              </form>
            </CardContent>
          </Card>
          {canResetPassword ? <ResetPasswordCard userId={user.id} userName={user.name} /> : null}
          {canManageHr && !employeeLoading && !employee ? (
            <p className="text-sm text-muted-foreground">
              This account has no HR employee record, so employment and personal details aren&apos;t available.
            </p>
          ) : null}
        </TabsContent>

        {employee ? (
          <TabsContent value="employee" className="mt-4">
            <Card>
              <CardContent>
                <EmployeeDetailsForm employee={employee} mode="hr" layout="page" showAssignment={false} />
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}

        {employee ? (
          <TabsContent value="statutory" className="mt-4">
            <StatutoryPanel employeeId={employee.userId} canManage={canManageHr} />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}
