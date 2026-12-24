"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Lock, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetClose, SheetContent, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useEmployeeStatutory, useUpsertEmployeeStatutory } from "@/features/hrms/employees/hooks";
import { Field, FieldGrid } from "@/features/hrms/employees/components/profile-fields";
import { applyServerErrors } from "@/lib/api-client";
import { aadhaar, bankAccount, esic, ifsc, pan, pf, text, uan } from "@/lib/validation/fields";
import { fieldInput } from "@/lib/validation/input-props";
import type { FieldKind } from "@/lib/validation/patterns";

// Every field is optional: blank means "keep the current value".
const schema = z.object({
  bankName: text(120),
  bankAccount: bankAccount({ optional: true }),
  ifsc: ifsc({ optional: true }),
  pan: pan({ optional: true }),
  aadhaar: aadhaar({ optional: true }),
  uan: uan({ optional: true }),
  pfNumber: pf({ optional: true }),
  esiNumber: esic({ optional: true }),
});
type Values = z.infer<typeof schema>;

const EMPTY: Values = { bankName: "", bankAccount: "", ifsc: "", pan: "", aadhaar: "", uan: "", pfNumber: "", esiNumber: "" };

// The form never shows stored values back (they may be masked); fields left
// blank are not sent, so only what HR types is changed.
function StatutoryEditSheet({ employeeId }: { employeeId: string }) {
  const [open, setOpen] = useState(false);
  const upsert = useUpsertEmployeeStatutory(employeeId);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: EMPTY, mode: "onTouched" });

  useEffect(() => {
    if (open) reset(EMPTY);
  }, [open, reset]);

  async function onSubmit(values: Values) {
    const payload = Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim() !== "").map(([k, v]) => [k, v.trim()]));
    if (Object.keys(payload).length === 0) {
      toast.error("Enter at least one value to update");
      return;
    }
    try {
      await upsert.mutateAsync(payload);
      toast.success("Bank & statutory details saved");
      setOpen(false);
    } catch (error) {
      toast.error(applyServerErrors(error, setError, Object.keys(EMPTY)));
    }
  }

  const field = (name: keyof Values, label: string, placeholder?: string, kind?: FieldKind) => (
    <FormField label={label} htmlFor={name} error={errors[name]?.message}>
      <Input
        id={name}
        placeholder={placeholder}
        autoComplete="off"
        {...(kind ? fieldInput(kind, register(name)) : register(name))}
      />
    </FormField>
  );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="outline" size="sm" />}>
        <Pencil className="size-3.5" /> Update
      </SheetTrigger>
      <SheetContent className="overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Update bank & statutory details</SheetTitle>
        </SheetHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 px-4">
          <p className="text-xs text-muted-foreground">
            Only fill in what you want to change — blank fields keep their current value. Values are stored encrypted.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("bankName", "Bank name")}
            {field("ifsc", "IFSC", "HDFC0001234", "ifsc")}
            {field("bankAccount", "Account number", "9–18 digits", "bankAccount")}
            {field("pan", "PAN", "ABCDE1234F", "pan")}
            {field("aadhaar", "Aadhaar", "12 digits", "aadhaar")}
            {field("uan", "UAN", "12 digits", "uan")}
            {field("pfNumber", "PF number", "MH/BAN/0012345/000/0012345", "pf")}
            {field("esiNumber", "ESI number", "17 digits", "esic")}
          </div>
          <SheetFooter className="px-0">
            <Button type="submit" disabled={upsert.isPending}>
              {upsert.isPending ? "Saving…" : "Save"}
            </Button>
            <SheetClose render={<Button type="button" variant="outline" />}>Cancel</SheetClose>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export function StatutoryPanel({ employeeId, canManage }: { employeeId: string; canManage: boolean }) {
  const { data, isLoading, isError } = useEmployeeStatutory(employeeId);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Bank & statutory</CardTitle>
        {canManage ? (
          <CardAction>
            <StatutoryEditSheet employeeId={employeeId} />
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : isError || !data ? (
          <p className="text-sm text-muted-foreground">You don&apos;t have access to these details.</p>
        ) : (
          <>
            {data.masked ? (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="size-3.5" /> Sensitive numbers are partly hidden.
              </p>
            ) : null}
            <FieldGrid>
              <Field label="Bank" value={data.bankName} />
              <Field label="IFSC" value={data.ifsc} />
              <Field label="Account number" value={data.bankAccount} />
              <Field label="PAN" value={data.pan} />
              <Field label="Aadhaar" value={data.aadhaar} />
              <Field label="UAN" value={data.uan} />
              <Field label="PF number" value={data.pfNumber} />
              <Field label="ESI number" value={data.esiNumber} />
            </FieldGrid>
          </>
        )}
      </CardContent>
    </Card>
  );
}
