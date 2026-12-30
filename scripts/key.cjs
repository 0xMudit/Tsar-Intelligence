const { execFileSync } = require("node:child_process");
const crypto = require("node:crypto"),
  fs = require("node:fs"),
  path = require("node:path");
const pub = "desktop/update-public.pem";
const file = path.join(process.env.LOCALAPPDATA, "TsarRelease", "signer.dpapi");
function protect(data, method) {
  return execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      `Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd()); [Convert]::ToBase64String([System.Security.Cryptography.ProtectedData]::${method}($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser))`,
    ],
    { input: data.toString("base64"), windowsHide: true, encoding: "utf8" },
  ).trim();
}
if (require.main === module) {
  if (fs.existsSync(file) || fs.existsSync(pub))
    throw Error("Refusing to overwrite release keys.");
  const pair = crypto.generateKeyPairSync("ed25519");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    protect(
      pair.privateKey.export({ type: "pkcs8", format: "der" }),
      "Protect",
    ),
    { flag: "wx" },
  );
  fs.writeFileSync(
    pub,
    pair.publicKey.export({ type: "spki", format: "pem" }),
    { flag: "wx" },
  );
}
module.exports = () =>
  crypto.createPrivateKey({
    key: Buffer.from(
      protect(
        Buffer.from(fs.readFileSync(file, "utf8"), "base64"),
        "Unprotect",
      ),
      "base64",
    ),
    format: "der",
    type: "pkcs8",
  });
