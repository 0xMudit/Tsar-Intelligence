// Only handle the documented ledger shape and explicit references.
export function reconcile(files, query) {
  const selected = query.toUpperCase().match(/\bINV-\d+\b/g);
  if (!selected || new Set(selected).size !== 1) return;
  const id = selected[0];
  if (!id) return;
  const ledgers = files.filter((f) =>
    f.rows.some(
      (r) =>
        r.text.startsWith("Date: ") &&
        r.text.includes(" |   Reference: ") &&
        r.text.includes(" |   Debit: ") &&
        r.text.includes(" |   Credit: "),
    ),
  );
  if (ledgers.length !== 1 || ledgers[0].note) return;
  const f = ledgers[0];
  const rows = f.rows.map((r) => ({
    r,
    fields: Object.fromEntries(
      r.text.split("   |   ").map((item) => item.split(": ")),
    ),
  }));
  const debits = rows.filter((x) => x.fields.Memo?.trim().toUpperCase() === id);
  if (
    !debits.length ||
    debits.some(
      (x) => !x.fields.Reference || !x.fields.Debit || x.fields.Credit,
    )
  )
    return;
  const ids = new Set(debits.map((x) => x.fields.Reference));
  if (
    ids.size !== debits.length ||
    rows.filter((x) => ids.has(x.fields.Reference)).length !== ids.size
  )
    return;
  const reversals = rows.filter(
    (x) =>
      x.fields.Memo?.startsWith("Reversal of ") &&
      ids.has(x.fields.Memo.slice(12)),
  );
  const all = [...debits, ...reversals];
  if (
    all.some(
      (x) =>
        x.fields.Currency !== "INR" ||
        !/^\d{1,10}(\.\d{1,2})?$/.test(x.fields.Debit || x.fields.Credit),
    )
  )
    return;
  if (
    reversals.some((x) => x.fields.Debit || !x.fields.Credit) ||
    new Set(reversals.map((x) => x.fields.Memo)).size !== reversals.length
  )
    return;
  const amount = (x) => {
    const [units, minor = ""] = (x.fields.Debit || x.fields.Credit).split(".");
    return Number(units) * 100 + Number(minor.padEnd(2, "0"));
  };
  if (
    reversals.some(
      (x) =>
        amount(x) !==
        amount(
          debits.find((d) => d.fields.Reference === x.fields.Memo.slice(12)),
        ),
    )
  )
    return;
  const sum = (xs) => xs.reduce((a, x) => a + amount(x), 0);
  const net = sum(debits) - sum(reversals);
  const rupees = (n) =>
    "₹" + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const outstanding = debits.length - reversals.length;
  const outcome =
    outstanding > 1
      ? "Possible duplicate payment. "
      : outstanding === 1
        ? "One net payment remains. "
        : "All matched debits were reversed. ";
  return {
    net,
    summary: id + " · " + rupees(net) + " net debit",
    detail:
      outcome +
      rupees(sum(debits)) +
      " debited − " +
      rupees(sum(reversals)) +
      " reversed. Only explicit INR references in this ledger are counted. Vendor receipt is unconfirmed.",
    records: all.map((x) => ({ f, r: x.r, score: 100 })),
  };
}
