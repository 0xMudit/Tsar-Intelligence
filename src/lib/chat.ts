import { picture } from "./image";
import { sizeLabel } from "./data";
import { analyze, resolveParty } from "./analysis.mjs";
import { selectEvidence } from "./retrieval.mjs";
import type { Source, Row } from "./data";
import { search } from "./search";
import { reconcile } from "./reconcile.mjs";

export type Link = { f: Source; r?: Row; excerpt?: string };
export type Turn = {
  question: string;
  answer: string;
  links: Link[];
  kind: "workspace" | "ledger" | "model" | "help" | "error" | "pending";
  scope?: Source[];
  invoice?: string;
  stats?: { tokens: number | null; speed: number | null; elapsed: number };
};
const formats: Record<string, string[]> = {
  image: ["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif"],
  photo: ["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif"],
  png: ["png"],
  jpg: ["jpg", "jpeg"],
  jpeg: ["jpg", "jpeg"],
  pdf: ["pdf"],
  csv: ["csv"],
  tsv: ["tsv"],
  json: ["json", "jsonl", "ndjson"],
  jsonl: ["jsonl", "ndjson"],
  pptx: ["pptx"],
  presentation: ["pptx", "odp"],
  odt: ["odt"],
  ods: ["ods"],
  odp: ["odp"],
  excel: ["xlsx", "xls"],
  xlsx: ["xlsx"],
  word: ["docx", "doc"],
  docx: ["docx"],
  markdown: ["md", "markdown"],
  text: ["txt"],
  txt: ["txt"],
  md: ["md"],
};
const plural = (n: number, label: string) =>
  n.toLocaleString() + " " + label + (n === 1 ? "" : "s");
const format = (f: Source) => f.name.split(".").pop()!.toLowerCase();
const finance =
  /\b(?:paid|pay|payments?|debits?|credits?|reversals?|balance|refunds?|net amount|how much)\b/i;
