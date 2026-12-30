const { execFile } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const script = fs.readFileSync(path.join(__dirname, "read-image.ps1"), "utf8");
let running = false;
function recognize(png) {
  if (
    process.platform !== "win32" ||
    running ||
    typeof png !== "string" ||
    png.length > 16000000 ||
    !png.startsWith("iVBORw0KGgo")
  )
    return null;
  running = true;
  return new Promise((resolve) => {
    const child = execFile(
      path.join(
        process.env.SystemRoot,
        "System32",
        "WindowsPowerShell",
        "v1.0",
        "powershell.exe",
      ),
      ["-NoProfile", "-NonInteractive", "-Command", script],
      {
        windowsHide: true,
        timeout: 15000,
        maxBuffer: 500000,
        encoding: "utf8",
      },
      (error, out) => {
        resolve(error ? null : out.trim().slice(0, 100000));
      },
    );
    child.stdin.on("error", () => resolve(null));
    child.stdin.end(png);
  }).finally(() => {
    running = false;
  });
}
module.exports = { recognize };
