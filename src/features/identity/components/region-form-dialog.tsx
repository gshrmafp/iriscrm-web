"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useCreateRegion } from "@/features/identity/hooks";
import { applyServerErrors } from "@/lib/api-client";
import { text } from "@/lib/validation/fields";

// Same rules as the API: code is 2–10 letters/digits (stored upper case).
const schema = z.object({
  code: z.string().trim().regex(/^[A-Za-z0-9]{2,10}$/, "Use 2–10 letters or digits"),
  name: text(80, 2),
});
type FormValues = z.infer<typeof schema>;

export function RegionFormDialog() {
  const [open, setOpen] = useState(false);
  const createRegion = useCreateRegion();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { code: "", name: "" } });

  async function onSubmit(values: FormValues) {
    try {
      await createRegion.mutateAsync({ code: values.code.trim().toUpperCase(), name: values.name.trim() });
      toast.success("Region created");
      reset();
      setOpen(false);
    } catch (error) {
      toast.error(applyServerErrors(error, setError, ["code", "name"]));
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus className="size-4" /> New region
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create region</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField label="Code" htmlFor="code" error={errors.code?.message} hint="2–10 letters or digits, e.g. GGN">
            <Input
              id="code"
              placeholder="GGN"
              maxLength={10}
              autoComplete="off"
              className="uppercase"
              {...register("code", {
                onChange: (e) => {
                  e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
                },
              })}
            />
          </FormField>
          <FormField label="Name" htmlFor="name" error={errors.name?.message}>
            <Input id="name" placeholder="Gurugram" maxLength={80} {...register("name")} />
          </FormField>
          <DialogFooter>
            <Button type="submit" disabled={createRegion.isPending}>
              {createRegion.isPending ? "Saving…" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
