import type { OpeningRow } from "./api";

// Small CSV reader for uploads (quoted cells, "" escapes, CRLF, Excel's BOM).
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === "," || ch === "\t") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

/** "", "12", "12.5", "0.25" → number (or null for blank); anything else → NaN. */
export function parseDays(raw: string): number | null {
  const v = raw.trim();
  if (!v) return null;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(v)) return NaN;
  const n = Number(v);
  return n > 366 ? NaN : n;
}

export interface Parsed {
  rows: (OpeningRow & { line: number })[];
  problems: { line: number; message: string }[];
  people: number;
}

// Accepts the downloaded template (Email, Name, Branch, CL, SL, …) or a long
// list (email, code, days). Blank cells in the template are left unchanged.
export function readUpload(text: string, types: { code: string }[]): Parsed {
  const table = parseCsv(text);
  const problems: Parsed["problems"] = [];
  const rows: Parsed["rows"] = [];
  if (!table.length) return { rows, problems: [{ line: 1, message: "The file is empty" }], people: 0 };
  const header = table[0].map((h) => h.trim().toUpperCase());
  const emailCol = header.findIndex((h) => h === "EMAIL" || h === "E-MAIL" || h === "EMAIL ID");
  const known = new Map(types.map((t) => [t.code.toUpperCase(), t]));
  const addValue = (line: number, email: string, code: string, raw: string) => {
    const days = parseDays(raw);
    if (days === null) return;
    if (Number.isNaN(days)) problems.push({ line, message: `${code} “${raw}” isn’t a valid number of days (0–366, up to 2 decimals)` });
    else rows.push({ line, email, code, days });
  };
  const validEmail = (line: number, email: string) => {
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return true;
    problems.push({ line, message: email ? `“${email}” isn’t an email address` : "Missing email" });
    return false;
  };

  const isLongLayout = header.includes("CODE") && header.includes("DAYS");
  if (emailCol >= 0 && !isLongLayout) {
    // Template layout: a column per leave type code.
    const typeCols = header.map((h, i) => ({ h, i })).filter(({ h, i }) => i !== emailCol && known.has(h));
    const ignored = header.filter((h, i) => i !== emailCol && h && !known.has(h) && !["NAME", "BRANCH", "DEPARTMENT", "EMPLOYEE"].includes(h));
    if (!typeCols.length) problems.push({ line: 1, message: `No leave type columns found. Use the codes ${types.map((t) => t.code).join(", ")}.` });
    if (ignored.length) problems.push({ line: 1, message: `Ignored unknown column${ignored.length === 1 ? "" : "s"}: ${ignored.join(", ")}` });
    table.slice(1).forEach((cells, idx) => {
      const line = idx + 2;
      const email = (cells[emailCol] ?? "").toLowerCase();
      if (!validEmail(line, email)) return;
      for (const { h, i } of typeCols) addValue(line, email, known.get(h)!.code, cells[i] ?? "");
    });
  } else {
    // Long layout: email, code, days (header optional).
    const body = /@/.test(table[0][0] ?? "") ? table : table.slice(1);
    const offset = body === table ? 1 : 2;
    body.forEach((cells, idx) => {
      const line = idx + offset;
      const [emailRaw = "", codeRaw = "", daysRaw = ""] = cells;
      const email = emailRaw.toLowerCase();
      if (!validEmail(line, email)) return;
      const type = known.get(codeRaw.toUpperCase());
      if (!type) {
        problems.push({ line, message: `Unknown leave type “${codeRaw}”` });
        return;
      }
      if (!daysRaw.trim()) {
        problems.push({ line, message: "Missing days" });
        return;
      }
      addValue(line, email, type.code, daysRaw);
    });
  }
  return { rows, problems, people: new Set(rows.map((r) => r.email)).size };
}
