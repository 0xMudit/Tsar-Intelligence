import { useEffect, useState, useMemo } from "react";
import { Folders, FolderPicker } from "./Folders";
import { Model } from "./Model";
import { createRoot } from "react-dom/client";
import {
  Search,
  Settings2,
  ChevronsUpDown,
  Check,
  ArrowUpRight,
  Plus,
  HardDrive,
  PanelLeft,
  Sun,
  Moon,
  Database,
  LayoutDashboard,
  Network,
  Sparkles,
  CircleHelp,
  Ellipsis,
  FileSearch,
  Trash2,
  FolderOpen,
  FolderPlus,
  FlaskConical,
  ArrowUpDown,
  Download,
  BookOpen,
  LoaderCircle,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/jetbrains-mono";
import "./app.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogTitle,
  DialogHeader,
  DialogDescription,
  DialogContent,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Graph, FileIcon, Tool } from "./Graph";
import { demo, sizeLabel, ext, type Settings, type Source } from "./lib/data";
import { references } from "./lib/search";
import { TsarChat } from "./Chat";
import { Viewer, Results } from "./Investigate";
import Import from "./Import";
const nav = [
  ["Overview", LayoutDashboard],
  ["Data sources", Database],
  ["Knowledge graph", Network],
  ["Tsar Chat", Sparkles],
] as const;
const spaces = { demo: "Example workspace", personal: "My workspace" };
const api = window.tsar;
document.documentElement.classList.toggle(
  "dark",
  localStorage.getItem("appearance") !== "light",
);
type Modal =
  "folder" | "import" | "help" | "settings" | "search" | "view" | "remove" | "";
