const {
  app,
  BrowserWindow,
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
app.setName("Tsar");
app.setAppUserModelId("io.github.0xmudit.tsar");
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
    store = openStore(path.join(app.getPath("userData"), "workspace.sqlite"));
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
    const automatic = () => store.get("automatic", "yes") === "yes";
    handle("load", () => ({
      files: store.all(),
      space: store.get("space", "demo"),
      automatic: automatic(),
      version: app.getVersion(),
      update: updater.state(),
    }));
    handle("add", (files) => store.add(files));
    handle("remove", (hash) => store.remove(hash));
    handle("setting", (key, value) => {
      if (
        !(key === "space" && ["demo", "personal"].includes(value)) &&
        !(key === "automatic" && ["yes", "no"].includes(value))
      )
        throw Error("Invalid setting");
      store.set(key, value);
      if (key === "automatic" && value === "yes") void updater.check();
    });
    handle("updates", updater.check);
    handle("install", updater.install);
    require("./engine.cjs").initEngine(app, handle);
    win.once("ready-to-show", () => win.show());
    await win.loadURL(origin + "index.html");
    if (app.isPackaged) {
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
