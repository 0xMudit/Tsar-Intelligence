const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const semver = require("semver");
const { spawn } = require("node:child_process");
const repository = "0xMudit/Tsar-Intelligence";
const base = "https://github.com/" + repository + "/releases/download/v";
const publicKey = fs.readFileSync(path.join(__dirname, "update-public.pem"));
const digest = (b) => crypto.createHash("sha256").update(b).digest("hex");
function authenticate(envelope, version, current, key = publicKey) {
  if (
    !semver.valid(version) ||
    !semver.gt(version, current) ||
    !crypto.verify(
      null,
      Buffer.from(envelope.payload),
      key,
      Buffer.from(envelope.signature, "base64"),
    )
  )
    throw Error("Invalid update");
  const p = JSON.parse(envelope.payload);
  if (
    p.version !== version ||
    p.file !== "Tsar-Setup-" + version + ".exe" ||
    !Number.isSafeInteger(p.size) ||
    p.size < 1 ||
    p.size > 500e6 ||
    !/^([a-f0-9]{64})$/.test(p.sha256)
  )
    throw Error("Invalid metadata");
  return p;
}
function latest(list, current) {
  return list
    .filter(
      (r) =>
        !r.draft &&
        r.tag_name.startsWith("v") &&
        semver.valid(r.tag_name.slice(1)) &&
        semver.gt(r.tag_name.slice(1), current) &&
        r.assets.some((a) => a.name === "tsar-win.json"),
    )
    .sort((a, b) => semver.rcompare(a.tag_name, b.tag_name))[0]
    ?.tag_name.slice(1);
}
function verifyBytes(bytes, p) {
  if (bytes.length !== p.size || digest(bytes) !== p.sha256)
    throw Error("Installer mismatch");
}
async function get(url, max) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(max > 1e7 ? 600000 : 30000),
    headers: { "User-Agent": "Tsar-Desktop" },
  });
  if (!r.ok || !r.url.startsWith("https://")) throw Error("Unavailable");
  let n = 0;
  const chunks = [];
  for await (const b of r.body) {
    n += b.length;
    if (n > max) throw Error("Size exceeded");
    chunks.push(b);
  }
  return Buffer.concat(chunks);
}
function createUpdater(app, notify, request = get) {
  let state = { text: "Not checked yet" },
    busy = false,
    ready = null;
  function show(text, extra = {}) {
    state = { text, ...extra };
    notify(state);
    return state;
  }
  async function check() {
    if (busy || ready) return state;
    busy = true;
    try {
      show("Checking GitHub…", { busy: true });
      const current = app.getVersion();
      const v = latest(
        JSON.parse(
          (
            await request(
              "https://api.github.com/repos/" +
                repository +
                "/releases?per_page=30",
              5000000,
            )
          ).toString(),
        ),
        current,
      );
      if (!v) return show("No newer update available");
      const root = base + v + "/";
      const p = authenticate(
        JSON.parse((await request(root + "tsar-win.json", 16000)).toString()),
        v,
        current,
      );
      show("Downloading " + v + "…", { busy: true });
      const bytes = await request(root + p.file, p.size);
      verifyBytes(bytes, p);
      const file = path.join(app.getPath("userData"), p.file);
      fs.writeFileSync(file, bytes);
      ready = { file, p };
      return show("Version " + v + " ready on exit", { ready: true });
    } catch {
      return show(
        "Update check failed. Check your connection or release signature.",
      );
    } finally {
      busy = false;
    }
  }
  function run(now) {
    if (!ready) return false;
    const { file, p } = ready;
    ready = null;
    try {
      verifyBytes(fs.readFileSync(file), p);
      const child = spawn(
        file,
        now ? ["/S", "--updated", "--force-run"] : ["/S", "--updated"],
        { detached: true, stdio: "ignore", windowsHide: true },
      );
      child.on("error", () =>
        show("Installation failed. Check for updates again."),
      );
      child.unref();
      if (now) child.once("spawn", () => app.quit());
      return true;
    } catch {
      show("Update verification failed. Check again.");
      return false;
    }
  }
  app.on("before-quit", () => {
    if (ready) run(false);
  });
  return { state: () => state, check, install: () => run(true) };
}
module.exports = {
  createUpdater,
  repository,
  digest,
  verifyBytes,
  authenticate,
  latest,
};
