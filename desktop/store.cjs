const { DatabaseSync } = require("node:sqlite");
function openStore(file, picker, blocked) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS sources(hash TEXT PRIMARY KEY, payload TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS prefs(name TEXT PRIMARY KEY,value TEXT NOT NULL);`);
  const get = (k, defaultValue) =>
    db.prepare("SELECT value FROM prefs WHERE name=?").get(k)?.value ??
    defaultValue;
  function set(k, v) {
    db.prepare("INSERT OR REPLACE INTO prefs VALUES(?,?)").run(k, v);
  }
  function add(files) {
    if (!Array.isArray(files) || files.length > 40)
      throw Error("Choose up to 40 files.");
    db.exec("BEGIN IMMEDIATE");
    try {
      const put = db.prepare("INSERT OR IGNORE INTO sources VALUES(?,?)");
      let added = 0;
      for (const f of files) {
        if (
          !/^[0-9a-f]{64}$/.test(f.hash) ||
          typeof f.name !== "string" ||
          !Array.isArray(f.rows) ||
          f.rows.length > 10000 ||
          !f.rows.every(
            (r) => typeof r.text === "string" && typeof r.at === "string",
          )
        )
          throw Error("Invalid source");
        const json = JSON.stringify(f);
        if (Buffer.byteLength(json) > 6000000)
          throw Error("Source exceeds the extracted text limit.");
        added += put.run(f.hash, json).changes;
      }
      if (
        db
          .prepare(
            "SELECT count(*) AS n, sum(length(CAST(payload AS BLOB))) AS bytes FROM sources",
          )
          .get().bytes >
        48 * 1024 * 1024
      )
        throw Error(
          "Beta workspace limit reached (48 MB extracted). Remove a source first.",
        );
      db.exec("COMMIT");
      return added;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  const folders = require("./folders.cjs").folderService(db, picker, blocked);
  function all() {
    const manual = db
      .prepare("SELECT payload FROM sources ORDER BY rowid DESC")
      .all()
      .map((x) => JSON.parse(x.payload));
    const sources = new Map(manual.map((f) => [f.hash, f]));
    const roots = new Map(folders.list().map((f) => [f.id, f.name]));
    for (const e of folders.entries()) {
      const doc = JSON.parse(e.payload);
      const existing = sources.get(doc.hash);
      const source = existing ?? { ...doc, linkedOnly: true };
      (source.locations ??= []).push({
        id: e.folder,
        path: roots.get(e.folder) + "/" + e.relative,
      });
      sources.set(doc.hash, source);
    }
    return [...sources.values()];
  }
  return {
    folders,
    get,
    set,
    add,
    all,
    remove: (hash) =>
      db.prepare("DELETE FROM sources WHERE hash=?").run(hash).changes,
    close: () => db.close(),
  };
}
module.exports = { openStore };
