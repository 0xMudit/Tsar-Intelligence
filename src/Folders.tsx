import { useState, useEffect, useRef } from "react";
import {
  FolderSync,
  FolderPlus,
  RefreshCw,
  Unlink,
  LoaderCircle,
  FolderTree,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogHeader,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { parse, type Plan, type Folder, type Source } from "./lib/data";
import "./folders.css";
const api = window.tsar;
export function FolderPicker({
  close,
  done,
}: {
  close: () => void;
  done: () => Promise<void>;
}) {
  const [plan, preview] = useState<Plan | null>(null),
    [busy, status] = useState(""),
    [percent, progress] = useState(0),
    [error, fail] = useState("");
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
      void api.cancelFolder();
    },
    [],
  );
  async function choose() {
    fail("");
    status("Reading folder structure…");
    try {
      const p = await api.beginFolder();
      if (!alive.current) {
        await api.cancelFolder();
        return;
      }
      preview(p);
    } catch {
      fail(
        "Could not open that folder. Check permissions or choose a folder outside an existing connection.",
      );
    } finally {
      status("");
    }
  }
  async function commit() {
    if (!plan) return;
    status("Preparing files…");
    try {
      await sync(plan, (index, name) => {
        progress((index / Math.max(1, plan.changed)) * 100);
        status(index + " of " + plan.changed + " · " + name);
      });
      if (alive.current) await done();
    } catch {
      await api.cancelFolder();
      preview(null);
      fail(
        "No partial import was saved. Check access and retry when files have finished changing.",
      );
    } finally {
      status("");
    }
  }
  return (
    <DialogContent className="sm:max-w-xl">
      <DialogHeader>
        <DialogTitle>Connect a folder</DialogTitle>
        <DialogDescription>
          Tsar will read files in this folder and all subfolders. It saves local
          snapshots in My workspace and checks for changes every 30 seconds
          while open.
        </DialogDescription>
      </DialogHeader>
      {!plan ? (
        <Button
          disabled={!!busy}
          variant="outline"
          className="dropzone"
          onClick={choose}
        >
          <FolderPlus />
          Choose folder
        </Button>
      ) : (
        <div className="space-y-3">
          <h2 className="flex gap-2 items-center">
            <FolderTree size={18} />
            {plan.name}
          </h2>
          <p className="hint">
            {plan.count} {plan.count === 1 ? "file" : "files"} · {plan.dirs}{" "}
            {plan.dirs === 1 ? "subfolder" : "subfolders"} · {plan.skipped}{" "}
            skipped
          </p>
          <div className="preview-paths">
            {plan.preview.map((s) => (
              <div key={s}>{s}</div>
            ))}
            {plan.count > plan.preview.length && (
              <div>+ {plan.count - plan.preview.length} more</div>
            )}
          </div>
          {plan.skipped > 0 && (
            <p className="warn">
              Skipped paths include {plan.examples.join(", ")}
            </p>
          )}
        </div>
      )}
      <p className="hint">
        Hidden files are included. Links and Tsar’s own data folder are skipped.
        Unsupported or oversized files may have metadata only. Removing or
        changing a file updates its snapshot. Originals stay untouched.
      </p>
      {busy && (
        <>
          <p className="hint truncate" role="status">
            {busy}
          </p>
          <Progress value={percent} />
        </>
      )}
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={close}>
          Cancel
        </Button>
        {plan && (
          <Button disabled={!!busy} onClick={commit}>
            {busy ? <LoaderCircle className="animate-spin" /> : <FolderSync />}
            Connect folder
          </Button>
        )}
      </DialogFooter>
    </DialogContent>
  );
}
async function sync(plan: Plan, progress: (i: number, name: string) => void) {
  let file: Source | undefined;
  while (true) {
    const part = await api.nextFile(plan.job, file);
    if (part.done) return;
    progress(part.index, part.name);
    file = await parse(new File([part.bytes], part.name));
  }
}
export function Folders({
  folders,
  visible,
  paused,
  refresh,
  onBusy,
  onFailure,
}: {
  folders: Folder[];
  visible: boolean;
  paused: boolean;
  refresh: () => Promise<void>;
  onBusy: (x: boolean) => void;
  onFailure: (x: string) => void;
}) {
  const [confirm, setConfirm] = useState<Folder>(),
    [busy, status] = useState(""),
    [errors, report] = useState<Record<string, string>>({});
  const working = useRef(false);
  async function run(list: Folder[]) {
    if (working.current || paused || !list.length) return;
    working.current = true;
    onBusy(true);
    try {
      let changed = false;
      const failed = { ...errors };
      for (const folder of list) {
        status("Checking " + folder.name + "…");
        try {
          const plan = await api.beginFolder(folder.id);
          if (!plan) continue;
          await sync(plan, (i, n) =>
            status(i + " of " + plan.changed + " · " + n),
          );
          if (
            plan.changed ||
            plan.removed ||
            folder.skipped !== plan.skipped ||
            folder.dirs !== plan.dirs ||
            failed[folder.id]
          )
            changed = true;
          delete failed[folder.id];
        } catch {
          await api.cancelFolder();
          failed[folder.id] =
            "Refresh failed. Check folder access. Showing the last saved snapshot.";
        }
      }
      report(failed);
      onFailure(
        Object.keys(failed).length
          ? "Folder refresh failed. Some answers may use older records. See Data sources."
          : "",
      );
      if (changed) await refresh();
    } finally {
      working.current = false;
      status("");
      onBusy(false);
    }
  }
  const scheduled = useRef(() => {});
  scheduled.current = () => {
    if (!confirm) void run(folders);
  };
  useEffect(() => {
    const timer = setInterval(() => scheduled.current(), 30000);
    const first = setTimeout(() => scheduled.current(), 1200);
    return () => {
      clearInterval(timer);
      clearTimeout(first);
    };
  }, []);
  if (!visible || !folders.length) return null;
  return (
    <section className="panel">
      <div className="panelhead">
        <h2>Connected folders</h2>
        <Button
          size="sm"
          variant="ghost"
          disabled={!!busy || paused}
          onClick={() => run(folders)}
        >
          <RefreshCw className={busy ? "animate-spin" : ""} />
          Refresh
        </Button>
      </div>
      {busy && (
        <div role="status" className="hint px-5 pt-2 truncate">
          {busy}
        </div>
      )}
      {folders.map((f) => (
        <div className="folder-row" key={f.id}>
          <FolderSync size={19} />
          <div className="flex-1 min-w-0">
            <b>{f.name}</b>
            <p className="hint">
              {f.count} {f.count === 1 ? "file" : "files"} · {f.dirs}{" "}
              {f.dirs === 1 ? "subfolder" : "subfolders"} · {f.skipped} skipped
              · Checks every 30s
            </p>
            {!!f.skipped && (
              <p className="hint">Skipped {f.examples.join(", ")}</p>
            )}
            {errors[f.id] && <p className="warn">{errors[f.id]}</p>}
          </div>
          <Button
            variant="ghost"
            disabled={!!busy}
            size="sm"
            onClick={() => setConfirm(f)}
          >
            <Unlink />
            Disconnect
          </Button>
        </div>
      ))}
      <Dialog
        open={!!confirm}
        onOpenChange={(v) => !v && setConfirm(undefined)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Disconnect {confirm?.name}?</DialogTitle>
            <DialogDescription>
              Stop updates and remove this folder’s indexed records. Original
              files and independently imported copies stay unchanged.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(undefined)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (!confirm) return;
                await api.disconnect(confirm.id);
                delete errors[confirm.id];
                if (!Object.keys(errors).length) onFailure("");
                setConfirm(undefined);
                await refresh();
              }}
            >
              Disconnect folder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
