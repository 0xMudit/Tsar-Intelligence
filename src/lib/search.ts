import type { Source } from "./data";
export function references(files: Source[]) {
  const ids = new Map<string, Set<Source>>();
  for (const f of files)
    for (const row of f.rows) {
      for (const m of row.text.matchAll(
        /\b(?:[a-z]{1,12}[-_]\d{2,12}|[a-z]{1,4}\d{2,10})\b/gi,
      )) {
        const key = m[0].toUpperCase();
        if (!ids.has(key)) {
          if (ids.size >= 20000) continue;
          ids.set(key, new Set());
        }
        ids.get(key)!.add(f);
      }
    }
  return [...ids]
    .filter(([, set]) => set.size >= 2)
    .sort((a, b) => b[1].size - a[1].size);
}
export function search(files: Source[], query: string) {
  const q = query.toLowerCase().trim();
  const tokens = q.match(/[\p{L}\d]+(?:[-_][\p{L}\d]+)*/gu) || [];
  const words = tokens.filter(
    (w) =>
      ![
        "what",
        "when",
        "who",
        "from",
        "there",
        "the",
        "did",
        "we",
        "is",
        "are",
        "was",
        "were",
        "in",
        "to",
        "about",
        "and",
        "how",
        "with",
        "show",
        "me",
        "for",
        "of",
        "a",
        "i",
        "does",
        "my",
      ].includes(w),
  );
  const matches = [];
  const exact = /^[a-z]{1,12}[-_]?[0-9]{2,12}$/.test(q);
  for (const f of files) {
    const rows = f.rows.length ? f.rows : [{ at: "File", text: f.note }];
    for (const r of rows) {
      const hay = (r.text + " " + f.name).toLowerCase();
      if (exact && !hay.split(/[^a-z0-9_-]+/).includes(q)) continue;
      let score = hay.includes(q) ? 10 : 0;
      for (const w of words) if (hay.includes(w)) score += /\d/.test(w) ? 5 : 1;
      if (score) matches.push({ f, r, score });
    }
  }
  return matches.sort((a, b) => b.score - a.score).slice(0, 80);
}
