import { Model } from "./Model";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Search,
  Sparkles,
  ChevronRight,
  FileSearch,
  LoaderCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  DialogContent,
  DialogHeader,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { FileIcon } from "./Graph";
import { sizeLabel, type Source } from "./lib/data";
import { search } from "./lib/search";
import { reconcile } from "./lib/reconcile.mjs";
type Open = (f: Source, at?: string) => void;
export function Viewer({ f, at }: { f: Source; at?: string }) {
  const [filter, set] = useState(""),
    [count, more] = useState(80);
  const rows = f.rows
    .filter((r) =>
      (r.at + " " + r.text).toLowerCase().includes(filter.toLowerCase()),
    )
    .sort((a, b) => Number(b.at === at) - Number(a.at === at));
  return (
    <DialogContent className="sm:max-w-3xl">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-3">
          <FileIcon file={f} />
          {f.name}
        </DialogTitle>
        <DialogDescription>
          Local snapshot · {sizeLabel(f.size)} ·{" "}
          {f.rows.length.toLocaleString()} records
        </DialogDescription>
      </DialogHeader>
      <details>
        <summary>Source details</summary>
        <p className="hint break-all">SHA-256 · {f.hash}</p>
      </details>
      {!!f.rows.length && (
        <Input
          placeholder="Filter extracted records…"
          aria-label="Filter extracted records"
          value={filter}
          onChange={(e) => set(e.target.value)}
        />
      )}
      {f.note && <p className="warn">{f.note}</p>}
      <div className="list max-h-[52vh] overflow-auto">
        {rows.slice(0, count).map((r) => (
          <div
            className={"record " + (r.at === at ? "selected" : "")}
            key={r.at}
          >
            <b>
              {r.at}
              {r.at === at ? " · Selected evidence" : ""}
            </b>
            <pre>{r.text}</pre>
          </div>
        ))}
        {!!filter && !rows.length && (
          <p className="muted py-2">No matching records. Try another phrase.</p>
        )}
        {rows.length > count && (
          <Button variant="outline" onClick={() => more((c) => c + 100)}>
            Show more
          </Button>
        )}
      </div>
    </DialogContent>
  );
}
export function Results({
  files,
  query,
  open,
  ask = false,
}: {
  files: Source[];
  query: string;
  open: Open;
  ask?: boolean;
}) {
  const results = useMemo(() => search(files, query), [files, query]);
  const calc = useMemo(() => reconcile(files, query), [files, query]);
  const found = calc
    ? [
        ...calc.records,
        ...results.filter(
          (hit) => !calc.records.some((r: { r: unknown }) => r.r === hit.r),
        ),
      ]
    : results;
  const [answer, reply] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  async function generate() {
    wait(true);
    fail("");
    reply("");
    try {
      reply(
        await window.tsar.ask(
          query,
          found
            .slice(0, 6)
            .map(
              (h, i) =>
                "[" +
                (i + 1) +
                "] " +
                h.f.name.slice(0, 140) +
                " " +
                h.r.at +
                " " +
                h.r.text.slice(0, 1500),
            )
            .join("\n"),
        ),
      );
    } catch {
      fail(
        "Model unavailable or timed out. Review the matching records below.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      {calc && (
        <div className="finding">
          <h2>{calc.summary}</h2>
          <p>{calc.detail}</p>
        </div>
      )}
      {ask &&
        !calc &&
        /\b(?:inv-\d+|paid|pay|payment|debit|credit|reversal|balance|total)\b/i.test(
          query,
        ) && (
          <p className="warn">
            No verified reconciliation for this question. Review the source
            amounts and references directly.
          </p>
        )}
      {ask &&
        !calc &&
        !/\b(?:inv-\d+|paid|pay|payment|debit|credit|reversal|balance|total)\b/i.test(
          query,
        ) &&
        !!found.length && (
          <div className="panel p-4 space-y-3">
            <Model>
              <Button onClick={generate} disabled={busy}>
                {busy ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <Sparkles />
                )}
                Explain
              </Button>
            </Model>
            {error && (
              <p className="warn" role="status">
                {error}
              </p>
            )}
            {answer && (
              <div className="space-y-2">
                <p className="warn">
                  Model draft · Verify against the records below
                </p>
                <p className="whitespace-pre-wrap">{answer}</p>
              </div>
            )}
          </div>
        )}
      <div className="list">
        {query && !found.length && (
          <p className="muted py-5">
            No matches. Try a shorter phrase or an ID from your files.
          </p>
        )}
        {found.length > 0 && (
          <p className="eyebrow py-3">
            {query ? "Matching records" : "Browse records"} ·{" "}
            {found.length === 80 ? "Top 80" : found.length}
          </p>
        )}
        {found.map(({ f, r }, i) => (
          <Button
            variant="ghost"
            key={i}
            className="result"
            onClick={() => open(f, r.at)}
          >
            <FileIcon file={f} />
            <div className="min-w-0 flex-1">
              <b>
                {ask ? "[" + (i + 1) + "] " : ""}
                {f.name} · {r.at}
              </b>
              <p className="truncate">{r.text.slice(0, 300)}</p>
            </div>
            <ChevronRight />
          </Button>
        ))}
      </div>
    </>
  );
}
export function Ask({
  files,
  open,
  sample,
}: {
  files: Source[];
  open: Open;
  sample: boolean;
}) {
  const [input, set] = useState(""),
    [q, submit] = useState("");
  return (
    <div className="ask space-y-4">
      <form
        className="askbar"
        onSubmit={(e) => {
          e.preventDefault();
          submit(input.trim());
        }}
      >
        <Search size={18} />
        <Input
          autoFocus
          placeholder="Ask a question or look up an ID…"
          value={input}
          maxLength={600}
          onChange={(e) => set(e.target.value)}
        />
        <Button disabled={!input.trim()} aria-label="Find evidence">
          <ArrowRight />
        </Button>
      </form>
      {!q && (
        <>
          <p className="muted">
            Search your records first. You can request a local explanation after
            reviewing the matches.
          </p>
          <div className="flex gap-2 flex-wrap">
            {(sample
              ? [
                  "Did we pay INV-104 twice?",
                  "Who supplies PO-472?",
                  "Juniper Paper",
                ]
              : files.slice(0, 4).map((f) => f.name)
            ).map((q, i) => (
              <Button
                key={i}
                variant="outline"
                onClick={() => {
                  set(q);
                  submit(q);
                }}
              >
                {q}
              </Button>
            ))}
          </div>
        </>
      )}
      {q && <Results key={q} files={files} query={q} open={open} ask />}
    </div>
  );
}
