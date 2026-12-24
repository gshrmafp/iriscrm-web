"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  useCreateCatalogItem,
  useUpdateCatalogItem,
} from "@/features/catalog/hooks";
import { applyServerErrors } from "@/lib/api-client";
import { amountNumber, text } from "@/lib/validation/fields";
import type { CatalogItem } from "@/types/entities";

const schema = z.object({
  code: text(40, 1),
  name: text(120, 2),
  category: text(60, 1),
  unit: text(20, 1),
  basePrice: amountNumber(),
  taxClass: text(20, 1),
});

type FormValues = z.infer<typeof schema>;

export function CatalogItemFormSheet({ item }: { item?: CatalogItem }) {
  const [open, setOpen] = useState(false);
  const createItem = useCreateCatalogItem();
  const updateItem = useUpdateCatalogItem(item?.id ?? "");
  const isEditing = !!item;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: item
      ? { ...item, basePrice: Number(item.basePrice) }
      : {
          code: "",
          name: "",
          category: "",
          unit: "",
          basePrice: 0,
          taxClass: "GST18",
        },
  });

  useEffect(() => {
    if (item) reset({ ...item, basePrice: Number(item.basePrice) });
  }, [item, reset]);

  async function onSubmit(values: FormValues) {
    try {
      if (isEditing) {
        await updateItem.mutateAsync(values);
        toast.success("Catalog item updated");
      } else {
        await createItem.mutateAsync(values);
        toast.success("Catalog item created");
        reset();
      }
      setOpen(false);
    } catch (error) {
      toast.error(applyServerErrors(error, setError, Object.keys(schema.shape)));
    }
  }

  const isPending = createItem.isPending || updateItem.isPending;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant={isEditing ? "outline" : "default"}
            size={isEditing ? "sm" : "default"}
          />
        }
      >
        {isEditing ? (
          "Edit"
        ) : (
          <>
            <Plus className="size-4" /> New item
          </>
        )}
      </SheetTrigger>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>
            {isEditing ? "Edit catalog item" : "Create catalog item"}
          </SheetTitle>
        </SheetHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 px-4">
          <div className="space-y-2">
            <Label htmlFor="code">Code</Label>
            <Input id="code" disabled={isEditing} maxLength={40} aria-invalid={!!errors.code || undefined} {...register("code")} />
            {errors.code ? (
              <p className="text-sm text-destructive">{errors.code.message}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" maxLength={120} aria-invalid={!!errors.name || undefined} {...register("name")} />
            {errors.name ? (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <Input id="category" maxLength={60} aria-invalid={!!errors.category || undefined} {...register("category")} />
            {errors.category ? <p className="text-sm text-destructive">{errors.category.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="unit">Unit</Label>
            <Input id="unit" placeholder="pcs" maxLength={20} aria-invalid={!!errors.unit || undefined} {...register("unit")} />
            {errors.unit ? <p className="text-sm text-destructive">{errors.unit.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="basePrice">Base price (₹)</Label>
            <Input
              id="basePrice"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              aria-invalid={!!errors.basePrice || undefined}
              {...register("basePrice", { valueAsNumber: true })}
            />
            {errors.basePrice ? <p className="text-sm text-destructive">{errors.basePrice.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="taxClass">Tax class</Label>
            <Input id="taxClass" placeholder="GST18" maxLength={20} aria-invalid={!!errors.taxClass || undefined} {...register("taxClass")} />
            {errors.taxClass ? <p className="text-sm text-destructive">{errors.taxClass.message}</p> : null}
          </div>
          <SheetFooter className="px-0">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save"}
            </Button>
            <SheetClose render={<Button type="button" variant="outline" />}>
              Cancel
            </SheetClose>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
