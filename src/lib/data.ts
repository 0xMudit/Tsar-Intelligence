import { picture, readPicture } from "./image";
import Papa from "papaparse";
import { unzipSync } from "fflate";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
export type Row = { at: string; text: string; fields?: Record<string, string> };
export type Source = {
  locations?: { id: string; path: string }[];
  linkedOnly?: boolean;
  metadataId?: boolean;
  name: string;
  hash: string;
  size: number;
  rows: Row[];
  date: number;
  note: string;
};
type Update = { text: string; busy?: boolean; ready?: boolean };
export type FolderSummary = {
  name: string;
  count: number;
  dirs: number;
  skipped: number;
  examples: string[];
};
export type Folder = FolderSummary & { id: string; updated: number };
export type Plan = FolderSummary & {
  job: string;
  changed: number;
  removed: number;
  preview: string[];
};
export type Settings = {
  preview?: boolean;
  folders: Folder[];
  files: Source[];
  space: "personal" | "demo";
  version: string;
  automatic: boolean;
  update: Update;
};
declare global {
  interface Window {
    tsar: {
      load(): Promise<Settings>;
      beginFolder(id?: string): Promise<Plan | null>;
      nextFile(
        job: string,
        file?: Source,
      ): Promise<
        | { done: true; folder: string }
        | {
            done: false;
            name: string;
            index: number;
            bytes: Uint8Array<ArrayBuffer>;
          }
      >;
      disconnect(id: string): Promise<void>;
      cancelFolder(): Promise<void>;
      add: (files: Source[]) => Promise<number>;
      remove: (hash: string) => Promise<number>;
      setting: (key: string, value: string) => Promise<void>;
      updates: () => Promise<Update>;
      install: () => Promise<boolean>;
      onUpdate: (cb: (u: Update) => void) => () => void;
      model: (action: string) => Promise<{
        installed: boolean;
        progress: number | null;
        problem: string;
        busy: boolean;
      }>;
      recognize: (png: string) => Promise<string | null>;
      ask: (
        question: string,
        evidence: string,
        recent: { question: string; answer: string }[],
      ) => Promise<{
        text: string;
        tokens: number | null;
        speed: number | null;
      }>;
      stop: () => Promise<void>;
    };
  }
}
export const ext = (name: string) => name.toLowerCase().split(".").pop() || "";
export function sizeLabel(n: number) {
  return n < 1024
    ? n + " B"
    : n < 1048576
      ? (n / 1024).toFixed(1) + " KB"
      : (n / 1048576).toFixed(1) + " MB";
}
const decoder = new TextDecoder("utf-8", { fatal: true });
function office(data: Uint8Array, word: boolean) {
  let n = 0,
    entries = 0;
  const parts = unzipSync(data, {
    filter: (f) => {
      const use = word
        ? f.name === "word/document.xml"
        : /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/.test(f.name);
      if (use && ((n += f.originalSize) > 12000000 || ++entries > 50))
        throw Error("Large archive");
      return use;
    },
  });
  function xml(key: string) {
    const text = decoder.decode(parts[key]);
    if (text.includes("<!DOCTYPE")) throw Error("Unsupported XML");
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.querySelector("parsererror")) throw Error("Invalid XML");
    return doc;
  }
  const tags = (node: Document | Element, name: string) =>
    Array.from(node.getElementsByTagNameNS("*", name));
  const strings = (node: Element) =>
    tags(node, "t")
      .map((t) => t.textContent)
      .join("");
  if (word)
    return tags(xml("word/document.xml"), "p").map((p, i) => ({
      at: "Paragraph " + (i + 1),
      text: strings(p),
    }));
  const shared = parts["xl/sharedStrings.xml"]
    ? tags(xml("xl/sharedStrings.xml"), "si").map(strings)
    : [];
  const sheets = Object.keys(parts).filter((k) => k.includes("/sheet"));
  return sheets.flatMap((key) => {
    const sheet = key.split("/").pop()!.replace(".xml", "");
    const records = tags(xml(key), "row").map((row, i) => {
      const cells = tags(row, "c").map((c) => {
        const v = tags(c, "v")[0]?.textContent ?? strings(c);
        const ref = c.getAttribute("r") || "";
        return {
          ref,
          col: ref.replace(/\d+$/, ""),
          value: c.getAttribute("t") === "s" ? (shared[Number(v)] ?? "") : v,
          formula: tags(c, "f").length > 0,
        };
      });
      return {
        at: sheet + " · Row " + (row.getAttribute("r") ?? i + 1),
        cells,
      };
    });
    // Only infer a table from a single worksheet with distinct text headers.
    const first = records[0]?.cells ?? [];
    const headers = new Map(first.map((c) => [c.col, c.value.trim()]));
    const structured =
      sheets.length === 1 &&
      records.length > 1 &&
      first.length > 0 &&
      first.every((c) => c.col && /\p{L}/u.test(c.value)) &&
      new Set(headers.values()).size === first.length &&
      records.every((r) =>
        r.cells.every((c) => headers.has(c.col) && !c.formula),
      );
    return records.map(({ at, cells }, i) => ({
      at,
      fields:
        structured && i > 0
          ? Object.fromEntries(cells.map((c) => [headers.get(c.col)!, c.value]))
          : undefined,
      text: cells.map((c) => c.ref + " = " + c.value).join("   |   "),
    }));
  });
}
export async function parse(file: File): Promise<Source> {
  if (file.size > 25 * 1024 * 1024) throw Error("Over the 25 MB beta limit");
  const buf = await file.arrayBuffer();
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", buf)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  const type = ext(file.name);
  let rows: Row[] = [],
    note = "";
  try {
    if (picture.test(file.name)) {
      ({ rows, note } = await readPicture(file));
    } else if (type === "pdf") {
      const pdf = await import("pdfjs-dist");
      pdf.GlobalWorkerOptions.workerSrc = worker;
      const job = pdf.getDocument({
        data: new Uint8Array(buf),
        useSystemFonts: true,
      });
      job.onPassword = () => {
        void job.destroy();
      };
      try {
        const doc = await job.promise;
        if (doc.numPages > 200) throw Error();
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i),
            content = await page.getTextContent();
          const text = content.items
            .map((t) => ("str" in t ? t.str + (t.hasEOL ? "\n" : " ") : ""))
            .join("")
            .trim();
          if (text) rows.push({ at: "Page " + i, text });
          else note = "Some pages lack readable text. OCR is unavailable.";
        }
      } finally {
        await job.destroy();
      }
    } else if (["pptx", "odt", "odp", "ods"].includes(type)) {
      let total = 0;
      const parts = unzipSync(new Uint8Array(buf), {
        filter: (entry) => {
          const match =
            type === "pptx"
              ? /^ppt\/slides\/slide\d+\.xml$/.test(entry.name)
              : entry.name === "content.xml";
          if (match && (total += entry.originalSize) > 12000000) throw Error();
          return match;
        },
      });
      for (const key of Object.keys(parts).sort((a, b) =>
        a.localeCompare(b, "en", { numeric: true }),
      )) {
        const xml = decoder.decode(parts[key]);
        if (/<!DOCTYPE/i.test(xml)) throw Error();
        const doc = new DOMParser().parseFromString(xml, "application/xml");
        if (doc.querySelector("parsererror")) throw Error();
        const lines = Array.from(doc.getElementsByTagNameNS("*", "p")).map(
          (e) => e.textContent ?? "",
        );
        if (type === "pptx")
          rows.push({
            at: "Slide " + key.match(/\d+/)?.[0],
            text: lines.join("\n"),
          });
        else
          rows.push(
            ...lines.map((text, i) => ({ at: "Paragraph " + (i + 1), text })),
          );
      }
    } else if (type === "docx" || type === "xlsx") {
      rows = office(new Uint8Array(buf), type === "docx");
      if (type === "xlsx")
        note = "Raw cell values. Formatting and formulas are not evaluated.";
    } else {
      const lead = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
      const encoding =
        lead[0] === 255 && lead[1] === 254
          ? "utf-16le"
          : lead[0] === 254 && lead[1] === 255
            ? "utf-16be"
            : null;
      const text = (
        encoding ? new TextDecoder(encoding, { fatal: true }) : decoder
      )
        .decode(buf)
        .replace(/^\uFEFF/, "");
      if (text.includes("\0")) throw Error();
      if (["csv", "tsv"].includes(type)) {
        const result = Papa.parse<string[]>(text, {
          delimiter: type === "tsv" ? "\t" : ",",
          skipEmptyLines: false,
        });
        const [head, ...body] = result.data;
        if (result.errors.length || head.length > 500) throw Error();
        if (!body.some((row) => row.some(Boolean)))
          rows = [{ at: "Row 1", text: head.join(" | ") }];
        else
          body.forEach((r, i) => {
            if (!r.some((s) => s.trim())) return;
            if (r.length !== head.length)
              note = "Some rows have a different column count.";
            rows.push({
              at: "Row " + (i + 2),
              fields:
                new Set(head).size === head.length &&
                head.every((h) => h.trim())
                  ? Object.fromEntries(head.map((h, k) => [h, r[k] ?? ""]))
                  : {},
              text: r
                .map((v, j) => (head[j] || "Field " + (j + 1)) + ": " + v)
                .join("   |   "),
            });
          });
      } else if (["jsonl", "ndjson"].includes(type)) {
        rows = text.split(/\r?\n/).map((v, i) => ({
          at: "Line " + (i + 1),
          text: v.trim() ? JSON.stringify(JSON.parse(v), null, 2) : "",
        }));
      } else if (type === "json") {
        const parsed = JSON.parse(text);
        rows = (Array.isArray(parsed) ? parsed : [parsed]).map((v, i) => ({
          at: "Item " + (i + 1),
          text: JSON.stringify(v, null, 2),
        }));
      } else
        rows = text
          .split(/\r?\n/)
          .map((v, i) => ({ at: "Line " + (i + 1), text: v }));
    }
    rows = rows.filter((r) => r.text.trim());
    if (!rows.length)
      note = "No readable text. Only file details are available.";
    if (
      rows.length > 10000 ||
      new Blob([JSON.stringify(rows)]).size > 5500000 ||
      rows.some((r) => r.text.length > 250000)
    )
      throw Error();
  } catch {
    rows = [];
    note =
      "Metadata only. Unsupported, protected, damaged or too large to extract.";
  }
  return {
    hash,
    name: file.name,
    date: Date.now(),
    size: file.size,
    rows,
    note,
  };
}
export async function demo() {
  const names = [
    "invoice-104.pdf",
    "bank-may.csv",
    "purchase-orders.csv",
    "suppliers.json",
    "meeting-notes.md",
  ];
  return Promise.all(
    names.map(async (name) => {
      const r = await fetch("./demo/" + name);
      if (!r.ok) throw Error("Example files unavailable");
      return parse(new File([await r.blob()], name));
    }),
  );
}
