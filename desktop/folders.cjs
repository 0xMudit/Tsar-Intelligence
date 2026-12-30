const path = require("node:path");
const fs = require("node:fs/promises");
const { randomUUID, createHash } = require("node:crypto");
const limit = 25 * 1024 * 1024;
const inside = (root, item) => {
  const rel = path.relative(root, item);
  return (
    rel !== ".." && !rel.startsWith(".." + path.sep) && !path.isAbsolute(rel)
  );
};
const identity = (stat) => String(stat.dev) + ":" + String(stat.ino);
const stamp = (s) => [identity(s), s.size, s.mtimeNs, s.ctimeNs].join(":");
const parsedStamp = (item) =>
  item.stamp +
  (/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(item.relative) ? ":image1" : "");
async function inspect(root, location, dir = false) {
  if (!inside(root, location)) throw Error("Outside selected folder");
  const s = await fs.lstat(location, { bigint: true });
  if (s.isSymbolicLink() || !(dir ? s.isDirectory() : s.isFile()))
    throw Error("Unsupported entry");
  if (path.relative(location, await fs.realpath(location)) !== "")
    throw Error("Redirected entry");
  return s;
}
async function scan(folder, blocked, signal) {
  const root = folder.root;
  if (identity(await inspect(root, root, true)) !== folder.identity)
    throw Error("Folder has been replaced");
  const files = [],
    skips = [],
    queue = [root];
  let dirs = 0;
  while (queue.length) {
    signal?.throwIfAborted();
    const current = queue.pop();
    const children = await fs.readdir(current, { withFileTypes: true });
    for (const item of children) {
      signal?.throwIfAborted();
      const file = path.join(current, item.name);
      const relative = path.relative(root, file).split(path.sep).join("/");
      if (
        item.isSymbolicLink() ||
        blocked.some((dir) => inside(dir, file)) ||
        (!item.isFile() && !item.isDirectory())
      ) {
        skips.push(relative);
        continue;
      }
      if (item.isDirectory()) {
        await inspect(root, file, true);
        queue.push(file);
        dirs++;
      } else {
        const info = await inspect(root, file);
        files.push({ relative, stamp: stamp(info), size: Number(info.size) });
      }
    }
  }
  return { files, skips, dirs };
}
async function readChecked(folder, item) {
  const file = path.join(folder.root, item.relative);
  const before = await inspect(folder.root, file);
  if (stamp(before) !== item.stamp) throw Error("File changed");
  if (item.size > limit) return null;
  const handle = await fs.open(file, "r");
  try {
    if (
      stamp(await handle.stat({ bigint: true })) !== item.stamp ||
      stamp(await inspect(folder.root, file)) !== item.stamp
    )
      throw Error("File replaced");
    const bytes = Buffer.alloc(item.size);
    let offset = 0;
    while (offset < item.size) {
      const { bytesRead } = await handle.read(
        bytes,
        offset,
        item.size - offset,
        offset,
      );
      if (!bytesRead) throw Error("Short read");
      offset += bytesRead;
    }
    if (stamp(await handle.stat({ bigint: true })) !== item.stamp)
      throw Error("File edited");
    return bytes;
  } finally {
    await handle.close();
  }
}
// The renderer receives opaque job IDs. Only the native picker can grant a root.
function folderService(db, picker, blocked = []) {
  db.exec(`CREATE TABLE IF NOT EXISTS linked_folders(id TEXT PRIMARY KEY,root TEXT UNIQUE,identity TEXT,updated INTEGER,summary TEXT);
 CREATE TABLE IF NOT EXISTS folder_entries(folder TEXT,relative TEXT,stamp TEXT,hash TEXT,payload TEXT,PRIMARY KEY(folder,relative));
 CREATE INDEX IF NOT EXISTS folder_hash ON folder_entries(hash);`);
  const roots = () =>
    db.prepare("SELECT * FROM linked_folders ORDER BY rowid").all();
  const rootById = (id) =>
    db.prepare("SELECT * FROM linked_folders WHERE id=?").get(id);
  const publicInfo = (f) => ({
    id: f.id,
    name: path.basename(f.root) || f.root,
    updated: f.updated,
    ...JSON.parse(f.summary || "{}"),
  });
  const list = () => roots().map(publicInfo);
  const entries = () =>
    db
      .prepare(
        "SELECT folder,relative,payload FROM folder_entries ORDER BY folder,relative",
      )
      .iterate();
  let pending = null;
  function cancel() {
    pending?.controller.abort();
    pending = null;
  }
  function remove(id) {
    if (!rootById(id)) throw Error("Unknown folder");
    if (pending?.folder.id === id) cancel();
    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare("DELETE FROM folder_entries WHERE folder=?").run(id);
      db.prepare("DELETE FROM linked_folders WHERE id=?").run(id);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  async function begin(id) {
    if (pending) throw Error("Sync in progress");
    let folder = id ? rootById(id) : null;
    if (id && !folder) throw Error("Folder disconnected");
    if (!id) {
      const chosen = await picker();
      if (!chosen) return null;
      const root = path.resolve(chosen);
      if (pending) throw Error("Sync in progress");
      if (blocked.some((x) => inside(x, root)))
        throw Error("Tsar app data cannot be linked");
      if (roots().some((x) => inside(root, x.root) || inside(x.root, root)))
        throw Error("Folder already covered");
      folder = {
        id: randomUUID(),
        root,
        identity: identity(await inspect(root, root, true)),
      };
    }
    const job = {
      id: randomUUID(),
      folder,
      controller: new AbortController(),
      stage: new Map(),
      cursor: 0,
      bytes: 0,
    };
    pending = job;
    try {
      const { files, skips, dirs } = await scan(
        folder,
        blocked,
        job.controller.signal,
      );
      if (job !== pending) throw Error("Cancelled");
      const old = new Map(
        db
          .prepare(
            "SELECT relative,stamp,length(CAST(payload AS BLOB)) AS bytes FROM folder_entries WHERE folder=?",
          )
          .all(folder.id)
          .map((x) => [x.relative, x]),
      );
      job.bytes = db
        .prepare(
          "SELECT COALESCE(sum(length(CAST(payload AS BLOB))),0) AS n FROM folder_entries WHERE folder<>?",
        )
        .get(folder.id).n;
      job.changes = [];
      for (const item of files) {
        const prev = old.get(item.relative);
        if (parsedStamp(item) === prev?.stamp) job.bytes += prev.bytes;
        else job.changes.push(item);
        old.delete(item.relative);
      }
      job.gone = [...old.keys()];
      job.summary = {
        count: files.length,
        dirs,
        skipped: skips.length,
        examples: skips.slice(0, 5),
      };
      return {
        job: job.id,
        name: path.basename(folder.root) || folder.root,
        ...job.summary,
        preview: files.slice(0, 8).map((x) => x.relative),
        changed: job.changes.length,
        removed: old.size,
      };
    } catch (e) {
      if (job === pending) cancel();
      throw e;
    }
  }
  function commit(job) {
    const f = job.folder;
    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare("INSERT OR REPLACE INTO linked_folders VALUES(?,?,?,?,?)").run(
        f.id,
        f.root,
        f.identity,
        Date.now(),
        JSON.stringify(job.summary),
      );
      const drop = db.prepare(
        "DELETE FROM folder_entries WHERE folder=? AND relative=?",
      );
      for (const rel of job.gone) drop.run(f.id, rel);
      const put = db.prepare(
        "INSERT OR REPLACE INTO folder_entries VALUES(?,?,?,?,?)",
      );
      for (const [rel, s] of job.stage)
        put.run(f.id, rel, s.stamp, s.hash, s.payload);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  async function step(id, parsed) {
    const job = pending;
    if (!job || job.id !== id || job.lock) throw Error("Expired sync job");
    job.lock = true;
    try {
      if (job.current) {
        if (
          !parsed ||
          parsed.hash !== job.current.hash ||
          !Array.isArray(parsed.rows) ||
          parsed.rows.length > 10000 ||
          !parsed.rows.every(
            (r) => typeof r.at === "string" && typeof r.text === "string",
          )
        )
          throw Error("Invalid parsed file");
        stage(job, job.current, parsed.rows, String(parsed.note || ""));
        job.current = null;
      }
      while (job.cursor < job.changes.length) {
        const item = job.changes[job.cursor++];
        let bytes;
        try {
          bytes = await readChecked(job.folder, item);
        } catch (e) {
          if (!["EACCES", "EPERM", "EBUSY"].includes(e.code)) throw e;
          item.unavailable = true;
          bytes = null;
        }
        if (pending !== job) throw Error("Cancelled");
        item.hash = createHash("sha256")
          .update(
            bytes ?? JSON.stringify([job.folder.id, item.relative, item.stamp]),
          )
          .digest("hex");
        if (bytes === null) {
          stage(
            job,
            item,
            [],
            item.unavailable
              ? "Metadata only. Access denied or file in use."
              : "Metadata only. Over the 25 MB extraction limit.",
          );
          continue;
        }
        job.current = item;
        return {
          done: false,
          name: path.basename(item.relative),
          bytes,
          index: job.cursor,
        };
      }
      if (pending !== job) throw Error("Cancelled");
      commit(job);
      pending = null;
      return { done: true, folder: job.folder.id };
    } catch (e) {
      if (job === pending) cancel();
      throw e;
    } finally {
      job.lock = false;
    }
  }
  function stage(job, item, rows, note) {
    const file = {
      name: path.basename(item.relative),
      hash: item.hash,
      rows,
      size: item.size,
      date: Date.now(),
      note,
      metadataId: item.size > limit || item.unavailable,
    };
    let payload = JSON.stringify(file);
    if (
      Buffer.byteLength(payload) > 6000000 ||
      job.bytes + Buffer.byteLength(payload) > 48 * 1024 * 1024
    ) {
      file.rows = [];
      file.note = "Metadata only. Folder text limit reached.";
      payload = JSON.stringify(file);
    }
    job.bytes += Buffer.byteLength(payload);
    job.stage.set(item.relative, {
      stamp: item.unavailable ? "retry" : parsedStamp(item),
      hash: item.hash,
      payload,
    });
  }
  return { list, begin, step, remove, cancel, entries };
}
module.exports = { folderService, scan, readChecked };
