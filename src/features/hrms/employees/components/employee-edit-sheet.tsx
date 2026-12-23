"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useHrDepartments } from "@/features/hrms/organization/hooks";
import { useRegions, useUserDirectory } from "@/features/identity/hooks";
import { useAuth } from "@/features/auth/AuthProvider";
import { useDesignations, useUpdateEmployee, useUpdateMyEmployee } from "@/features/hrms/employees/hooks";
import { EMPLOYMENT_TYPE_LABELS, GENDER_LABELS, LIFECYCLE_LABELS, toDateInput } from "@/features/hrms/constants";
import { NativeSelect } from "@/features/hrms/employees/components/profile-fields";
import { FormActions, FormField, FormLayout, FormSection } from "@/features/hrms/employees/components/form-layout";
import { getApiErrorMessage } from "@/lib/api-client";
import type { Employee } from "@/types/entities";

type Values = {
  phone: string;
  personalEmail: string;
  currentAddress: string;
  permanentAddress: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRel: string;
  dateOfBirth: string;
  gender: string;
  designationId: string;
  departmentId: string;
  reportingToId: string;
  regionId: string;
  employmentType: string;
  lifecycleStatus: string;
  joiningDate: string;
  probationStartsOn: string;
  probationEndsOn: string;
  confirmedOn: string;
  noticePeriodDays: string;
  exitDate: string;
  workLocation: string;
  effectiveDate: string;
  note: string;
};

function defaults(employee: Employee): Values {
  return {
    phone: employee.phone ?? "",
    personalEmail: employee.personalEmail ?? "",
    currentAddress: employee.currentAddress ?? "",
    permanentAddress: employee.permanentAddress ?? "",
    emergencyContactName: employee.emergencyContactName ?? "",
    emergencyContactPhone: employee.emergencyContactPhone ?? "",
    emergencyContactRel: employee.emergencyContactRel ?? "",
    dateOfBirth: toDateInput(employee.dateOfBirth),
    gender: employee.gender ?? "",
    designationId: employee.designationId ?? "",
    departmentId: employee.departmentId ?? "",
    reportingToId: employee.user.reportingTo?.id ?? "",
    regionId: employee.user.regionId,
    employmentType: employee.employmentType,
    lifecycleStatus: employee.lifecycleStatus,
    joiningDate: toDateInput(employee.joiningDate),
    probationStartsOn: toDateInput(employee.probationStartsOn),
    probationEndsOn: toDateInput(employee.probationEndsOn),
    confirmedOn: toDateInput(employee.confirmedOn),
    noticePeriodDays: employee.noticePeriodDays?.toString() ?? "",
    exitDate: toDateInput(employee.exitDate),
    workLocation: employee.workLocation ?? "",
    effectiveDate: "",
    note: "",
  };
}

// Blank inputs mean "cleared" (null), not "unchanged" — the form always
// sends the full set of fields it shows.
const orNull = (value: string) => (value.trim() === "" ? null : value.trim());

