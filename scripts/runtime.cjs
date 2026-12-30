const crypto = require("node:crypto"),
  fs = require("node:fs"),
  path = require("node:path");
const { unzipSync } = require("fflate");
const version = "b13465";
const url =
  "https://github.com/ggml-org/llama.cpp/releases/download/" +
  version +
  "/llama-" +
  version +
  "-bin-win-cpu-x64.zip";
async function prepare() {
  const archive = Buffer.from(await (await fetch(url)).arrayBuffer());
  if (
    crypto.createHash("sha256").update(archive).digest("hex") !==
    "0561a1aa8ec8f4ae3417f272be7ff2b9071460ba9e2baefce8b48203cdd33be5"
  )
    throw Error("Unexpected runtime digest");
  fs.mkdirSync("runtime", { recursive: true });
  const parts = unzipSync(archive);
  for (const [file, bytes] of Object.entries(parts)) {
    if (
      /^(ggml[\w-]*\.dll|llama(-server-impl|-common)?\.dll|llama-server\.exe|mtmd\.dll|libomp\.dll|LICENSE[\w.-]*)$/i.test(
        file,
      )
    )
      fs.writeFileSync(path.join("runtime", file), bytes);
  }
  if (!parts["llama-server.exe"]) throw Error("Runtime missing");
  console.log("Verified llama.cpp " + version);
}
prepare().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
