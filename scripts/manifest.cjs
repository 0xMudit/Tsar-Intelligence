const fs = require("node:fs"),
  crypto = require("node:crypto");
const { version } = require("../package.json");
const { digest, authenticate } = require("../desktop/updates.cjs");
const file = "Tsar-Setup-" + version + ".exe";
const bytes = fs.readFileSync("release/" + file);
const payload = JSON.stringify({
  version,
  file,
  size: bytes.length,
  sha256: digest(bytes),
});
const envelope = {
  payload,
  signature: crypto
    .sign(null, Buffer.from(payload), require("./key.cjs")())
    .toString("base64"),
};
authenticate(envelope, version, "0.0.0");
fs.writeFileSync("release/tsar-win.json", JSON.stringify(envelope));
