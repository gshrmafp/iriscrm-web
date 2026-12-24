"use client";

import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAllCatalogItems, useCreatePriceRule } from "@/features/catalog/hooks";
import { useRegions } from "@/features/identity/hooks";
import { applyServerErrors } from "@/lib/api-client";
import { endNotBefore } from "@/lib/validation/fields";
import { LIMITS, MESSAGES } from "@/lib/validation/patterns";
import type { PriceRuleType } from "@/types/entities";

const RULE_TYPES: PriceRuleType[] = [
  "PROMOTIONAL",
  "REGION_OVERRIDE",
  "VOLUME_SLAB",
  "CUSTOMER_TIER",
];

const schema = z
  .object({
    catalogItemId: z.string().min(1, "Choose a catalog item"),
    regionId: z.string(),
    ruleType: z.enum(RULE_TYPES as [PriceRuleType, ...PriceRuleType[]]),
    value: z.string().trim().min(1, "Enter a value"),
    effectiveFrom: z.string().min(1, "Choose a start date"),
    effectiveTo: z.string(),
  })
  .superRefine((v, ctx) => {
    const n = Number(v.value);
    if (v.value.trim() === "") return;
    if (!Number.isFinite(n) || n < 0) ctx.addIssue({ code: "custom", path: ["value"], message: "Enter 0 or more" });
    else if (v.ruleType === "PROMOTIONAL" && n > 100) ctx.addIssue({ code: "custom", path: ["value"], message: MESSAGES.percent });
    else if (n > LIMITS.amountMax) ctx.addIssue({ code: "custom", path: ["value"], message: MESSAGES.amountMax });
  })
  .superRefine(endNotBefore("effectiveFrom", "effectiveTo"));
type FormValues = z.infer<typeof schema>;
const FIELDS = ["catalogItemId", "regionId", "ruleType", "value", "effectiveFrom", "effectiveTo"];

export function PriceRuleForm() {
  const { data: catalogItems } = useAllCatalogItems();
  const { data: regions } = useRegions();
  const createPriceRule = useCreatePriceRule();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { catalogItemId: "", regionId: "", ruleType: "PROMOTIONAL", value: "", effectiveFrom: "", effectiveTo: "" },
  });
  const err = (name: keyof FormValues) =>
    errors[name] ? <p className="text-xs text-destructive">{errors[name]?.message}</p> : null;

  const catalogItemOptions: ComboboxOption[] = useMemo(
    () =>
      (catalogItems ?? []).map((item) => ({
        value: item.id,
        label: item.name,
        description: `${item.code} · ₹${Number(item.basePrice).toLocaleString("en-IN")}`,
      })),
    [catalogItems],
  );

  const regionOptions: ComboboxOption[] = useMemo(
    () =>
      (regions ?? []).map((region) => ({
        value: region.id,
        label: region.name,
        description: region.code,
      })),
    [regions],
  );

  async function onSubmit(values: FormValues) {
    try {
      await createPriceRule.mutateAsync({
        catalogItemId: values.catalogItemId,
        regionId: values.regionId || undefined,
        ruleType: values.ruleType,
        value: Number(values.value),
        effectiveFrom: new Date(values.effectiveFrom).toISOString(),
        effectiveTo: values.effectiveTo
          ? new Date(values.effectiveTo).toISOString()
          : undefined,
      });
      toast.success("Price rule created");
      reset();
    } catch (error) {
      toast.error(applyServerErrors(error, setError, FIELDS));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Create a price rule</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Catalog item</Label>
            <Combobox
              items={catalogItemOptions}
              value={watch("catalogItemId") || null}
              onValueChange={(value) => setValue("catalogItemId", value ?? "", { shouldValidate: true })}
              placeholder="Search catalog item…"
              emptyMessage="No catalog items found."
            />
            {err("catalogItemId")}
          </div>
          <div className="space-y-2">
            <Label>Region (optional)</Label>
            <Combobox
              items={regionOptions}
              value={watch("regionId") || null}
              onValueChange={(value) => setValue("regionId", value ?? "")}
              placeholder="All regions"
              emptyMessage="No regions found."
            />
          </div>
          <div className="space-y-2">
            <Label>Rule type</Label>
            <Select
              value={watch("ruleType")}
              onValueChange={(value) =>
                setValue("ruleType", (value ?? "PROMOTIONAL") as PriceRuleType)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RULE_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type.replace(/_/g, " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="value">
              Value (absolute for REGION_OVERRIDE, % for PROMOTIONAL)
            </Label>
            <Input
              id="value"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              aria-invalid={!!errors.value || undefined}
              {...register("value")}
            />
            {err("value")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="effectiveFrom">Effective from</Label>
            <Input id="effectiveFrom" type="date" aria-invalid={!!errors.effectiveFrom || undefined} {...register("effectiveFrom")} />
            {err("effectiveFrom")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="effectiveTo">Effective to (optional)</Label>
            <Input
              id="effectiveTo"
              type="date"
              min={watch("effectiveFrom") || undefined}
              aria-invalid={!!errors.effectiveTo || undefined}
              {...register("effectiveTo")}
            />
            {err("effectiveTo")}
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={createPriceRule.isPending}>
              {createPriceRule.isPending ? "Saving…" : "Create price rule"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
