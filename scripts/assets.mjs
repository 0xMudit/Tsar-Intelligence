import fs from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import ico from "png-to-ico";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
const logo = fs
  .readFileSync("public/mark.svg", "utf8")
  .replace(
    "><path",
    '><rect width="36" height="36" rx="8" fill="#161817"/><path',
  );
const png = new Resvg(logo, { fitTo: { mode: "width", value: 256 } })
  .render()
  .asPng();
fs.writeFileSync("assets/tsar.ico", await ico(png));
const doc = await PDFDocument.create({ updateMetadata: false });
const p = doc.addPage([440, 560]),
  font = await doc.embedFont(StandardFonts.Helvetica);
[
  "JUNIPER PAPER",
  "INVOICE   INV-104",
  "3 May 2026    /    PO-472",
  "Paper supplies   x 100",
  "Total due    INR 12,400.00",
  "Supplier ID    SUP-22",
  "Fictional example for Tsar",
].forEach((text, i) =>
  p.drawText(text, {
    x: 36,
    y: 500 - i * 66,
    font,
    size: i === 0 ? 24 : 16,
    color: rgb(0.14, 0.2, 0.18),
  }),
);
fs.writeFileSync("public/demo/invoice-104.pdf", await doc.save());
const rows = ["Date,Reference,Memo,Debit,Credit,Currency"];
for (let i = 2; i <= 24; i++)
  rows.push(
    {
      18: "2026-05-05,A71,INV-104,12400,,INR",
      23: "2026-05-07,B29,INV-104,12400,,INR",
      24: "2026-05-08,R30,Reversal of B29,,12400,INR",
    }[i] ||
      "2026-05-" +
        (i < 18 ? "02" : "06") +
        ",TX" +
        (100 + i) +
        ",Office expenses," +
        250 * i +
        ",,INR",
  );
fs.writeFileSync("public/demo/bank-may.csv", rows.join("\n"));
