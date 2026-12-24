"use client";

import { useMemo, useState, type ChangeEvent } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  useCreateQuotation,
  useReviseQuotation,
} from "@/features/quotations/hooks";
import { useAllCatalogItems } from "@/features/catalog/hooks";
import { applyServerErrors } from "@/lib/api-client";
import { amountNumber, text } from "@/lib/validation/fields";
import { MESSAGES } from "@/lib/validation/patterns";
import type { QuotationLineInput } from "@/features/quotations/api";

const lineSchema = z
  .object({
    catalogItemId: z.string().optional(),
    description: text(300, 1),
    qty: z.number({ error: "Enter a quantity" }).int("Whole numbers only").min(1, "At least 1").max(99_999_999, "Too large"),
    unitPrice: amountNumber({ allowZero: true }),
    discount: amountNumber({ allowZero: true }),
    taxRatePct: z.number({ error: MESSAGES.percent }).min(0, MESSAGES.percent).max(100, MESSAGES.percent),
  })
  .superRefine((line, ctx) => {
    if (line.discount > line.qty * line.unitPrice) {
      ctx.addIssue({ code: "custom", path: ["discount"], message: "Discount can't exceed the line amount" });
    }
  });
const schema = z.object({
  validTill: z.string().refine((v) => !v || new Date(v) >= new Date(new Date().toDateString()), MESSAGES.futureDate),
  lines: z.array(lineSchema).min(1, "Add at least one line"),
});
type FormValues = { validTill: string; lines: QuotationLineInput[] };
type LineField = "description" | "qty" | "unitPrice" | "discount" | "taxRatePct";

function computeTotals(lines: QuotationLineInput[]) {
  return lines.reduce(
    (acc, line) => {
      const gross = (line.qty || 0) * (line.unitPrice || 0);
      const afterDiscount = gross - (line.discount || 0);
      const tax = afterDiscount * ((line.taxRatePct || 0) / 100);
      acc.subtotal += gross;
      acc.discount += line.discount || 0;
      acc.tax += tax;
      acc.total += afterDiscount + tax;
      return acc;
    },
    { subtotal: 0, discount: 0, tax: 0, total: 0 },
  );
}

const EMPTY_LINE: QuotationLineInput = {
  description: "",
  qty: 1,
  unitPrice: 0,
  discount: 0,
  taxRatePct: 18,
};