const PHONE = { value: /^\+?[\d\s-]{7,18}$/, message: "Enter a valid phone number" };
const EMAIL = { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email" };
const labelOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

function ContactSections({ form }: { form: UseFormReturn<Values> }) {
  const {
    register,
    formState: { errors },
  } = form;
  return (
    <>
      <FormSection title="Contact" description="How the company reaches them outside work email.">
        <FormField label="Mobile number" htmlFor="phone" error={errors.phone?.message}>
          <Input id="phone" inputMode="tel" placeholder="98100 00000" {...register("phone", { pattern: PHONE })} />
        </FormField>
        <FormField label="Personal email" htmlFor="personalEmail" error={errors.personalEmail?.message}>
          <Input
            id="personalEmail"
            type="email"
            placeholder="name@example.com"
            {...register("personalEmail", { pattern: EMAIL })}
          />
        </FormField>
        <FormField label="Current address" htmlFor="currentAddress" className="sm:col-span-2">
          <Textarea id="currentAddress" rows={2} className="min-h-16 resize-none" {...register("currentAddress")} />
        </FormField>
        <FormField label="Permanent address" htmlFor="permanentAddress" className="sm:col-span-2">
          <Textarea id="permanentAddress" rows={2} className="min-h-16 resize-none" {...register("permanentAddress")} />
        </FormField>
      </FormSection>

      <FormSection title="Emergency contact" description="Who to call if something happens at work.">
        <FormField label="Name" htmlFor="emergencyContactName" className="sm:col-span-2">
          <Input id="emergencyContactName" placeholder="Full name" {...register("emergencyContactName")} />
        </FormField>
        <FormField label="Phone" htmlFor="emergencyContactPhone" error={errors.emergencyContactPhone?.message}>
          <Input
            id="emergencyContactPhone"
            inputMode="tel"
            {...register("emergencyContactPhone", { pattern: PHONE })}
          />
        </FormField>
        <FormField label="Relationship" htmlFor="emergencyContactRel">
          <Input id="emergencyContactRel" placeholder="e.g. Spouse, Parent" {...register("emergencyContactRel")} />
        </FormField>
      </FormSection>
    </>
  );
}

/**
 * Edit form for an employee record.
 *  - mode "self": the employee's own contact + emergency details (PATCH /hrms/employees/me)
 *  - mode "hr":   everything HR can change (PATCH /hrms/employees/:id)
 * `showAssignment` hides manager + branch when the caller edits those elsewhere
 * (the admin Users page has them on the Account tab).
 */
export function EmployeeDetailsForm({
  employee,
  mode,
  layout,
  showAssignment = true,
  onSaved,
  onCancel,
}: {
  employee: Employee;
  mode: "self" | "hr";
  layout: "page" | "sheet";
  showAssignment?: boolean;
  onSaved?: () => void;
  onCancel?: () => void;
}) {
  const updateHr = useUpdateEmployee(employee.userId);
  const updateSelf = useUpdateMyEmployee();
  const pending = updateHr.isPending || updateSelf.isPending;
  const { data: designations = [] } = useDesignations();
  const { data: departments = [] } = useHrDepartments(true);
  const { data: directory = [] } = useUserDirectory();
  const { data: regions = [] } = useRegions();
  const { user } = useAuth();
  // Branch transfers are Super Admin only (the API enforces the same rule).
  const canTransfer = user?.role === "SUPER_ADMIN";

  const form = useForm<Values>({ defaultValues: defaults(employee) });
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = form;

  // Re-sync when the record changes underneath (e.g. after a save elsewhere).
  useEffect(() => {
    reset(defaults(employee));
  }, [employee, reset]);

  const managerOptions: ComboboxOption[] = useMemo(
    () =>
      directory
        .filter((u) => u.id !== employee.userId)
        .map((u) => ({ value: u.id, label: u.name, description: u.email })),
    [directory, employee.userId],
  );

  const values = watch();
  const set = (field: keyof Values) => (value: string) => setValue(field, value, { shouldDirty: true });
  const trackedChange =
    values.lifecycleStatus !== employee.lifecycleStatus ||
    values.departmentId !== (employee.departmentId ?? "") ||
    values.designationId !== (employee.designationId ?? "") ||
    values.reportingToId !== (employee.user.reportingTo?.id ?? "") ||
    values.regionId !== employee.user.regionId;

  async function onSubmit(v: Values) {
    const contact = {
      phone: orNull(v.phone),
      personalEmail: orNull(v.personalEmail),
      currentAddress: orNull(v.currentAddress),
      permanentAddress: orNull(v.permanentAddress),
      emergencyContactName: orNull(v.emergencyContactName),
      emergencyContactPhone: orNull(v.emergencyContactPhone),
      emergencyContactRel: orNull(v.emergencyContactRel),
    };
    try {
      if (mode === "self") {
        await updateSelf.mutateAsync(contact);
        toast.success("Contact details updated");
      } else {
        await updateHr.mutateAsync({
          ...contact,
          dateOfBirth: orNull(v.dateOfBirth),
          gender: (orNull(v.gender) as Employee["gender"]) ?? null,
          designationId: orNull(v.designationId),
          departmentId: orNull(v.departmentId),
          ...(showAssignment ? { reportingToId: orNull(v.reportingToId) } : {}),
          ...(showAssignment && canTransfer && v.regionId !== employee.user.regionId ? { regionId: v.regionId } : {}),
          employmentType: v.employmentType as Employee["employmentType"],
          lifecycleStatus: v.lifecycleStatus as Employee["lifecycleStatus"],
          joiningDate: orNull(v.joiningDate),
          probationStartsOn: orNull(v.probationStartsOn),
          probationEndsOn: orNull(v.probationEndsOn),
          confirmedOn: orNull(v.confirmedOn),
          noticePeriodDays: v.noticePeriodDays.trim() === "" ? null : Number(v.noticePeriodDays),
          exitDate: orNull(v.exitDate),
          workLocation: orNull(v.workLocation),
          ...(v.effectiveDate ? { effectiveDate: v.effectiveDate } : {}),
          ...(v.note.trim() ? { note: v.note.trim() } : {}),
        });
        toast.success(`${employee.user.name} updated`);
      }
      onSaved?.();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-1 flex-col" noValidate>
      <FormLayout layout={layout}>
        {mode === "hr" ? (
          <>
            <FormSection title="Role & team" description="Where they sit in the organisation.">
              <FormField label="Designation" htmlFor="designationId">
                <NativeSelect
                  id="designationId"
                  value={values.designationId}
                  onChange={set("designationId")}
                  placeholder="Not set"
                  options={designations
                    .filter((d) => d.active || d.id === employee.designationId)
                    .map((d) => ({ value: d.id, label: d.name }))}
                />
              </FormField>
              <FormField label="Department" htmlFor="departmentId">
                <NativeSelect
                  id="departmentId"
                  value={values.departmentId}
                  onChange={set("departmentId")}
                  placeholder="Not set"
                  options={departments
                    .filter((d) => d.active || d.id === employee.departmentId)
                    .map((d) => ({ value: d.id, label: d.name }))}
                />
              </FormField>
              {showAssignment ? (
                <FormField label="Reporting manager" className="sm:col-span-2">
                  <Combobox
                    items={managerOptions}
                    value={values.reportingToId || null}
                    onValueChange={(v) => setValue("reportingToId", v ?? "", { shouldDirty: true })}
                    placeholder="Search by name or email…"
                    emptyMessage="No people found."
                  />
                </FormField>
              ) : null}
              {showAssignment && canTransfer ? (
                <FormField
                  label="Branch"
                  htmlFor="regionId"
                  className="sm:col-span-2"
                  hint={
                    values.regionId !== employee.user.regionId
                      ? "Transferring moves them out of the current branch HR's view. Check their reporting manager too."
                      : undefined
                  }
                >
                  <NativeSelect
                    id="regionId"
                    value={values.regionId}
                    onChange={set("regionId")}
                    options={regions
                      .filter((r) => r.active || r.id === employee.user.regionId)
                      .map((r) => ({ value: r.id, label: r.name }))}
                  />
                </FormField>
              ) : null}
              <FormField label="Work location" htmlFor="workLocation" optional className="sm:col-span-2">
                <Input id="workLocation" placeholder="e.g. Gurugram HQ, 4th floor" {...register("workLocation")} />
              </FormField>
            </FormSection>

            <FormSection title="Employment" description="Contract, status and key dates.">
              <FormField label="Employment type" htmlFor="employmentType">
                <NativeSelect
                  id="employmentType"
                  value={values.employmentType}
                  onChange={set("employmentType")}
                  options={labelOptions(EMPLOYMENT_TYPE_LABELS)}
                />
              </FormField>
              <FormField
                label="Status"
                htmlFor="lifecycleStatus"
                hint={
                  values.lifecycleStatus === "EXITED" && employee.lifecycleStatus !== "EXITED"
                    ? "Marking as Exited also disables their login."
                    : undefined
                }
              >
                <NativeSelect
                  id="lifecycleStatus"
                  value={values.lifecycleStatus}
                  onChange={set("lifecycleStatus")}
                  options={labelOptions(LIFECYCLE_LABELS)}
                />
              </FormField>
              <FormField label="Date of joining" htmlFor="joiningDate">
                <Input id="joiningDate" type="date" {...register("joiningDate")} />
              </FormField>
              <FormField label="Notice period (days)" htmlFor="noticePeriodDays" error={errors.noticePeriodDays?.message}>
                <Input
                  id="noticePeriodDays"
                  type="number"
                  min={0}
                  max={365}
                  {...register("noticePeriodDays", {
                    validate: (v) =>
                      v === "" || (Number(v) >= 0 && Number(v) <= 365) || "Enter 0–365 days",
                  })}
                />
              </FormField>
              <FormField label="Probation starts" htmlFor="probationStartsOn">
                <Input id="probationStartsOn" type="date" {...register("probationStartsOn")} />
              </FormField>
              <FormField label="Probation ends" htmlFor="probationEndsOn" error={errors.probationEndsOn?.message}>
                <Input
                  id="probationEndsOn"
                  type="date"
                  {...register("probationEndsOn", {
                    validate: (v, all) =>
                      !v || !all.probationStartsOn || v >= all.probationStartsOn || "Must be after probation start",
                  })}
                />
              </FormField>
              <FormField label="Confirmed on" htmlFor="confirmedOn">
                <Input id="confirmedOn" type="date" {...register("confirmedOn")} />
              </FormField>
              <FormField label="Exit date" htmlFor="exitDate" optional>
                <Input id="exitDate" type="date" {...register("exitDate")} />
              </FormField>

              {trackedChange ? (
                <div className="grid gap-4 rounded-md bg-info-subtle p-3 sm:col-span-2 sm:grid-cols-2">
                  <p className="text-xs text-info sm:col-span-2">
                    Status, department, designation, manager and branch changes are saved to the employment history.
                  </p>
                  <FormField label="Effective from" htmlFor="effectiveDate" optional>
                    <Input id="effectiveDate" type="date" {...register("effectiveDate")} />
                  </FormField>
                  <FormField label="Note" htmlFor="note" optional>
                    <Input id="note" placeholder="Reason for the change" {...register("note")} />
                  </FormField>
                </div>
              ) : null}
            </FormSection>

            <FormSection title="Personal" description="Used for HR records and birthday reminders.">
              <FormField label="Date of birth" htmlFor="dateOfBirth">
                <Input id="dateOfBirth" type="date" {...register("dateOfBirth")} />
              </FormField>
              <FormField label="Gender" htmlFor="gender">
                <NativeSelect
                  id="gender"
                  value={values.gender}
                  onChange={set("gender")}
                  placeholder="Not set"
                  options={labelOptions(GENDER_LABELS)}
                />
              </FormField>
            </FormSection>
          </>
        ) : null}

        <ContactSections form={form} />
      </FormLayout>

      <FormActions sticky={layout === "sheet"} dirty={isDirty}>
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        ) : isDirty ? (
          <Button type="button" variant="ghost" onClick={() => reset(defaults(employee))}>
            Discard
          </Button>
        ) : null}
        <Button type="submit" disabled={pending || !isDirty}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </FormActions>
    </form>
  );
}

