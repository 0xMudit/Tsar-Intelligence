import { useState, useRef, useEffect } from "react";
import { FolderPlus, Upload, FilePlus2, LoaderCircle, X } from "lucide-react";
import {
  DialogContent,
  DialogHeader,
  DialogDescription,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { FileIcon } from "./Graph";
import { parse, type Source, sizeLabel } from "./lib/data";
export default function Import({
  start,
  folder,
  existing,
  close,
  done,
}: {
  start: File[];
  folder?: () => void;
  existing: Source[];
  close: () => void;
  done: (n: number) => void;
}) {
  const [pending, set] = useState<Source[]>([]),
    [busy, progress] = useState(0),
    [errors, report] = useState<string[]>([]),
    [saving, save] = useState(false);
  const input = useRef<HTMLInputElement>(null),
    active = useRef(true);
  async function load(list: File[]) {
    if (!list.length || busy) return;
    if (list.length + pending.length > 40) {
      report(["Choose up to 40 files per batch."]);
      return;
    }
    const seen = new Set(existing.concat(pending).map((f) => f.hash));
    progress(1);
    for (const [i, file] of list.entries()) {
      if (!active.current) break;
      try {
        const f = await parse(file);
        if (seen.has(f.hash))
          report((e) => [...e, file.name + " · Already added. Skipped."]);
        else {
          seen.add(f.hash);
          set((fs) => [...fs, f]);
        }
      } catch (e) {
        report((prev) => [
          ...prev,
          file.name +
            " · " +
            (e instanceof Error ? e.message : "Unable to read"),
        ]);
      }
      progress((100 * (i + 1)) / list.length);
    }
    progress(0);
  }
  useEffect(() => {
    void load(start);
    return () => {
      active.current = false;
    };
  }, []);
  async function commit() {
    save(true);
    try {
      const n = await window.tsar.add(pending);
      done(n);
    } catch {
      report((e) => [
        ...e,
        "Import failed. Try fewer records or free up space. No partial batch was saved.",
      ]);
      save(false);
    }
  }
  return (
    <DialogContent className="sm:max-w-xl">
      <DialogHeader>
        <DialogTitle>Import data</DialogTitle>
        <DialogDescription>
          Files go to My workspace on this device. Your originals stay
          unchanged.
        </DialogDescription>
      </DialogHeader>
      <input
        ref={input}
        hidden
        multiple
        type="file"
        onChange={(e) => {
          void load(Array.from(e.target.files || []));
          e.target.value = "";
        }}
      />
      <Button
        variant="outline"
        disabled={!!busy || saving}
        className="dropzone"
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void load(Array.from(e.dataTransfer.files));
        }}
      >
        <Upload />
        <strong>Drop files or click to browse</strong>
        <span>PDF, CSV, Excel, Word, JSON, text · up to 25 MB each</span>
      </Button>
      {!pending.length && !busy && (
        <Button
          className="folder-picker"
          variant="outline"
          disabled={!folder}
          onClick={folder}
        >
          <FolderPlus />
          <span>
            Connect a folder
            <span className="hint">
              {folder
                ? "Include subfolders and keep files in sync"
                : "Wait for the current refresh to finish"}
            </span>
          </span>
        </Button>
      )}
      <p className="hint">
        Other formats may only show file details. Each changed file is a
        separate snapshot. Remove outdated copies to avoid overlap.
      </p>
      {!!busy && <Progress value={busy} />}
      <div className="overflow-auto max-h-[36vh] space-y-2">
        {pending.map((f) => (
          <div key={f.hash} className="preview">
            <FileIcon file={f} />
            <div className="min-w-0 flex-1">
              <b>{f.name}</b>
              <p>
                {sizeLabel(f.size)} · {f.rows.length} records
              </p>
              {f.note && <p className="warn">{f.note}</p>}
              <p className="truncate">{f.rows[0]?.text.slice(0, 140)}</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={"Remove " + f.name}
              disabled={!!busy || saving}
              onClick={() => set((fs) => fs.filter((t) => t !== f))}
            >
              <X />
            </Button>
          </div>
        ))}
        {errors.map((err, i) => (
          <p className="warn" role="status" key={i}>
            {err}
          </p>
        ))}
      </div>
      <DialogFooter>
        <Button variant="outline" disabled={saving} onClick={close}>
          Cancel
        </Button>
        <Button disabled={!!busy || !pending.length || saving} onClick={commit}>
          {busy || saving ? (
            <LoaderCircle className="animate-spin" />
          ) : (
            <FilePlus2 />
          )}
          Import {pending.length || ""}{" "}
          {pending.length === 1 ? "file" : "files"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
