"use client";

import { useDeferredValue, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, ChevronLeft, ChevronRight, Download, FileUp, Search, Undo2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PaginationBar } from "@/components/data-table/pagination-bar";
import { downloadOpeningTemplate, type OpeningImportResult } from "@/features/hrms/leave/api";
import { useImportOpeningBalances, useOpeningBalances } from "@/features/hrms/leave/hooks";
import { parseDays, readUpload, type Parsed } from "@/features/hrms/leave/csv";
import { currentYear, formatDays } from "@/features/hrms/leave/utils";
import { LeaveTypeChip } from "@/features/hrms/leave/components/leave-type-chip";
import { DepartmentFilter } from "@/features/hrms/organization/components/department-filter";
import { getApiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type TypeInfo = { id: string; code: string; name: string; color: string };

/** An edited cell. Kept across pages until saved or discarded. */
interface Edit {
  email: string;
  name: string;
  code: string;
  raw: string;
  original: number | null;
  serverError?: string;
}
const keyOf = (email: string, code: string) => `${email}|${code}`;
const show = (n: number | null | undefined) => (n == null ? "" : String(n));

// ── CSV upload ──────────────────────────────────────────────────────────────

function UploadDialog({ fileName, parsed, year, onClose }: { fileName: string; parsed: Parsed; year: number; onClose: () => void }) {
  const importer = useImportOpeningBalances();
  const [result, setResult] = useState<OpeningImportResult | null>(null);
  const blocking = parsed.problems.filter((p) => p.line > 1 || /No leave type/.test(p.message));

  async function run() {
    try {
      const r = await importer.mutateAsync({ year, rows: parsed.rows.map(({ email, code, days }) => ({ email, code, days })) });
      if (!r.errors.length) {
        toast.success(`Loaded ${r.applied} opening balance${r.applied === 1 ? "" : "s"} for ${year}`);
        onClose();
      } else setResult(r);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  const issues = result
    ? result.errors.map((e) => ({ line: parsed.rows[e.row - 1]?.line ?? e.row, message: e.message }))
    : parsed.problems;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{result ? "Upload finished with some problems" : "Check the upload"}</DialogTitle>
          <DialogDescription>
            {result
              ? `${result.applied} saved. These lines weren’t loaded:`
              : `${fileName} · ${parsed.rows.length} value${parsed.rows.length === 1 ? "" : "s"} for ${parsed.people} employee${parsed.people === 1 ? "" : "s"}, year ${year}. Existing opening figures for these people and types will be replaced.`}
          </DialogDescription>
        </DialogHeader>

        {issues.length ? (
          <div className="max-h-56 space-y-1 overflow-y-auto rounded-md bg-warning-subtle px-3 py-2 text-xs text-warning-foreground dark:text-warning">
            {issues.slice(0, 100).map((p, i) => (
              <p key={i} className="flex gap-2">
                <span className="w-14 shrink-0 tabular-nums opacity-70">Line {p.line}</span>
                <span>{p.message}</span>
              </p>
            ))}
            {issues.length > 100 ? <p className="opacity-70">…and {issues.length - 100} more</p> : null}
          </div>
        ) : null}

        {!result && parsed.rows.length ? (
          <div className="max-h-48 overflow-y-auto rounded-md border text-xs">
            <table className="w-full">
              <tbody>
                {parsed.rows.slice(0, 30).map((r) => (
                  <tr key={`${r.line}-${r.code}`} className="border-b last:border-0">
                    <td className="truncate px-3 py-1.5">{r.email}</td>
                    <td className="px-3 py-1.5 font-medium">{r.code}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{formatDays(r.days ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {parsed.rows.length > 30 ? <p className="px-3 py-1.5 text-muted-foreground">…and {parsed.rows.length - 30} more</p> : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {result ? "Close" : "Cancel"}
          </Button>
          {!result ? (
            <Button onClick={run} disabled={!parsed.rows.length || importer.isPending}>
              {importer.isPending ? "Loading…" : blocking.length ? `Load ${parsed.rows.length} valid` : `Load ${parsed.rows.length}`}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export default function OpeningBalancesPage() {
  const [year, setYear] = useState(currentYear);
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const { data, isLoading, isFetching } = useOpeningBalances({ year, departmentId: departmentId || undefined, q: q || undefined, page, pageSize });
  const importer = useImportOpeningBalances();
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [upload, setUpload] = useState<{ fileName: string; parsed: Parsed } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const types = data?.types ?? [];
  const pending = Object.values(edits);
  const invalid = pending.filter((e) => Number.isNaN(parseDays(e.raw)));
  const dirty = pending.length > 0;

  function changeYear(delta: number) {
    if (dirty) {
      toast.error("Save or discard your changes before switching year");
      return;
    }
    setYear((y) => y + delta);
    setPage(1);
  }

  function setCell(row: { email: string; name: string }, type: TypeInfo, original: number | null, raw: string) {
    const key = keyOf(row.email, type.code);
    setEdits((prev) => {
      const next = { ...prev };
      const parsed = parseDays(raw);
      if (parsed === original || (raw.trim() === "" && original == null)) delete next[key];
      else next[key] = { email: row.email, name: row.name, code: type.code, raw, original };
      return next;
    });
  }

  async function save() {
    if (invalid.length) {
      toast.error(`Fix ${invalid.length} cell${invalid.length === 1 ? "" : "s"} marked in red first`);
      return;
    }
    const list = Object.entries(edits);
    try {
      const r = await importer.mutateAsync({ year, rows: list.map(([, e]) => ({ email: e.email, code: e.code, days: parseDays(e.raw) })) });
      const failed: Record<string, Edit> = {};
      for (const err of r.errors) {
        const [key, e] = list[err.row - 1] ?? [];
        if (key && e) failed[key] = { ...e, serverError: err.message };
      }
      setEdits(failed);
      const saved = r.applied + r.cleared;
      if (r.errors.length) toast.error(`${saved} saved, ${r.errors.length} couldn’t be saved — see the cells marked in red`);
      else toast.success(`Saved ${saved} opening balance${saved === 1 ? "" : "s"} for ${year}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  async function onFile(file: File) {
    if (!/\.(csv|txt)$/i.test(file.name)) {
      toast.error("Upload a .csv file — in Excel use File → Save As → CSV");
      return;
    }
    if (file.size > 2_000_000) {
      toast.error("That file is too large (max 2 MB)");
      return;
    }
    const parsed = readUpload(await file.text(), types);
    setUpload({ fileName: file.name, parsed });
  }

  return (
    <div className="space-y-4 pb-20">
      <div>
        <Link href="/hr/leave/settings" className="mb-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" /> Leave settings
        </Link>
        <PageHeader
          title="Opening balances"
          description="Days each person already has when you start using IRIS. Monthly credits are added on top."
          actions={
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => downloadOpeningTemplate(year, departmentId || undefined).catch((e) => toast.error(getApiErrorMessage(e)))}
              >
                <Download className="size-3.5" /> Download template
              </Button>
              <Button size="sm" onClick={() => fileRef.current?.click()} disabled={!types.length}>
                <FileUp className="size-3.5" /> Upload CSV
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void onFile(f);
                }}
              />
            </div>
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-lg border p-0.5">
          <Button variant="ghost" size="icon-sm" aria-label="Previous year" onClick={() => changeYear(-1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <span className="w-12 text-center text-sm font-medium tabular-nums">{year}</span>
          <Button variant="ghost" size="icon-sm" aria-label="Next year" onClick={() => changeYear(1)}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <DepartmentFilter value={departmentId} onChange={(v) => { setDepartmentId(v); setPage(1); }} />
        <div className="relative w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search name or email" className="h-8 pl-8" />
        </div>
        <p className="ml-auto text-xs text-muted-foreground">Type a number of days (e.g. 4 or 12.5). Leave blank for none.</p>
      </div>

      <Card className="gap-0 py-0">
        <CardContent className={cn("overflow-x-auto p-0", isFetching && !isLoading && "opacity-60")}>
          {isLoading || !data ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
          ) : !types.length ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No paid leave types are active. Add one in Leave settings first.</p>
          ) : data.rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No employees match.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Employee</TableHead>
                  {types.map((t) => (
                    <TableHead key={t.id} className="w-32 text-center">
                      <div className="flex flex-col items-center gap-0.5 py-1">
                        <LeaveTypeChip type={t} />
                        <span className="text-[11px] font-normal text-muted-foreground">{t.name}</span>
                      </div>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((r) => (
                  <TableRow key={r.userId}>
                    <TableCell className="pl-5">
                      <p className="font-medium">{r.name}</p>
                      <p className="text-xs text-muted-foreground">{[r.email, r.department, r.region].filter(Boolean).join(" · ")}</p>
                    </TableCell>
                    {types.map((t) => {
                      const original = r.opening[t.id] ?? null;
                      const edit = edits[keyOf(r.email, t.code)];
                      const value = edit ? edit.raw : show(original);
                      const bad = edit && (Number.isNaN(parseDays(edit.raw)) || edit.serverError);
                      const carried = r.carried[t.id];
                      return (
                        <TableCell key={t.id} className="py-1.5 text-center">
                          <Input
                            value={value}
                            inputMode="decimal"
                            maxLength={6}
                            placeholder="—"
                            aria-label={`${r.name} ${t.name} opening days`}
                            aria-invalid={bad ? true : undefined}
                            title={edit?.serverError ?? (bad ? "0–366 days, up to 2 decimals" : undefined)}
                            onChange={(e) => setCell(r, t, original, e.target.value.replace(/[^\d.]/g, ""))}
                            className={cn(
                              "mx-auto h-8 w-20 text-center tabular-nums",
                              edit && !bad && "border-primary/50 bg-primary/5 font-semibold",
                              bad && "border-danger bg-danger/5",
                            )}
                          />
                          {carried ? <span className="mt-0.5 block text-[10px] text-muted-foreground">+{formatDays(carried)} carried</span> : null}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
        {data && data.total > 0 ? (
          <div className="border-t px-5">
            <PaginationBar
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              totalPages={data.totalPages}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </div>
        ) : null}
      </Card>

      {dirty ? (
        <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 lg:pl-72">
          <div className="flex items-center gap-3 rounded-xl bg-card px-4 py-2.5 shadow-lg ring-1 ring-border">
            {invalid.length ? <AlertTriangle className="size-4 text-danger" /> : null}
            <span className="text-sm">
              <span className="font-semibold tabular-nums">{pending.length}</span> unsaved change{pending.length === 1 ? "" : "s"}
              {invalid.length ? <span className="text-danger"> · {invalid.length} to fix</span> : null}
            </span>
            <Button variant="ghost" size="sm" onClick={() => setEdits({})} disabled={importer.isPending}>
              <Undo2 className="size-3.5" /> Discard
            </Button>
            <Button size="sm" onClick={save} disabled={importer.isPending}>
              {importer.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
      ) : null}

      {upload ? <UploadDialog fileName={upload.fileName} parsed={upload.parsed} year={year} onClose={() => setUpload(null)} /> : null}
    </div>
  );
}
