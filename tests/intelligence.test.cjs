const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze, resolveParty } = require("../src/lib/analysis.mjs");
const { ranked, selectEvidence } = require("../src/lib/retrieval.mjs");

test("explicit foreign keys resolve names or disclose a conflicting directory", () => {
  const files = [
    source("orders.json", '{"order":"ABC-481","customer_id":"C-14"}'),
    source(
      "clients.json",
      '{"customer_id":"C-14","name":"Pine"}',
      '{"customer_id":"C-140","name":"Willow"}',
    ),
  ];
  const ask = () => resolveParty(files, "Who is the customer for ABC-481?");
  assert.match(ask().answer, /Pine \(C-14\)/);
  assert.equal(ask().links.length, 2);
  files.push(source("other.json", '{"customer_id":"C-14","name":"Ash"}'));
  assert.match(ask().answer, /Multiple names/);
});

function source(name, ...texts) {
  return {
    name,
    hash: name,
    note: "",
    rows: texts.map((text, i) => ({ at: "Line " + (i + 1), text })),
  };
}
const invoices = source(
  "log.ndjson",
  '{"department":"West","amount":0.1}',
  '{"department":"East","amount":-0.31}',
  '{"department":"West","amount":"0.20"}',
  '{"department":"Other","amount":null}',
);
test("decimal totals and grouped answers use every value, independently of the context window", () => {
  const result = analyze([invoices], "What is the total amount by department?");
  assert.match(
    result.answer,
    /West · 0\.3\nEast · -0\.31\n3 values checked · 1 blank/,
  );
  assert.equal(result.links.length, 3);
  assert.match(analyze([invoices], "average amount").answer, /\n-0\.003333\n/);
  const many = source("data.json", ...Array(300).fill('{"a":1}'));
  const sum = analyze([many], "total a");
  assert.match(sum.answer, /\n300\n/);
  assert.equal(sum.links.length, 6);
});
test("min and max cite the winning rows, including negative values", () => {
  assert.equal(analyze([invoices], "lowest amount").links[0].r.at, "Line 2");
  assert.equal(analyze([invoices], "highest amount").links[0].r.at, "Line 3");
});
test("ambiguous files, filters, malformed values and mixed currencies are not silently combined", () => {
  const cash = source(
    "cash.json",
    '{"amount":20,"currency":"USD"}',
    '{"amount":2,"currency":"INR"}',
  );
  assert.match(analyze([cash], "total amount").answer, /mixes currencies/);
  assert.match(
    analyze([invoices, cash], "total amount").answer,
    /More than one/,
  );
  assert.match(
    analyze([invoices, cash], "total amount in log.ndjson").answer,
    /\n-0\.01\n/,
  );
  assert.match(analyze([invoices], "total amount for West").answer, /filter/);
  assert.match(
    analyze([source("test.json", '{"units":"unknown"}')], "sum units").answer,
    /plain number/,
  );
});
test("term lookup isolates exact IDs and quoted phrases, including late page matches", () => {
  const file = source(
    "trips.txt",
    "order INV-1040",
    "x ".repeat(1000) + "order INV-104 with sea glass",
    "deep sea green",
  );
  const hits = ranked([file], "order INV-104");
  assert.equal(hits.length, 1);
  assert.match(hits[0].excerpt, /INV-104 with sea glass/);
  assert.equal(ranked([file], '"sea green"')[0].r.at, "Line 3");
  assert.equal(ranked([file], "INV-105").length, 0);
});
test("the evidence set expands an order into a matching supplier in a separate file", () => {
  const files = [
    source("orders", "PO-472 Supplier SUP-22"),
    source("vendors", "SUP-22 Juniper", "SUP-220 Willow"),
  ];
  const q = "Who supplies PO-472?";
  const links = selectEvidence(files, ranked(files, q), q);
  assert.deepEqual(
    links.map((x) => x.r.text),
    ["PO-472 Supplier SUP-22", "SUP-22 Juniper"],
  );
});