function EditSheet({
  title,
  description,
  trigger,
  wide,
  children,
}: {
  title: string;
  description: string;
  trigger: React.ReactNode;
  wide?: boolean;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="outline" size="sm" />}>{trigger}</SheetTrigger>
      <SheetContent className={wide ? "gap-0 overflow-y-auto sm:max-w-2xl" : "gap-0 overflow-y-auto sm:max-w-lg"}>
        <SheetHeader className="border-b px-5 py-4 pr-12">
          <SheetTitle className="text-base">{title}</SheetTitle>
          <SheetDescription className="text-xs">{description}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col px-5 pt-5">{open ? children(() => setOpen(false)) : null}</div>
      </SheetContent>
    </Sheet>
  );
}

// Employee's own contact details.
export function ContactEditSheet({ employee }: { employee: Employee }) {
  return (
    <EditSheet
      title="Edit contact details"
      description="Your phone, addresses and emergency contact."
      trigger={
        <>
          <Pencil className="size-3.5" /> Edit contact details
        </>
      }
    >
      {(close) => <EmployeeDetailsForm employee={employee} mode="self" layout="sheet" onSaved={close} onCancel={close} />}
    </EditSheet>
  );
}

// HR edit of personal + employment details.
export function EmployeeEditSheet({ employee }: { employee: Employee }) {
  return (
    <EditSheet
      wide
      title={`Edit ${employee.user.name}`}
      description="Employment, personal and contact details."
      trigger={
        <>
          <Pencil className="size-3.5" /> Edit
        </>
      }
    >
      {(close) => <EmployeeDetailsForm employee={employee} mode="hr" layout="sheet" onSaved={close} onCancel={close} />}
    </EditSheet>
  );
}
