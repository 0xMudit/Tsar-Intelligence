const fs = require("node:fs"),
  path = require("node:path");
const names = [
  "react",
  "react-dom",
  "scheduler",
  "tailwindcss",
  "tw-animate-css",
  "radix-ui",
  "lucide-react",
  "class-variance-authority",
  "clsx",
  "tailwind-merge",
  "@fontsource-variable/bricolage-grotesque",
  "@fontsource-variable/jetbrains-mono",
  "papaparse",
  "fflate",
  "pdfjs-dist",
  "semver",
  "electron",
];
const seen = new Set(),
  licenses = new Map();
function add(name, base = process.cwd()) {
  let dir = path.join(base, "node_modules", name);
  if (!fs.existsSync(path.join(dir, "package.json")))
    dir = path.resolve("node_modules", name);
  if (!fs.existsSync(path.join(dir, "package.json")) || seen.has(dir)) return;
  seen.add(dir);
  const pkg = JSON.parse(
    fs.readFileSync(path.join(dir, "package.json"), "utf8"),
  );
  const file = fs.readdirSync(dir).find((x) => /^licen[cs]e(\..+)?$/i.test(x));
  const license = file
    ? fs
        .readFileSync(path.join(dir, file), "utf8")
        .trim()
        .replace(/[ \t]+$/gm, "")
    : pkg.license;
  licenses.set(license, [
    ...(licenses.get(license) || []),
    name + " " + pkg.version,
  ]);
  if (name !== "electron")
    for (const dep of Object.keys(pkg.dependencies || {})) add(dep, dir);
}
names.forEach((x) => add(x));
fs.writeFileSync(
  "notices/runtime.txt",
  [...licenses]
    .map(([text, list]) => list.sort().join(", ") + "\n\n" + text + "\n")
    .join("\n----------------------------------------\n\n"),
);
