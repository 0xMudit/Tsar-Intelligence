const fs = require("node:fs"),
  { execFileSync } = require("node:child_process");
const { version } = require("../package.json");
const {
  repository,
  authenticate,
  verifyBytes,
} = require("../desktop/updates.cjs");
const p = authenticate(
  JSON.parse(fs.readFileSync("release/tsar-win.json", "utf8")),
  version,
  "0.0.0",
);
verifyBytes(fs.readFileSync("release/" + p.file), p);
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
if (
  git("status", "--porcelain") ||
  git("rev-parse", "HEAD") !== git("rev-list", "-n", "1", "v" + version)
)
  throw Error("Release requires a clean checkout at the matching tag.");
execFileSync(
  "gh",
  [
    "release",
    "create",
    "v" + version,
    "release/" + p.file,
    "release/tsar-win.json",
    "--repo",
    repository,
    "--verify-tag",
    "--generate-notes",
    ...(version.includes("-") ? ["--prerelease"] : []),
  ],
  { stdio: "inherit" },
);
