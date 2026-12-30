import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
          {f.locations?.[0]?.path ?? "Local snapshot"} · {sizeLabel(f.size)} ·{" "}
          {f.rows.length.toLocaleString()} records
        </DialogDescription>
      </DialogHeader>
      <details>
        <summary>Source details</summary>
        {f.locations?.map((l) => (
          <p key={l.id + l.path} className="hint break-all">
            {l.path}
          </p>
        ))}
        <p className="hint break-all">
          {f.metadataId ? "Metadata ID" : "SHA-256"} · {f.hash}
        </p>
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
}: {
  files: Source[];
  query: string;
  open: Open;
}) {
  const results = useMemo(() => search(files, query), [files, query]);
  const calc = useMemo(() => reconcile(files, query), [files, query]);
  const found: ReturnType<typeof search> = calc
    ? [
        ...calc.records,
        ...results.filter(
          (hit) => !calc.records.some((r: { r: unknown }) => r.r === hit.r),
        ),
      ]
    : results;
  return (
    <>
      {calc && (
        <div className="finding">
          <h2>{calc.summary}</h2>
          <p>{calc.detail}</p>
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
        {found.map(({ f, r, excerpt }, i) => (
          <Button
            variant="ghost"
            key={i}
            className="result"
            onClick={() => open(f, r.at)}
          >
            <FileIcon file={f} />
            <div className="min-w-0 flex-1">
              <b>
                {f.name} · {r.at}
              </b>
              <p className="truncate">{(excerpt ?? r.text).slice(0, 300)}</p>
            </div>
            <ChevronRight />
          </Button>
        ))}
      </div>
    </>
  );
}