function App() {
  const [dark, setDark] = useState(
    document.documentElement.classList.contains("dark"),
  );
  const [syncing, setSyncing] = useState(false),
    [stale, warn] = useState("");
  const [data, load] = useState<Settings>(),
    [samples, seed] = useState<Source[]>([]),
    [page, go] = useState(0),
    [fold, toggle] = useState(false),
    [modal, show] = useState<Modal>(""),
    [query, search] = useState(""),
    [target, select] = useState<{ f: Source; at?: string }>(),
    [drop, choose] = useState<File[]>([]),
    [msg, notify] = useState(""),
    [filter, type] = useState(""),
    [sort, order] = useState(0),
    [focus, setFocus] = useState(""),
    [previous, back] = useState(false),
    [fatal, fail] = useState("");
  const sample = data?.space === "demo",
    files = sample ? samples : (data?.files ?? []);
  const refs = useMemo(() => references(files), [files]);
  useEffect(() => {
    api
      .load()
      .then(load)
      .catch(() =>
        fail(
          "Could not open your local workspace. Restart Tsar and check free disk space.",
        ),
      );
    demo()
      .then(seed)
      .catch(() =>
        notify("Could not read example data. You can still import your files."),
      );
    return api.onUpdate((update) => load((d) => d && { ...d, update }));
  }, []);
  useEffect(() => {
    if (msg) {
      const timer = setTimeout(() => notify(""), 5500);
      return () => clearTimeout(timer);
    }
  }, [msg]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!modal) lookup("");
      }
      if (e.ctrlKey && e.key.toLowerCase() === "o" && !modal) {
        e.preventDefault();
        start();
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [modal]);
  if (!data)
    return (
      <div role="status" className="loading">
        {fatal || "Opening Tsar…"}
      </div>
    );
  const { space, automatic, version, update } = data;
  const title = nav[page][0];
  function navigate(i: number) {
    go(i);
    show("");
    type("");
    order(0);
    document.querySelector("main")?.scrollTo(0, 0);
  }
  function start(fs: File[] = []) {
    choose(fs);
    show("import");
  }
  function lookup(s: string) {
    search(s);
    show("search");
  }
  function open(f: Source, at?: string) {
    back(modal === "search");
    select({ f, at });
    show("view");
  }
  function close() {
    show(modal === "view" && previous ? "search" : "");
  }
  async function change(s: Settings["space"]) {
    await api.setting("space", s);
    load(await api.load());
    navigate(0);
    setFocus("");
    select(undefined);
    search("");
    choose([]);
  }
  async function remove() {
    if (target) {
      await api.remove(target.f.hash);
      load(await api.load());
      select(undefined);
      show("");
      notify("Removed from this workspace. The original is unchanged.");
    }
  }
  const shown = files.filter(
    (f) =>
      f.locations?.some((l) =>
        l.path.toLowerCase().includes(filter.toLowerCase()),
      ) || f.name.toLowerCase().includes(filter.toLowerCase()),
  );
  if (sort) shown.sort((a, b) => a.name.localeCompare(b.name) * sort);
  const active = refs.find((r) => r[0] === focus) || refs[0];
  return (
    <div
      className={"shell " + (fold ? "fold" : "")}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!modal && e.dataTransfer.files.length)
          start(Array.from(e.dataTransfer.files));
      }}
    >
      <aside>
        <div className="brand">
          <img src="./mark.svg" alt="" />
          Tsar <Badge variant="outline">Beta</Badge>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="workspace">
              <span className="wsmark">
                {sample ? <FlaskConical /> : <FolderOpen />}
              </span>
              <span className="truncate">{spaces[space]}</span>
              <ChevronsUpDown className="ml-auto" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-52">
            <DropdownMenuLabel>Local workspaces</DropdownMenuLabel>
            {(["personal", "demo"] as const).map((s) => (
              <DropdownMenuItem key={s} onSelect={() => change(s)}>
                {spaces[s]}
                {space === s && <Check className="ml-auto" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <nav>
          <p className="eyebrow">Workspace</p>
          {nav.map(([name, Icon], i) => (
            <Button
              key={name}
              variant="ghost"
              aria-current={page === i ? "page" : undefined}
              onClick={() => navigate(i)}
            >
              <Icon />
              {name}
              {i === 1 && (
                <span className="ml-auto opacity-65 text-xs">
                  {files.length}
                </span>
              )}
            </Button>
          ))}
        </nav>
        <div className="spacer" />
        <nav className="bottom">
          <Button variant="ghost" onClick={() => show("help")}>
            <CircleHelp />
            Help & shortcuts
          </Button>
          <Button variant="ghost" onClick={() => show("settings")}>
            <Settings2 />
            Settings
            {update.ready && (
              <Download className="ml-auto text-[var(--highlight)]" />
            )}
          </Button>
        </nav>
        <div className="status">
          <span className="dot" />
          {data.preview ? "Preview" : "Local storage"}
          <span className="ml-auto">v{version}</span>
        </div>
      </aside>
      <section className="stage">
        <header>
          <Tool
            title={fold ? "Show sidebar" : "Hide sidebar"}
            onClick={() => toggle(!fold)}
          >
            <PanelLeft />
          </Tool>
          <span className="divider" />
          <span className="crumb">{spaces[space]}</span>
          <ChevronRight className="crumb" size={14} />
          <b>{title}</b>
          <Button
            variant="outline"
            className="search ml-auto"
            onClick={() => lookup("")}
          >
            <Search />
            Search records<kbd>Ctrl K</kbd>
          </Button>
          <Tool
            title={dark ? "Use light theme" : "Use dark theme"}
            onClick={() => {
              document.documentElement.classList.toggle("dark", !dark);
              localStorage.setItem("appearance", dark ? "light" : "dark");
              setDark(!dark);
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </Tool>
        </header>
        {!sample && stale && (
          <p role="status" className="folder-warning">
            {stale}
          </p>
        )}
        <main>
          <div className="inner">
            <div className="heading">
              <div>
                <h1>{title}</h1>
                <p>
                  {
                    [
                      files.length +
                        " sources  ·  " +
                        files
                          .reduce((n, f) => n + f.rows.length, 0)
                          .toLocaleString() +
                        " records  ·  " +
                        refs.length +
                        " shared IDs",
                      "Inspect imported snapshots and their extracted records.",
                      "Explore shared identifiers across sources. Select a node to inspect it.",
                      "Ask questions, follow up and check answers against your files.",
                    ][page]
                  }
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {page === 1 && (
                  <Button
                    variant="outline"
                    disabled={syncing}
                    onClick={() => show("folder")}
                  >
                    <FolderPlus />
                    Connect folder
                  </Button>
                )}
                <Button onClick={() => start()} className="import">
                  <Plus />
                  Import data
                </Button>
              </div>
            </div>
            <Folders
              folders={data.folders}
              visible={!sample && page === 1}
              paused={!!modal}
              onBusy={setSyncing}
              onFailure={warn}
              refresh={async () => {
                const next = await api.load();
                load(next);
                if (
                  !sample &&
                  target &&
                  !next.files.find((f) => f.hash === target.f.hash)
                ) {
                  show("");
                  select(undefined);
                }
              }}
            />
            <TsarChat
              key={space}
              revision={files
                .map((f) => f.hash + JSON.stringify(f.locations))
                .join(",")}
              visible={page === 3}
              sample={sample}
              files={files}
              open={open}
            />
            {!files.length && page !== 3 ? (
              <div className="empty panel">
                <HardDrive />
                <h2>
                  {sample ? "Preparing the example" : "Your workspace is ready"}
                </h2>
                <p>Drop files here or select them from your computer.</p>
                <Button
                  variant="outline"
                  onClick={() => (sample ? start() : change("demo"))}
                >
                  {sample ? "Choose files" : "Try example data"}
                </Button>
              </div>
            ) : (
              <>
                {(page === 0 || page === 2) && (
                  <Graph
                    key={space + page}
                    files={files}
                    refs={refs}
                    focus={focus}
                    setFocus={setFocus}
                    expand={() => navigate(page === 2 ? 1 : 2)}
                    open={open}
                    lookup={lookup}
                    full={page === 2}
                  />
                )}
                {page === 2 && (
                  <section className="panel p-5 space-y-3">
                    <h2>Shared identifiers</h2>
                    <p className="hint">
                      Up to six files and four related IDs appear on the map.
                      Matching text suggests a connection, not a confirmed
                      relationship.
                    </p>
                    {refs.length ? (
                      <div className="flex flex-wrap gap-2">
                        {refs.slice(0, 150).map(([id, set]) => (
                          <Button
                            size="sm"
                            variant={id === active?.[0] ? "default" : "outline"}
                            key={id}
                            onClick={() => setFocus(id)}
                          >
                            {id} · {set.size}
                          </Button>
                        ))}
                      </div>
                    ) : (
                      <p>
                        No shared IDs yet. Add files containing references like
                        INV-104.
                      </p>
                    )}
                    {active && (
                      <div className="flex gap-2 flex-wrap">
                        {[...active[1]].map((f) => (
                          <Button
                            variant="ghost"
                            key={f.hash}
                            onClick={() =>
                              open(
                                f,
                                f.rows.find((r) =>
                                  r.text.toUpperCase().includes(active[0]),
                                )?.at,
                              )
                            }
                          >
                            <FileIcon file={f} />
                            {f.name}
                          </Button>
                        ))}
                      </div>
                    )}
                  </section>
                )}
                {page < 2 && (
                  <section className="panel sources">
                    <div className="panelhead">
                      {page === 0 ? (
                        <>
                          <h2>Data sources</h2>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(1)}
                          >
                            View all <ArrowUpRight />
                          </Button>
                        </>
                      ) : (
                        <Input
                          placeholder="Filter by name or folder…"
                          aria-label="Filter by file name"
                          className="max-w-sm"
                          value={filter}
                          onChange={(e) => type(e.target.value)}
                        />
                      )}
                    </div>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => order(sort === 1 ? -1 : 1)}
                            >
                              Name <ArrowUpDown />
                            </Button>
                          </TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Records</TableHead>
                          <TableHead>Size</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="w-12">
                            <span className="sr-only">Actions</span>
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {shown.slice(0, page === 0 ? 5 : undefined).map((f) => (
                          <TableRow key={f.hash} onClick={() => open(f)}>
                            <TableCell>
                              <Button
                                variant="ghost"
                                className="filename"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  open(f);
                                }}
                              >
                                <FileIcon file={f} />
                                <span
                                  className="truncate text-left"
                                  title={f.locations
                                    ?.map((l) => l.path)
                                    .join("\n")}
                                >
                                  {f.name}
                                  {f.locations && (
                                    <span className="source-path">
                                      {f.locations[0].path}
                                      {f.locations.length > 1
                                        ? " +" + (f.locations.length - 1)
                                        : ""}
                                    </span>
                                  )}
                                </span>
                              </Button>
                            </TableCell>
                            <TableCell>
                              <span className="type">
                                {ext(f.name).slice(0, 10).toUpperCase()}
                              </span>
                            </TableCell>
                            <TableCell>
                              {f.rows.length.toLocaleString()}
                            </TableCell>
                            <TableCell>{sizeLabel(f.size)}</TableCell>
                            <TableCell>
                              <Badge
                                className={f.rows.length ? "ok" : "limited"}
                              >
                                <span className="dot" />
                                {f.rows.length ? "Indexed" : "Metadata"}
                              </Badge>
                            </TableCell>
                            <TableCell onClick={(e) => e.stopPropagation()}>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={"Actions for " + f.name}
                                  >
                                    <Ellipsis />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onSelect={() => open(f)}>
                                    <FileSearch />
                                    View records
                                  </DropdownMenuItem>
                                  {!sample && !f.linkedOnly && (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        variant="destructive"
                                        onSelect={() => {
                                          select({ f });
                                          show("remove");
                                        }}
                                      >
                                        <Trash2 />
                                        Remove
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    {!shown.length && (
                      <p className="p-5 muted">
                        No matching sources. Clear the filter to see all files.
                      </p>
                    )}
                  </section>
                )}
              </>
            )}
          </div>
        </main>
      </section>
      <Dialog
        open={!!modal}
        onOpenChange={(v) => {
          if (!v) close();
        }}
      >
        {modal === "folder" && (
          <FolderPicker
            close={close}
            done={async () => {
              await change("personal");
              navigate(1);
              notify("Folder connected. Changes will sync automatically.");
            }}
          />
        )}
        {modal === "import" && (
          <Import
            start={drop}
            folder={syncing ? undefined : () => show("folder")}
            existing={data.files}
            close={close}
            done={async (n) => {
              await change("personal");
              notify(
                n +
                  " " +
                  (n === 1 ? "file" : "files") +
                  " imported into My workspace.",
              );
            }}
          />
        )}
        {modal === "view" && target && <Viewer {...target} />}
        {modal === "search" && (
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Search records</DialogTitle>
              <DialogDescription>
                {spaces[space]} · Search by file, phrase or reference
              </DialogDescription>
            </DialogHeader>
            <Input
              autoFocus
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="Search local records…"
              maxLength={250}
            />
            <div className="overflow-auto max-h-[50vh]">
              <Results files={files} open={open} query={query} />
            </div>
          </DialogContent>
        )}
        {modal === "remove" && target && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Remove {target.f.name}?</DialogTitle>
              <DialogDescription>
                This removes the snapshot, its records and connections from
                Tsar. The original file stays on your computer.{" "}
                {target.f.locations &&
                  "A connected copy remains available until its folder is disconnected."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={close}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={remove}>
                Remove source
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
        {modal === "help" && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Using Tsar</DialogTitle>
              <DialogDescription>
                Follow connections back to the records that support them.
              </DialogDescription>
            </DialogHeader>
            <div className="guide">
              <h2>
                <BookOpen />
                Start with the example
              </h2>
              <p>
                Open Tsar Chat in Example workspace. Choose “Did we pay INV-104
                twice?” Select a result to see the matching row.
              </p>
              <h2>
                <Database />
                Bring your files
              </h2>
              <p>
                Drop files into Tsar or press Ctrl O. Confirm the preview to
                save to My workspace. Search with Ctrl K. Escape closes a
                dialog.
              </p>
              <h2>
                <Network />
                Explore links
              </h2>
              <p>
                The center shows the main reference. Select a related ID to
                refocus, a file to inspect it, or drag the background to pan.
              </p>
            </div>
            <DialogFooter>
              <Button
                onClick={async () => {
                  await change("demo");
                  navigate(3);
                }}
              >
                Try the example
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
        {modal === "settings" && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Settings</DialogTitle>
              <DialogDescription>Tsar {version} · Windows</DialogDescription>
            </DialogHeader>
            <div className="guide">
              <h2>
                <ShieldCheck />
                Local data
              </h2>
              <p>
                Extracted records are stored in an unencrypted SQLite database
                under your Windows profile. Search and inference run on this
                device.
              </p>
              <Model />
              {data.preview ? (
                <p>
                  This local preview uses separate storage. Updates are disabled
                  here.
                </p>
              ) : (
                <>
                  <div className="flex justify-between items-center">
                    <h2>
                      <Download />
                      Automatic updates
                    </h2>
                    <Switch
                      aria-label="Automatic updates"
                      checked={automatic}
                      onCheckedChange={async (v) => {
                        await api.setting("automatic", v ? "yes" : "no");
                        load(await api.load());
                      }}
                    />
                  </div>
                  <p>
                    Check GitHub at startup and every six hours. Verified
                    updates install on exit. Turning this off stops future
                    automatic checks.
                  </p>
                  <p role="status">{update.text}</p>
                </>
              )}
            </div>
            {!data.preview && (
              <DialogFooter>
                {update.ready ? (
                  <Button onClick={() => api.install()}>
                    Install and restart
                  </Button>
                ) : (
                  <Button disabled={update.busy} onClick={() => api.updates()}>
                    {update.busy && <LoaderCircle className="animate-spin" />}
                    Check for updates
                  </Button>
                )}
              </DialogFooter>
            )}
          </DialogContent>
        )}
      </Dialog>
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <TooltipProvider delayDuration={250}>
    <App />
  </TooltipProvider>,
);
