const path = require("node:path");
const { execFileSync } = require("node:child_process");
module.exports = async (ctx) => {
  const exe = path.join(ctx.appOutDir, "Tsar.exe");
  const build = require("semver").parse(require("../package.json").version);
  const version = [
    build.major,
    build.minor,
    build.patch,
    build.prerelease[1] ?? 0,
  ].join(".");
  execFileSync(
    path.resolve("node_modules/electron-winstaller/vendor/rcedit.exe"),
    [
      exe,
      "--set-icon",
      path.resolve("assets/tsar.ico"),
      "--set-file-version",
      version,
      "--set-product-version",
      version,
      "--set-version-string",
      "FileDescription",
      "Tsar Intelligence",
      "--set-version-string",
      "ProductName",
      "Tsar",
      "--set-version-string",
      "CompanyName",
      "Tsar Intelligence contributors",
      "--set-version-string",
      "LegalCopyright",
      "Tsar Intelligence contributors",
    ],
    { windowsHide: true },
  );
};
