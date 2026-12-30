const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const { Transform } = require("node:stream");
const spec = {
  name: "Qwen2.5 0.5B Instruct · Q2_K",
  file: "qwen2.5-0.5b-instruct-q2_k.gguf",
  size: 415182688,
  hash: "9ee36184e616dfc76df4f5dd66f908dbde6979524ae36e6cefb67f532f798cb8",
  url: "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/",
};
async function valid(file) {
  if (!fs.existsSync(file) || fs.statSync(file).size !== spec.size)
    return false;
  const h = crypto.createHash("sha256");
  for await (const buf of fs.createReadStream(file)) h.update(buf);
  return h.digest("hex") === spec.hash;
}
async function download(file, progress, signal) {
  if (await valid(file)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".partial";
  let n = fs.existsSync(tmp) ? fs.statSync(tmp).size : 0;
  if (n >= spec.size) n = 0;
  const r = await fetch(spec.url + spec.file, {
    headers: n ? { Range: "bytes=" + n + "-" } : {},
    signal,
  });
  if (!r.ok || !r.url.startsWith("https://"))
    throw Error("Model download HTTP " + r.status);
  if (r.status === 200) n = 0;
  else if (!r.headers.get("content-range")?.startsWith("bytes " + n + "-"))
    throw Error("Invalid download range");
  let last = -1;
  const meter = new Transform({
    transform(chunk, _, cb) {
      n += chunk.length;
      if (n > spec.size) return cb(Error("Unexpected model size"));
      const p = Math.floor((100 * n) / spec.size);
      if (p !== last) {
        progress(p);
        last = p;
      }
      cb(null, chunk);
    },
  });
  await pipeline(
    r.body,
    meter,
    fs.createWriteStream(tmp, { flags: n ? "a" : "w" }),
    { signal },
  );
  if (!(await valid(tmp))) {
    fs.unlinkSync(tmp);
    throw Error("Model integrity check failed");
  }
  fs.renameSync(tmp, file);
}
module.exports = { spec, download, valid };
if (require.main === module) {
  const file = path.join(process.env.APPDATA, "Tsar", "models", spec.file);
  download(
    file,
    (p) => {
      if (!(p % 10)) console.log(p + "%");
    },
    AbortSignal.timeout(1200000),
  )
    .then(() => console.log("Verified", file))
    .catch((e) => {
      console.error(e.message, e.cause?.code);
      process.exitCode = 1;
    });
}