export function replyPlan(
  files: Source[],
  question: string,
  history: Turn[],
): Turn {
  const q = question.trim().toLowerCase();
  const prev = history.at(-1);
  const respond = (
    answer: string,
    kind: Turn["kind"],
    links: Link[] = [],
    extra: Partial<Turn> = {},
  ): Turn => ({ question, answer, kind, links, ...extra });
  const party = resolveParty(files, question);
  if (party)
    return respond(party.answer, "workspace", party.links, {
      scope: [...new Set<Source>(party.links.map((x: Link) => x.f))],
    });
  const calculated = analyze(files, question);
  if (calculated)
    return respond(calculated.answer, "workspace", calculated.links);
  const count = /\b(how many|number of|count|total)\b/.test(q);
  const fileWord = /\b(files?|sources?|documents?|uploads?|datasets?)\b/.test(
    q,
  );
  const recordWord = /\b(rows?|records?|entries|lines?)\b/.test(q);
  const listing =
    /\b(list|which|what|show|name|display|tell me|give me|do (we|i) have)\b/.test(
      q,
    );
  const type = q.match(
    /\b(image|photo|png|jpg|jpeg|pdf|csv|tsv|json|jsonl|pptx|presentation|odp|ods|odt|xlsx|excel|word|docx|md|markdown|text|txt)s?\b/,
  )?.[1];
  const named = files.filter((f) => q.includes(f.name.toLowerCase()));
  const follow =
    /\b(them|these|those|ones|of them|they|it|that file|this file|the first|the second|the third)\b/.test(
      q,
    );
  const scope = named.length
    ? named
    : type
      ? files.filter((f) => formats[type].includes(format(f)))
      : follow && prev?.scope
        ? prev.scope
        : files;
  const describe =
    /\b(tell me about|describe|summari[sz]e|explain|details (?:of|about|for)|overview of|what(?:'s| is) in|what do you see in)\b/.test(
      q,
    );
  if (
    describe &&
    (named.some((f) => picture.test(f.name)) ||
      (/\b(each|every|all|these|those|them|images?|photos?)\b/.test(q) &&
        (fileWord || type || follow)))
  ) {
    const selected =
      !named.length &&
      !type &&
      prev?.scope &&
      /\b(each|them|these|those)\b/.test(q)
        ? prev.scope
        : scope;
    if (!selected.length)
      return respond("I couldn't find files in this selection.", "workspace");
    const shown = selected.slice(0, 30);
    const lines = shown.map((f, i) => {
      const path = f.locations?.[0]?.path || f.name;
      const image = picture.test(f.name);
      const sample = f.rows
        .slice(0, 2)
        .map(
          (r) =>
            (r.at === "Recognized text" ? "Detected text · " : "") +
            r.text.trim().replace(/\s+/g, " "),
        )
        .join(" · ");
      const info = sample
        ? (image ? "" : plural(f.rows.length, "record") + " · ") +
          sample.slice(0, 260) +
          (sample.length > 260 ? "…" : "")
        : f.note || "Only file details are available.";
      return i + 1 + ". " + path + " · " + sizeLabel(f.size) + "\n" + info;
    });
    if (shown.some((f) => picture.test(f.name)))
      lines.push(
        "Image details come from pixel measurements and available text recognition. Check the original for text errors. I can’t identify people or objects.",
      );
    return respond(
      lines.join("\n"),
      "workspace",
      shown.map((f) => ({ f, r: f.rows[0] })),
      { scope: selected },
    );
  }
  const mention = q
    .match(
      /\b(?:mention(?:s|ing)?|contain(?:s|ing)?|include(?:s|ing)?|refer(?:s)? to)\s+(.+?)\s*[?.!]*$/,
    )?.[1]
    ?.replace(/^"|"$/g, "")
    .trim();
  if (mention && (fileWord || type) && (listing || count) && !recordWord) {
    const matches: Link[] = [];
    for (const f of scope) {
      const r = f.rows.find(
        (r) =>
          r.text.toLowerCase().includes(mention) &&
          (!/^[a-z]{1,12}[-_]?\d{2,12}$/.test(mention) ||
            r.text
              .toLowerCase()
              .match(/[\p{L}\d]+(?:[-_][\p{L}\d]+)*/gu)
              ?.includes(mention)),
      );
      if (r) matches.push({ f, r });
    }
    return respond(
      "I found " +
        plural(matches.length, "file") +
        " containing “" +
        mention +
        "” in the extracted text.",
      "workspace",
      matches.slice(0, 30),
      { scope: matches.map((m) => m.f) },
    );
  }
  const inventory =
    (count && (recordWord || fileWord || type)) ||
    (listing && (fileWord || type || (follow && prev?.scope))) ||
    (/\b(largest|biggest|smallest)\b/.test(q) && (fileWord || prev?.scope)) ||
    (type && prev?.scope && q.split(/\s+/).length < 5);
  if (
    inventory &&
    !/\b(mentions?|mentioning|contains?|containing|about|discuss|refer|summari[sz]e|describe|explain|matching|match|where|says?|include|related|named)\b/.test(
      q,
    ) &&
    !finance.test(q)
  ) {
    const rows = scope.reduce((n, f) => n + f.rows.length, 0);
    const names = type ? type.toUpperCase() + " file" : "file";
    const paths = scope.reduce((n, f) => n + (f.locations?.length ?? 0), 0);
    const filesLabel =
      plural(scope.length, names) +
      (paths > scope.length
        ? " (unique content across " + paths + " paths)"
        : "");
    const group = new Map<string, number>();
    for (const f of scope) {
      const key = format(f).toUpperCase();
      group.set(key, (group.get(key) || 0) + 1);
    }
    const breakdown = [...group].map(([name, n]) => n + " " + name).join(", ");
    const size = q.match(/\b(largest|biggest|smallest)\b/)?.[1];
    if (size && scope.length) {
      const f = scope.reduce((a, b) =>
        (size === "smallest" ? a.size <= b.size : a.size >= b.size) ? a : b,
      );
      return respond(
        f.name + " is the " + size + " at " + plural(f.size, "byte") + ".",
        "workspace",
        [{ f }],
        { scope: [f] },
      );
    }
    const answer = recordWord
      ? "There " +
        (rows === 1 ? "is " : "are ") +
        plural(rows, "extracted record") +
        " across " +
        filesLabel +
        "."
      : scope.length
        ? "You have " +
          filesLabel +
          " in " +
          (scope === files ? "this workspace" : "this selection") +
          "." +
          (type || group.size > 10 ? "" : " " + breakdown + ".")
        : type
          ? "There are no " + names + "s in this workspace."
          : "You have 0 files in this workspace. Choose Import data to add your first file.";
    return respond(
      answer,
      "workspace",
      scope.slice(0, 30).map((f) => ({ f })),
      { scope },
    );
  }
  if (
    /^(hi|hello|hey|help|what can you do|who are you)( tsar)?[\s.!?]*$/.test(q)
  )
    return respond(
      "I’m Tsar. I can count and list your files, find related records, or discuss a question with the local model. Try “How many files do we have?”",
      "help",
    );
  const invoice =
    q.match(/\binv-\d+\b/i)?.[0]?.toUpperCase() ??
    (prev?.invoice &&
    (/^(why|how so|what about (it|that)|explain (it|that)|show (me )?(the )?(proof|evidence|rows))\b/.test(
      q,
    ) ||
      finance.test(q))
      ? prev.invoice
      : undefined);
  const calc =
    invoice && reconcile(files, /\binv-\d+\b/i.test(q) ? q : invoice);
  if (calc)
    return respond(calc.summary + "\n" + calc.detail, "ledger", calc.records, {
      invoice,
    });
  const contextual =
    follow ||
    /^(why|and |what about|tell me more|what else|explain further)/.test(q);
  const evidence = named.length
    ? named
    : contextual && prev?.scope?.length
      ? prev.scope
      : files;
  const terms = q
    .replace(
      /\b(please|can|you|give|tell|summari[sz]e|describe|explain|file|files|records|more|this|that|its|it|them|those|they|list|our|have|do|which|what|each|contains?|containing|mention|include|all|why)\b/g,
      " ",
    )
    .trim()
    .replace(/^[?.,! ]+|[?.,! ]+$/g, "");
  const hits = terms ? search(evidence, terms) : [];
  if (!hits.length && contextual && prev?.links.length)
    for (const h of prev.links)
      if (h.r) hits.push({ f: h.f, r: h.r, score: 1 });
  if (
    !hits.length &&
    (named.length ||
      /summari[sz]e|overview|brief|summary/.test(q) ||
      (contextual && prev?.scope))
  ) {
    for (const f of evidence.slice(0, 6))
      if (f.rows[0]) hits.push({ f, r: f.rows[0], score: 1 });
  }
  const links: Link[] = selectEvidence(evidence, hits, terms);
  if (finance.test(q) || invoice)
    return respond(
      "I can’t verify a payment from these records. I need one matching INR ledger with explicit invoice and reversal references.",
      "ledger",
      links,
      { invoice },
    );
  if (
    !links.length &&
    (/\b(my|these|our|workspace|files?|documents?|records?|sources?)\b/.test(
      q,
    ) ||
      /\b[a-z]+[-_]\d+\b/.test(q)) &&
    !contextual
  )
    return respond(
      "I couldn’t identify supporting records. Try the file name or an exact reference like PO-472.",
      "help",
    );
  return respond("", "pending", links, {
    scope: links.length ? [...new Set(links.map((l) => l.f))] : undefined,
  });
}
export function contextFor(turn: Turn, history: Turn[]) {
  const evidence = turn.links
    .map(
      ({ f, r, excerpt }, i) =>
        "[" +
        (i + 1) +
        "] " +
        (f.locations?.[0]?.path ?? f.name).slice(-120) +
        " " +
        r?.at +
        " " +
        (excerpt ?? r?.text.slice(0, 730)),
    )
    .join("\n");
  const recent = history
    .filter((t) => t.kind !== "error" && t.kind !== "pending")
    .slice(-3)
    .map((t) => ({
      question: t.question.slice(0, 250),
      answer: t.answer.slice(0, 380),
    }));
  return { evidence, recent };
}
