const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  crypto = require("node:crypto");
const { EventEmitter } = require("node:events");
const { openStore } = require("../desktop/store.cjs");
const {
  authenticate,
  verifyBytes,
  digest,
  latest,
  createUpdater,
} = require("../desktop/updates.cjs");
const { reconcile } = require("../src/lib/reconcile.mjs");
const Papa = require("papaparse");
test("repeated imports and failed batches do not multiply records", () => {
  const db = openStore(":memory:");
  const a = {
    name: "a.csv",
    hash: "a".repeat(64),
    rows: [{ at: "Row 2", text: "A71" }],
  };
  assert.equal(db.add([a, { ...a, name: "copy.csv" }]), 1);
  assert.throws(() =>
    db.add([
      { ...a, hash: "b".repeat(64) },
      { ...a, hash: "bad" },
    ]),
  );
  assert.deepEqual(db.all(), [a]);
  db.remove(a.hash);
  assert.deepEqual(db.all(), []);
  db.close();
});
test("reversal changes net amount and review state while unrelated references stay separate", () => {
  const [head, ...body] = Papa.parse(
    fs.readFileSync("public/demo/bank-may.csv", "utf8"),
  ).data;
  const rows = body.map((r, i) => ({
    at: "Row " + (i + 2),
    text: r.map((v, j) => head[j] + ": " + v).join("   |   "),
  }));
  const calc = (xs) => reconcile([{ rows: xs }], "Did we pay INV-104 twice?");
  assert.equal(calc(rows).net, 1240000);
  assert.deepEqual(
    calc(rows).records.map((x) => x.r.at),
    ["Row 18", "Row 23", "Row 24"],
  );
  const partial = calc(rows.slice(0, -1));
  assert.equal(partial.net, 2480000);
  assert.match(partial.detail, /Possible duplicate/);
  assert.equal(
    calc([
      ...rows,
      {
        text: rows[17].text
          .replace("A71", "C23")
          .replace("INV-104", "INV-1040"),
      },
    ]).net,
    1240000,
  );
  assert.equal(
    calc(rows.map((r) => ({ ...r, text: r.text.replace("INR", "USD") }))),
    undefined,
  );
  assert.equal(calc([...rows, rows.at(-1)]), undefined);
});
test("select a newer published release with a manifest, including betas", () => {
  const list = ["0.2.0", "0.1.1-beta.1", "0.1.0", "0.1.5"].map((v) => ({
    tag_name: "v" + v,
    draft: v === "0.2.0",
    assets: v === "0.1.5" ? [] : [{ name: "tsar-win.json" }],
  }));
  assert.equal(latest(list, "0.1.0"), "0.1.1-beta.1");
  assert.equal(latest(list, "0.1.1-beta.1"), undefined);
});
test("check the signature, target version, size and digest before installation", () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
  const b = Buffer.from("example"),
    version = "0.2.0";
  const payload = JSON.stringify({
    version,
    file: "Tsar-Setup-0.2.0.exe",
    size: b.length,
    sha256: digest(b),
  });
  const env = {
    payload,
    signature: crypto
      .sign(null, Buffer.from(payload), privateKey)
      .toString("base64"),
  };
  const p = authenticate(env, version, "0.1.0", publicKey);
  verifyBytes(b, p);
  assert.throws(() => verifyBytes(Buffer.from("example!"), p));
  assert.throws(() => verifyBytes(Buffer.from("Example"), p));
  assert.throws(() =>
    authenticate(
      { ...env, payload: payload + " " },
      version,
      "0.1.0",
      publicKey,
    ),
  );
  assert.throws(() => authenticate(env, version, "0.3.0", publicKey));
  assert.throws(() => authenticate(env, version, "0.1.0"));
});
test("invalid or missing update feed fails closed", async () => {
  const app = Object.assign(new EventEmitter(), { getVersion: () => "0.1.0" });
  const up = createUpdater(
    app,
    () => {},
    async () => Buffer.from("invalid"),
  );
  assert.match((await up.check()).text, /failed/);
  assert.equal(up.install(), false);
});
