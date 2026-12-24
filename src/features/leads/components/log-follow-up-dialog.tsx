"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useLogFollowUp } from "@/features/leads/hooks";
import { applyServerErrors } from "@/lib/api-client";
import { text } from "@/lib/validation/fields";
import { LIMITS } from "@/lib/validation/patterns";

const CHANNELS = ["call", "meeting", "email"] as const;

// Local "YYYY-MM-DDTHH:mm" for the `min` on the datetime-local input below —
// a follow-up reminder only ever makes sense now or later.
function nowDateTimeInputValue(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${day}T${h}:${min}`;
}

const schema = z.object({
  note: text(LIMITS.longNote, 1),
  channel: z.enum(CHANNELS),
  nextActionAt: z
    .string()
    .optional()
    .refine((value) => !value || new Date(value).getTime() >= Date.now() - 60_000, {
      message: "Next action reminder must be in the future",
    }),
});

type FormValues = z.infer<typeof schema>;

export function LogFollowUpDialog({ leadId }: { leadId: string }) {
  const [open, setOpen] = useState(false);
  const logFollowUp = useLogFollowUp(leadId);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { channel: "call" },
  });

  async function onSubmit(values: FormValues) {
    try {
      await logFollowUp.mutateAsync({
        note: values.note.trim(),
        channel: values.channel,
        nextActionAt: values.nextActionAt
          ? new Date(values.nextActionAt).toISOString()
          : undefined,
      });
      toast.success("Follow-up logged");
      reset();
      setOpen(false);
    } catch (error) {
      toast.error(applyServerErrors(error, setError, ["note", "channel", "nextActionAt"]));
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        Log follow-up
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Log a follow-up</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Channel</Label>
            <Select
              value={watch("channel")}
              onValueChange={(value) =>
                setValue("channel", (value ?? "call") as FormValues["channel"])
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CHANNELS.map((channel) => (
                  <SelectItem key={channel} value={channel} className="capitalize">
                    {channel}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="note">Note</Label>
            <Textarea
              id="note"
              rows={3}
              maxLength={LIMITS.longNote}
              aria-invalid={!!errors.note || undefined}
              {...register("note")}
            />
            <div className="flex items-start justify-between gap-2">
              {errors.note ? <p className="text-sm text-destructive">{errors.note.message}</p> : <span />}
              <span className="text-xs tabular-nums text-muted-foreground">
                {(watch("note") ?? "").length}/{LIMITS.longNote}
              </span>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="nextActionAt">Next action reminder</Label>
            <Input
              id="nextActionAt"
              type="datetime-local"
              min={nowDateTimeInputValue()}
              {...register("nextActionAt")}
            />
            {errors.nextActionAt ? (
              <p className="text-sm text-destructive">{errors.nextActionAt.message}</p>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="submit" disabled={logFollowUp.isPending}>
              {logFollowUp.isPending ? "Saving…" : "Log follow-up"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
