import { ranked } from "./retrieval.mjs";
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
  return ranked(files, query) as {
    f: Source;
    r: import("./data").Row;
    score: number;
    excerpt?: string;
  }[];
}
