const test = require("node:test"),
  assert = require("node:assert/strict");
const { openStore } = require("../desktop/store.cjs");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  crypto = require("node:crypto");
function fixture(t) {
  // Windows runners can expose TEMP through an 8.3 alias. Supply the
  // canonical location a directory picker returns, leaving child links intact.
  const base = fs.realpathSync.native(
    fs.mkdtempSync(path.join(os.tmpdir(), "tsar-watch-")),
  );
  const root = path.join(base, "data");
  const nested = path.join(root, "Q1", "receipts");
  fs.mkdirSync(nested, { recursive: true });
  const dbFile = path.join(base, "db.sqlite");
  const open = () => openStore(dbFile, async () => root);
  let db = open();
  t.after(() => db.close());
  return {
    base,
    root,
    nested,
    get db() {
      return db;
    },
    reopen() {
      db.close();
      db = open();
    },
  };
}
async function sync(db, id) {
  const plan = await db.folders.begin(id);
  let f;
  for (;;) {
    const part = await db.folders.step(plan.job, f);
    if (part.done) return { ...plan, id: part.folder };
    f = {
      hash: crypto.createHash("sha256").update(part.bytes).digest("hex"),
      rows: [{ at: "Line 1", text: part.bytes.toString() }],
    };
  }
}
test("recursive folder handles >40 files, deduplication, edits, moves, removal, reconnection and independent manual imports", async (t) => {
  const ctx = fixture(t);
  const leaf = path.join(ctx.nested, "ledger.txt");
  fs.writeFileSync(leaf, "old");
  for (let i = 0; i < 45; i++)
    fs.writeFileSync(path.join(ctx.root, i + ".txt"), "note " + i);
  fs.writeFileSync(path.join(ctx.root, "copy.txt"), "old");
  const { id, count, dirs } = await sync(ctx.db);
  assert.equal(count, 47);
  assert.equal(dirs, 2);
  assert.equal(ctx.db.all().length, 46);
  assert.equal(
    ctx.db.all().find((f) => f.name === "copy.txt" || f.name === "ledger.txt")
      .locations.length,
    2,
  );
  ctx.reopen();
  assert.equal((await sync(ctx.db, id)).changed, 0);
  fs.writeFileSync(leaf, "new");
  fs.unlinkSync(path.join(ctx.root, "copy.txt"));
  fs.renameSync(
    path.join(ctx.root, "1.txt"),
    path.join(ctx.nested, "moved.txt"),
  );
  const plan = await sync(ctx.db, id);
  assert.equal(plan.removed, 2);
  assert.equal(plan.changed, 2);
  assert.equal(
    ctx.db.all().find((f) => f.name === "ledger.txt").rows[0].text,
    "new",
  );
  assert.equal(
    ctx.db.all().some((f) => f.rows[0]?.text === "old"),
    false,
  );
  const saved = ctx.db.all().find((f) => f.name === "moved.txt");
  assert.match(saved.locations[0].path, /Q1\/receipts\/moved.txt/);
  const { locations, linkedOnly, ...manual } = saved;
  ctx.db.add([manual]);
  ctx.db.folders.remove(id);
  assert.equal(ctx.db.all().length, 1);
  assert.equal(fs.readFileSync(leaf, "utf8"), "new");
  await assert.rejects(ctx.db.folders.begin(id));
});
test("cancel, folder loss and stale reads cannot replace a last known good snapshot", async (t) => {
  const { db, root, nested } = fixture(t);
  const leaf = path.join(nested, "notes.txt");
  fs.writeFileSync(leaf, "before");
  const { id } = await sync(db);
  fs.writeFileSync(leaf, "after");
  let plan = await db.folders.begin(id);
  db.folders.cancel();
  await assert.rejects(db.folders.step(plan.job));
  plan = await db.folders.begin(id);
  fs.writeFileSync(leaf, "another version");
  await assert.rejects(db.folders.step(plan.job));
  fs.renameSync(root, root + "-offline");
  await assert.rejects(db.folders.begin(id));
  assert.equal(db.all()[0].rows[0].text, "before");
});
test("directory junctions do not expand the picker scope and oversized files retain metadata", async (t) => {
  const { db, base, root } = fixture(t);
  const outside = path.join(base, "elsewhere");
  fs.mkdirSync(outside);
  fs.writeFileSync(path.join(outside, "secret.txt"), "not selected");
  fs.symlinkSync(outside, path.join(root, "junction"), "junction");
  const file = path.join(root, "large.bin");
  fs.closeSync(fs.openSync(file, "w"));
  fs.truncateSync(file, 26 * 1024 * 1024);
  const plan = await sync(db);
  assert.equal(plan.skipped, 1);
  assert.equal(plan.count, 1);
  assert.equal(db.all()[0].metadataId, true);
  assert.equal(db.all()[0].rows.length, 0);
});
