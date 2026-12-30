// Exercise the real update client against local release files without publishing or installing.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { EventEmitter } = require("node:events");
const assert = require("node:assert/strict");
const { createUpdater, repository } = require("../desktop/updates.cjs");
const { version } = require("../package.json");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tsar-verification-"));
const installer = "Tsar-Setup-" + version + ".exe";
const app = Object.assign(new EventEmitter(), {
  getVersion: () => "0.0.0",
  getPath: () => dir,
});
const base =
  "https://github.com/" + repository + "/releases/download/v" + version + "/";
async function fixture(url) {
  if (
    url ===
    "https://api.github.com/repos/" + repository + "/releases?per_page=30"
  ) {
    return Buffer.from(
      JSON.stringify([
        {
          tag_name: "v" + version,
          assets: [{ name: "tsar-win.json" }, { name: installer }],
        },
      ]),
    );
  }
  for (const name of [installer, "tsar-win.json"]) {
    if (url === base + name) return fs.readFileSync(path.join("release", name));
  }
  throw Error("Unexpected request");
}
async function main() {
  const client = createUpdater(app, () => {}, fixture);
  const state = await client.check();
  assert.ok(state.ready, state.text);
  assert.ok(fs.existsSync(path.join(dir, installer)));
  fs.writeFileSync(path.join(dir, installer), "changed after staging");
  assert.equal(client.install(), false);
  assert.match(client.state().text, /verification failed/);
  console.log(
    "PASS: verified and staged the signed candidate, refused altered bytes before install.",
  );
}
main().finally(() => {
  fs.rmSync(path.join(dir, installer), { force: true });
  fs.rmdirSync(dir);
});