export function QuotationBuilderDialog({
  opportunityId,
  revising,
}: {
  opportunityId: string;
  revising?: { id: string };
}) {
  const [open, setOpen] = useState(false);
  const createQuotation = useCreateQuotation(opportunityId);
  const reviseQuotation = useReviseQuotation(opportunityId);
  const { data: catalogItems } = useAllCatalogItems();

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as never,
    defaultValues: { validTill: "", lines: [EMPTY_LINE] },
  });
  const lineError = (index: number, key: LineField) => {
    const message = errors.lines?.[index]?.[key]?.message;
    return message ? <p className="mt-0.5 text-[11px] leading-4 text-destructive">{message}</p> : null;
  };

  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const lines = watch("lines");
  const totals = computeTotals(lines ?? []);
  const isPending = createQuotation.isPending || reviseQuotation.isPending;

  const catalogItemOptions: ComboboxOption[] = useMemo(
    () =>
      (catalogItems ?? []).map((item) => ({
        value: item.id,
        label: item.name,
        description: `${item.code} · ₹${Number(item.basePrice).toLocaleString("en-IN")}`,
      })),
    [catalogItems],
  );

  async function onSubmit(values: FormValues) {
    const payload = {
      validTill: values.validTill
        ? new Date(values.validTill).toISOString()
        : undefined,
      lines: values.lines,
    };
    try {
      if (revising) {
        await reviseQuotation.mutateAsync({ id: revising.id, payload });
        toast.success("New quotation version created");
      } else {
        await createQuotation.mutateAsync({ opportunityId, ...payload });
        toast.success("Draft quotation created");
      }
      setOpen(false);
    } catch (error) {
      const names = ["validTill", "lines"];
      values.lines.forEach((_, i) =>
        (["description", "qty", "unitPrice", "discount", "taxRatePct"] as const).forEach((k) => names.push(`lines.${i}.${k}`)),
      );
      toast.error(applyServerErrors(error, setError, names));
    }
  }

  function onCatalogItemSelect(index: number, catalogItemId: string | null) {
    setValue(`lines.${index}.catalogItemId`, catalogItemId ?? undefined);
    const item = catalogItemId ? catalogItems?.find((i) => i.id === catalogItemId) : undefined;
    if (item) {
      setValue(`lines.${index}.description`, item.name);
      setValue(`lines.${index}.unitPrice`, Number(item.basePrice));
    }
  }

  function onQtyChange(index: number, event: ChangeEvent<HTMLInputElement>) {
    const rounded = Math.max(1, Math.round(Number(event.target.value) || 0));
    setValue(`lines.${index}.qty`, rounded, { shouldValidate: true });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant={revising ? "outline" : "default"} />}>
        {revising ? "Revise" : "New quotation"}
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {revising ? "Revise quotation" : "Create draft quotation"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="validTill">Valid till</Label>
            <Input
              id="validTill"
              type="date"
              min={new Date().toISOString().slice(0, 10)}
              aria-invalid={!!errors.validTill || undefined}
              {...register("validTill")}
            />
            {errors.validTill ? <p className="text-xs text-destructive">{errors.validTill.message}</p> : null}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Line items</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => append(EMPTY_LINE)}
              >
                <Plus className="size-3.5" /> Add line
              </Button>
            </div>
            <div className="space-y-3">
              {fields.map((field, index) => (
                <div key={field.id} className="rounded-md border p-3">
                  <div className="mb-2 flex items-center gap-2">
                    <div className="flex-1">
                      <Combobox
                        items={catalogItemOptions}
                        value={watch(`lines.${index}.catalogItemId`) ?? null}
                        onValueChange={(value) => onCatalogItemSelect(index, value)}
                        placeholder="Catalog item (optional)"
                        emptyMessage="No catalog items found."
                      />
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="Remove line"
                      disabled={fields.length === 1}
                      onClick={() => remove(index)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <Input
                      placeholder="Description"
                      maxLength={300}
                      aria-invalid={!!errors.lines?.[index]?.description || undefined}
                      {...register(`lines.${index}.description`)}
                    />
                    {lineError(index, "description")}
                    <div className="grid grid-cols-4 gap-2">
                      <div>
                        <Label className="text-xs">Qty</Label>
                        <Input
                          type="number"
                          step="1"
                          min="1"
                          inputMode="numeric"
                          {...register(`lines.${index}.qty`, {
                            valueAsNumber: true,
                          })}
                          onChange={(event) => onQtyChange(index, event)}
                        />
                        {lineError(index, "qty")}
                      </div>
                      <div>
                        <Label className="text-xs">Unit price</Label>
                        <Input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          aria-invalid={!!errors.lines?.[index]?.unitPrice || undefined}
                          {...register(`lines.${index}.unitPrice`, {
                            valueAsNumber: true,
                          })}
                        />
                        {lineError(index, "unitPrice")}
                      </div>
                      <div>
                        <Label className="text-xs">Discount</Label>
                        <Input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          aria-invalid={!!errors.lines?.[index]?.discount || undefined}
                          {...register(`lines.${index}.discount`, {
                            valueAsNumber: true,
                          })}
                        />
                        {lineError(index, "discount")}
                      </div>
                      <div>
                        <Label className="text-xs">Tax %</Label>
                        <Input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          max="100"
                          step="0.01"
                          aria-invalid={!!errors.lines?.[index]?.taxRatePct || undefined}
                          {...register(`lines.${index}.taxRatePct`, {
                            valueAsNumber: true,
                          })}
                        />
                        {lineError(index, "taxRatePct")}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1 rounded-md border p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>₹{totals.subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Discount</span>
              <span>-₹{totals.discount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tax</span>
              <span>₹{totals.tax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-semibold">
              <span>Total</span>
              <span>₹{totals.total.toFixed(2)}</span>
            </div>
          </div>

          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
