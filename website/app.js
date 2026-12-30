const $ = (id) => document.getElementById(id);
const cases = [
  [
    "Who supplies PO-472?",
    "Juniper Paper (SUP-22) supplies paper for PO-472. The supplier directory lists Pune as its city.",
    [
      [
        "purchase-orders.csv · Row 2",
        "Order    PO-472\nSupplier    SUP-22\nDescription    Paper supplies\nInvoice    INV-104",
      ],
      [
        "suppliers.json · Item 1",
        '{"supplier":"SUP-22", "name":"Juniper Paper", "city":"Pune"}',
      ],
    ],
  ],
  [
    "Did we pay INV-104 twice?",
    "Two debits of ₹12,400 appear in the ledger. The bank reversed B29 on 8 May, leaving one net debit of ₹12,400.",
    [
      ["bank-may.csv · Row 18", "5 May 2026   A71   INV-104   Debit ₹12,400"],
      ["Row 23", "7 May 2026   B29   INV-104   Debit ₹12,400"],
      ["Row 24", "8 May 2026   R30   Reversal of B29   Credit ₹12,400"],
    ],
  ],
  [
    "Total units by region",
    "North sold 30 units and South sold 15. The calculation includes all three rows in sales.csv.",
    [["sales.csv · Rows 2–4", "Region,Units\nNorth,12\nSouth,15\nNorth,18"]],
  ],
];
const choices = document.querySelectorAll("[data-case]");
function show(index) {
  const [q, a, refs] = cases[index];
  $("question").textContent = q;
  $("answer").textContent = a;
  $("refs").replaceChildren();
  for (const [title, text] of refs) {
    const button = document.createElement("button");
    button.textContent = title + " ›";
    button.onclick = () => {
      $("locator").textContent = title;
      $("row").textContent = text;
      document.querySelector("dialog").showModal();
    };
    $("refs").append(button);
  }
  choices.forEach((el, i) =>
    el.setAttribute("aria-pressed", i === index ? "true" : "false"),
  );
}
choices.forEach((el, i) => (el.onclick = () => show(i)));
show(0);
$("theme").onclick = () => document.documentElement.classList.toggle("light");
$("copy").onclick = async () => {
  const code = document.querySelector("code");
  try {
    await navigator.clipboard.writeText(code.textContent.trim());
    $("status").textContent = "Checksum copied";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(code);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    $("status").textContent = "Checksum selected. Press Ctrl+C to copy.";
  }
};
