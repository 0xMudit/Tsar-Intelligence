// Compute over complete structured records, independent of the model context window.
const words = (s) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const tables = new WeakMap();
function fields(r) {
  if (r.fields) return r.fields;
  if (r.text.startsWith("{")) {
    try {
      const obj = JSON.parse(r.text);
      return Object.fromEntries(
        Object.entries(obj)
          .filter(([, v]) => v !== null && typeof v !== "object")
          .map(([k, v]) => [k, String(v)]),
      );
    } catch {
      return {};
    }
  }
  if (!/^Row \d+$/.test(r.at)) return {};
  const pairs = r.text.split("   |   ").map((x) => {
    const i = x.indexOf(": ");
    return i < 0 ? null : [x.slice(0, i), x.slice(i + 2)];
  });
  if (pairs.includes(null)) return {};
  return Object.fromEntries(pairs);
}
function table(f) {
  if (!tables.has(f)) {
    const rows = (
      /\.xlsx$/i.test(f.name) ? f.rows.filter((r) => r.fields) : f.rows
    ).map((r) => ({ r, values: fields(r) }));
    const keys = [
      ...new Set(rows.flatMap((x) => Object.keys(x.values))),
    ].filter((k) => words(k));
    tables.set(f, { f, rows, keys });
  }
  return tables.get(f);
}
// Resolve explicit foreign keys only. Never join records by similar names.
export function resolveParty(files, input) {
  const q = input.trim().toLowerCase();
  const question = q.match(
    /^(?:who (supplies|supplied|owns|manages)|(?:who|what|which) (?:is )?(?:the )?(supplier|vendor|customer|owner|manager|employee)(?: name)?(?: for| of| on)?) (?:order )?([a-z]{1,12}[-_]?\d{2,12})[?.!]*$/,
  );
  if (!question) return;
  const [, verb, noun, ref] = question;
  const role =
    noun ||
    {
      supplies: "supplier",
      supplied: "supplier",
      owns: "owner",
      manages: "manager",
    }[verb];
  const data = files.map(table);
  const relation = [];
  const normalize = (v) => v?.trim().toLowerCase();
  for (const { f, rows, keys } of data) {
    const references = keys.filter((k) =>
      [role, role + " id", role + " code"].includes(words(k)),
    );
    for (const { r, values } of rows) {
      if (!Object.values(values).some((v) => normalize(v) === ref)) continue;
      for (const k of references) {
        const id = values[k]?.trim();
        if (id && normalize(id) !== ref) relation.push({ f, r, id });
      }
    }
  }
  if (!relation.length) return;
  const label = role[0].toUpperCase() + role.slice(1);
  const links = relation.slice(0, 3);
  if (new Set(relation.map((x) => normalize(x.id))).size > 1)
    return {
      answer:
        "I found conflicting " +
        role +
        " references for " +
        ref.toUpperCase() +
        ". Check the linked records.",
      links,
    };
  const id = relation[0].id;
  const names = new Set();
  for (const { f, rows, keys } of data) {
    const nameKeys = keys.filter((k) =>
      [role + " name", "name"].includes(words(k)),
    );
    if (!nameKeys.length) continue;
    const references = keys.filter((k) =>
      [role, role + " id", role + " code"].includes(words(k)),
    );
    for (const { r, values } of rows) {
      if (!references.some((k) => normalize(values[k]) === normalize(id)))
        continue;
      for (const k of nameKeys) {
        const name = values[k]?.trim();
        if (!name || names.has(name)) continue;
        names.add(name);
        if (links.length < 6 && !links.some((x) => x.r === r))
          links.push({ f, r, id });
      }
    }
  }
  return {
    answer:
      label +
      " for " +
      ref.toUpperCase() +
      " · " +
      (names.size === 1 ? [...names][0] + " (" + id + ")" : id) +
      (names.size > 1
        ? "\nMultiple names share this reference. Check the linked records."
        : ""),
    links,
  };
}
export function analyze(files, input) {
  const op = input
    .toLowerCase()
    .match(
      /\b(sum|total|average|mean|avg|largest|highest|maximum|max|lowest|minimum|min|smallest)\b/,
    )?.[1];
  if (
    !op ||
    /\b(invoice|inv-\d+|reversals?|payments?|paid|files?|documents?|records?|lines?)\b/i.test(
      input,
    )
  )
    return;
  const q = " " + words(input) + " ";
  const by = q.match(/\b(?:by|per|grouped by) (.*)/)?.[1];
  const names = files.filter((f) =>
    input.toLowerCase().includes(f.name.toLowerCase()),
  );
  const eligible = (names.length ? names : files).map(table).flatMap((t) => {
    const match = t.keys.filter(
      (k) =>
        q.includes(" " + words(k) + " ") &&
        !(by + " ").startsWith(words(k) + " "),
    );
    return match.length ? [{ ...t, match }] : [];
  });
  if (!eligible.length) return;
  const reject = (answer) => ({
    answer,
    links: eligible.slice(0, 6).map(({ f }) => ({ f })),
  });
  if (eligible.length > 1)
    return reject(
      "More than one table matches. Include a file name so I use the right table.",
    );
  const { f, rows, keys, match } = eligible[0];
  if (match.length !== 1)
    return reject(
      "Please name one numeric field. I found " + match.join(", ") + ".",
    );
  if (f.note?.includes("different column count"))
    return reject(
      "Some rows have a different column count. Check the table before calculating.",
    );
  const key = match[0],
    group = by && keys.find((k) => (by + " ").startsWith(words(k) + " "));
  if (by && !group)
    return reject(
      "I could not identify the grouping field. Available fields in " +
        f.name +
        " include " +
        keys.slice(0, 8).join(", ") +
        ".",
    );
  // Restrict the grammar to avoid silently dropping conditions such as “only May”.
  let left = words(input.toLowerCase().replace(f.name.toLowerCase(), ""));
  for (const k of [key, group].filter(Boolean))
    left = (" " + left + " ").replace(" " + words(k) + " ", " ");
  if (
    left
      .replace(
        /\b(please|calculate|what|show|me|is|the|a|give|find|compute|sum|total|average|mean|avg|largest|highest|maximum|max|lowest|minimum|min|smallest|of|from|in|by|per|grouped|for|all|across)\b/g,
        "",
      )
      .trim()
  )
    return reject(
      "I can’t safely apply that filter. Ask for a single column, optionally grouped by another column.",
    );
  const currency =
    !/^(qty|quantity|units|count|stock|inventory|age)$/i.test(key) &&
    keys.find((k) => /^(currency|currency code)$/i.test(k));
  const units = currency
    ? [...new Set(rows.map((x) => x.values[currency]?.trim().toUpperCase()))]
    : [];
  if (currency && (units.length !== 1 || !units[0]))
    return reject(
      "This table mixes currencies or has missing currency labels. I won’t combine those amounts.",
    );
  const groups = new Map(),
    links = [];
  let missing = 0;
  for (const { r, values } of rows) {
    const raw = String(values[key] ?? "").trim();
    if (!raw) {
      missing++;
      continue;
    }
    if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,6})?$/.test(raw))
      return reject(
        "I can’t interpret " +
          key +
          " at " +
          r.at +
          " as a plain number. Check its format before calculating.",
      );
    const [whole, fraction = ""] = raw.replace(/,/g, "").split(".");
    const value =
      BigInt(whole) * 1000000n +
      (raw.startsWith("-") ? -1n : 1n) * BigInt(fraction.padEnd(6, "0"));
    const label = group ? String(values[group] ?? "").trim() || "(blank)" : "";
    const g = groups.get(label) ?? {
      total: 0n,
      count: 0n,
      high: value,
      low: value,
      highRow: r,
      lowRow: r,
    };
    g.total += value;
    g.count++;
    if (value > g.high) {
      g.high = value;
      g.highRow = r;
    }
    if (value < g.low) {
      g.low = value;
      g.lowRow = r;
    }
    groups.set(label, g);
    if (links.length < 6) links.push({ f, r });
  }
  if (!groups.size)
    return reject("There are no numeric values in " + key + ".");
  const high = /^(highest|max|maximum|largest)$/.test(op),
    low = /^(lowest|min|minimum|smallest)$/.test(op),
    avg = /^(average|mean|avg)$/.test(op);
  if (high || low) links.length = 0;
  const lines = [];
  for (const [label, g] of groups) {
    if (lines.length >= 20) break;
    const row = high ? g.highRow : low ? g.lowRow : null;
    if (row && links.length < 6) links.push({ f, r: row });
    const rounded =
      (g.total + (g.total < 0n ? -1n : 1n) * (g.count / 2n)) / g.count;
    const n = high ? g.high : low ? g.low : avg ? rounded : g.total;
    const abs = n < 0n ? -n : n;
    const frac = (abs % 1000000n)
      .toString()
      .padStart(6, "0")
      .replace(/0+$/, "");
    const display =
      (n < 0n ? "-" : "") +
      (abs / 1000000n).toLocaleString("en-US") +
      (frac ? "." + frac : "");
    lines.push(
      (label ? label + " · " : "") +
        display +
        (units.length ? " " + units[0] : "") +
        (row ? " · " + row.at : ""),
    );
  }
  const count = rows.length - missing;
  return {
    answer:
      (avg ? "Average" : high ? "Maximum" : low ? "Minimum" : "Total") +
      " " +
      key +
      (group ? " by " + group : "") +
      " in " +
      f.name +
      "\n" +
      lines.join("\n") +
      "\n" +
      count +
      " values checked · " +
      missing +
      " blank" +
      (groups.size > 20 ? " · first 20 groups shown" : "") +
      (avg ? " · up to 6 decimal places" : "") +
      (count > links.length ? " · selected evidence below" : ""),
    links,
  };
}
