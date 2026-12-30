const noise = new Set(
  "what when who from there the did we is are was were in to about and how with show me for of a i does my which on can you us at as it that".split(
    " ",
  ),
);
const tokens = (s) =>
  s.toLowerCase().match(/[\p{L}\d]+(?:[-_][\p{L}\d]+)*/gu) || [];
const identifier = (t) => /^[a-z]{1,12}[-_]?\d{2,12}$/i.test(t);
const lookup = new WeakMap();
function index(source) {
  if (lookup.has(source)) return lookup.get(source);
  const label = [source.name, ...(source.locations || []).map((x) => x.path)]
    .join(" ")
    .toLowerCase();
  const rows = source.rows.length
    ? source.rows
    : [{ text: source.note, at: "File" }];
  const postings = new Map();
  let length = 0;
  const lengths = rows.map((r, i) => {
    const list = tokens(r.text);
    length += list.length;
    for (const t of list) {
      if (t.length > 100 || noise.has(t)) continue;
      let matches = postings.get(t);
      if (!matches) {
        matches = [];
        postings.set(t, matches);
      }
      const prev = matches.at(-1);
      if (prev?.i === i) prev.tf++;
      else matches.push({ i, tf: 1 });
    }
    return list.length;
  });
  const entry = { rows, lengths, postings, length, label };
  lookup.set(source, entry);
  return entry;
}
export function ranked(files, query) {
  const q = query.trim().toLowerCase();
  const terms = [...new Set(tokens(q).filter((t) => !noise.has(t)))].slice(
    0,
    32,
  );
  const phrase = q.match(/"([^"]+)"/)?.[1];
  const indices = files.map(index);
  const ids = terms.filter(identifier);
  const n = indices.reduce((count, x) => count + x.rows.length, 0);
  const mean = indices.reduce((sum, x) => sum + x.length, 0) / (n || 1) || 1;
  const hits = [];
  const weights = terms.map((t) => {
    const docs = indices.reduce(
      (sum, x) => sum + (x.postings.get(t)?.length || 0),
      0,
    );
    return (
      Math.log(1 + (n - docs + 0.5) / (docs + 0.5)) * (identifier(t) ? 4 : 1)
    );
  });
  indices.forEach(({ rows, lengths, postings, label }, k) => {
    const f = files[k],
      scores = new Map();
    for (let j = 0; j < terms.length; j++) {
      for (const { i, tf } of postings.get(terms[j]) || []) {
        const score =
          (weights[j] * tf * 2.2) /
          (tf + 1.2 * (0.25 + (0.75 * lengths[i]) / mean));
        scores.set(i, (scores.get(i) || 0) + score);
      }
    }
    if (!q || (label.includes(q) && !identifier(q)) || phrase) {
      for (let i = 0; i < Math.min(rows.length, phrase ? rows.length : 80); i++)
        if (!scores.has(i)) scores.set(i, 0.1);
    }
    for (const [i, score] of scores) {
      const r = rows[i];
      const lower = r.text.toLowerCase();
      if (phrase && !lower.includes(phrase)) continue;
      if (ids.length && !tokens(lower).some((t) => ids.includes(t))) continue;
      const mark =
        phrase ??
        ids.find((t) => lower.includes(t)) ??
        terms.find((t) => lower.includes(t));
      const offset = mark ? lower.indexOf(mark) : 0;
      const start = Math.max(0, offset - 220);
      hits.push({
        f,
        r,
        score: score + (q && lower.includes(q) ? 3 : 0),
        excerpt: (start ? "…" : "") + r.text.slice(start, start + 730),
      });
    }
  });
  return hits
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.f.name.localeCompare(b.f.name) ||
        a.f.hash.localeCompare(b.f.hash) ||
        a.r.at.localeCompare(b.r.at, "en", { numeric: true }),
    )
    .slice(0, 80);
}
// Prefer coverage across sources. A single shared-ID expansion can find a supplier behind an order.
export function selectEvidence(files, hits, query) {
  const chosen = [],
    seen = new Set(),
    ids = new Set();
  const add = (h) => {
    if (
      h &&
      chosen.length < 6 &&
      !chosen.some((x) => x.r === h.r && x.f === h.f)
    ) {
      chosen.push(h);
      seen.add(h.f);
    }
  };
  add(hits[0]);
  for (const h of hits.slice(1)) {
    if (chosen.length >= 4) break;
    if (!seen.has(h.f)) add(h);
  }
  if (tokens(query).some(identifier)) {
    const initial = new Set(tokens(query));
    for (const h of chosen)
      for (const t of tokens(h.excerpt ?? h.r.text))
        if (identifier(t) && !initial.has(t)) ids.add(t);
    for (const id of [...ids].slice(0, 4)) {
      const other = ranked(files, id).find((h) => !seen.has(h.f));
      if (other) add(other);
    }
  }
  for (const h of hits) add(h);
  return chosen;
}
