const {
  app,
  BrowserWindow,
  dialog,
  protocol,
  net,
  ipcMain,
  session,
} = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { openStore } = require("./store.cjs");
const { createUpdater } = require("./updates.cjs");
const origin = "tsar://app/";
const preview = !!require("../package.json").preview;
app.setName(preview ? "Tsar Preview" : "Tsar");
app.setAppUserModelId("io.github.0xmudit.tsar" + (preview ? ".preview" : ""));
if (preview) {
  const dir = path.join(app.getPath("appData"), "Tsar Preview");
  require("node:fs").mkdirSync(dir, { recursive: true });
  app.setPath("userData", dir);
}
if (!app.isPackaged && process.env.TSAR_TEST_PROFILE)
  app.setPath("userData", process.env.TSAR_TEST_PROFILE);
protocol.registerSchemesAsPrivileged([
  {
    scheme: "tsar",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);
let win, store;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(async () => {
    const root = path.resolve(__dirname, "../dist");
    protocol.handle("tsar", (req) => {
      const u = new URL(req.url);
      const target = path.resolve(root, "." + decodeURIComponent(u.pathname));
      if (u.host !== "app" || !target.startsWith(root + path.sep))
        return new Response(null, { status: 403 });
      return net.fetch(pathToFileURL(target).href);
    });
    session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) =>
      cb(false),
    );
    session.defaultSession.setPermissionCheckHandler(() => false);
    store = openStore(
      path.join(app.getPath("userData"), "workspace.sqlite"),
      async () => {
        const result = await dialog.showOpenDialog(win, {
          title: "Connect a folder to Tsar",
          buttonLabel: "Preview folder",
          properties: ["openDirectory"],
        });
        return result.canceled ? null : result.filePaths[0];
      },
      [
        app.getPath("userData"),
        ...["Tsar", "Tsar Preview"].map((name) =>
          path.join(app.getPath("appData"), name),
        ),
      ],
    );
    win = new BrowserWindow({
      width: 1390,
      height: 910,
      minWidth: 780,
      minHeight: 580,
      backgroundColor: "#04060c",
      show: false,
      autoHideMenuBar: true,
      icon: path.resolve(root, "mark.svg"),
      webPreferences: {
        preload: path.join(__dirname, "preload.cjs"),
        sandbox: true,
        nodeIntegration: false,
        contextIsolation: true,
        webviewTag: false,
      },
    });
    win.removeMenu();
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.webContents.on("will-attach-webview", (e) => e.preventDefault());
    function handle(name, fn) {
      ipcMain.handle(name, (e, ...args) => {
        if (
          e.senderFrame !== win.webContents.mainFrame ||
          !e.senderFrame.url.startsWith(origin)
        )
          throw Error("Untrusted window");
        return fn(...args);
      });
    }
    const updater = createUpdater(app, (state) => {
      if (!win.isDestroyed()) win.webContents.send("status", state);
    });
    const automatic = () => !preview && store.get("automatic", "yes") === "yes";
    handle("load", () => ({
      files: store.all(),
      folders: store.folders.list(),
      space: store.get("space", "demo"),
      automatic: automatic(),
      version: app.getVersion(),
      preview,
      update: updater.state(),
    }));
    handle("recognize", (png) => require("./ocr.cjs").recognize(png));
    handle("add", (files) => store.add(files));
    handle("remove", (hash) => store.remove(hash));
    handle("folder:begin", store.folders.begin);
    handle("folder:step", store.folders.step);
    handle("folder:remove", store.folders.remove);
    handle("folder:cancel", store.folders.cancel);
    handle("setting", (key, value) => {
      if (
        !(key === "space" && ["demo", "personal"].includes(value)) &&
        !(key === "automatic" && ["yes", "no"].includes(value))
      )
        throw Error("Invalid setting");
      store.set(key, value);
      if (!preview && key === "automatic" && value === "yes")
        void updater.check();
    });
    handle("updates", preview ? updater.state : updater.check);
    handle("install", updater.install);
    require("./engine.cjs").initEngine(app, handle);
    win.once("ready-to-show", () => win.show());
    await win.loadURL(origin + "index.html");
    if (app.isPackaged && !preview) {
      const tick = () => {
        if (automatic()) void updater.check();
      };
      setTimeout(tick, 6000);
      setInterval(tick, 6 * 3600 * 1000);
    }
  });
  app.on("window-all-closed", () => app.quit());
  app.on("will-quit", () => store?.close());
}
