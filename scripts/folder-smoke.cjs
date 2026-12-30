const { _electron } = require("playwright-core");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  assert = require("node:assert/strict");
// Match the full path returned by the native picker even when TEMP uses a short alias.
const dir = fs.realpathSync.native(
  fs.mkdtempSync(path.join(os.tmpdir(), "tsar-folders-")),
);
const profile = path.join(dir, "profile"),
  root = path.join(dir, "Sales"),
  nested = path.join(root, "East");
fs.mkdirSync(profile);
fs.mkdirSync(nested, { recursive: true });
fs.mkdirSync("screens", { recursive: true });
const write = (file, text) => fs.writeFileSync(path.join(nested, file), text);
write("sales.csv", "Region,Units\nNorth,12\nSouth,15\nNorth,18");
write(
  "readme.txt",
  Buffer.from(
    "\ufeffContact VENDOR-242 about the emerald shipment.",
    "utf16le",
  ),
);
write(
  "suppliers.jsonl",
  '{"name":"Pine","id":"VENDOR-242"}\n{"name":"Ash","id":"VENDOR-400"}',
);
const { zipSync, strToU8 } = require("fflate");
write(
  "slides.pptx",
  zipSync({
    "ppt/slides/slide1.xml": strToU8(
      "<slide><p>Summer sales forecast</p></slide>",
    ),
  }),
);
write(
  "stock.xlsx",
  zipSync({
    "xl/worksheets/sheet1.xml": strToU8(
      '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Stock</t></is></c></row><row r="2"><c r="A2"><v>23</v></c></row><row r="3"><c r="A3"><v>14</v></c></row></sheetData></worksheet>',
    ),
  }),
);
const { Resvg } = require("@resvg/resvg-js");
write(
  "sample.png",
  new Resvg(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="220"><rect width="800" height="220" fill="white"/><text x="40" y="135" font-family="Arial" font-size="72" fill="black">SUMMER SALES</text></svg>',
  )
    .render()
    .asPng(),
);
const launch = () =>
  _electron.launch({
    args: ["."],
    env: { ...process.env, TSAR_TEST_PROFILE: profile, TSAR_TEST_MODEL: "" },
    timeout: 50000,
  });
(async () => {
  let app = await launch();
  try {
    // Replace only the operating-system picker in this isolated development instance.
    await app.evaluate(({ dialog }, location) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [location],
      });
    }, root);
    const page = await app.firstWindow();
    page.setDefaultTimeout(18000);
    page.on("pageerror", (e) => console.error(e));
    const btn = (name) => page.getByRole("button", { name, exact: true });
    const send = async (text) => {
      const prompt = page.getByRole("textbox", { name: "Message Tsar" });
      await prompt.fill(text);
      await prompt.press("Enter");
    };
    await btn("Import data").click();
    await page.getByRole("button", { name: /Connect a folder/ }).click();
    await btn("Choose folder").click();
    await page.getByText(/6 files · 1 subfolders?/).waitFor();
    await page.screenshot({ path: "screens/folder-choice.png", scale: "css" });
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Connect folder" })
      .click();
    await page.getByText("Connected folders").waitFor();
    await page.locator("tbody tr").first().waitFor();
    assert.equal(await page.locator("tbody tr").count(), 6);
    assert.equal(await page.getByText("Metadata", { exact: true }).count(), 0);
    await page.waitForTimeout(400);
    await page.screenshot({ path: "screens/folders.png", scale: "css" });
    await btn("Tsar Chat").click();
    await send("How many images do we have?");
    await page.getByText(/You have 1 IMAGE file/).waitFor();
    await send("tell me about each file");
    await page.getByText(/800 × 220 px/).waitFor();
    console.log(
      "Picture test",
      await page.locator(".chat-answer").last().innerText(),
    );
    await send("Total units by region");
    await page.getByText(/North · 30/).waitFor();
    await page.getByText(/South · 15/).waitFor();
    await page.screenshot({ path: "screens/table-chat.png", scale: "css" });
    await send("Which files mention VENDOR-242?");
    await page.getByText(/I found 2 files containing/).waitFor();
    await send("Total stock in stock.xlsx");
    await page.getByText("37", { exact: true }).waitFor();
    await page
      .getByRole("textbox", { name: "Message Tsar" })
      .fill("Draft stays here");
    write("sales.csv", "Region,Units\nNorth,20\nNorth,70");
    write("new.txt", "Crimson Magnolia");
    fs.unlinkSync(path.join(nested, "slides.pptx"));
    console.log(
      "Waiting for automatic refresh after edit, addition and removal",
    );
    await page
      .getByText("What would you like to know?")
      .waitFor({ timeout: 75000 });
    assert.equal(
      await page.getByRole("textbox", { name: "Message Tsar" }).inputValue(),
      "Draft stays here",
    );
    await send("Total units by region");
    await page.getByText(/North · 90/).waitFor();
    await page.keyboard.press("Control+k");
    await page.getByPlaceholder("Search local records…").fill("Magnolia");
    await page.getByText("new.txt · Line 1").waitFor();
    await page.keyboard.press("Escape");
    await app.close();
    app = await launch();
    const next = await app.firstWindow();
    next.setDefaultTimeout(20000);
    await next.getByRole("button", { name: /Data sources/ }).click();
    await next.getByText("Connected folders").waitFor();
    await next.getByRole("button", { name: "Disconnect", exact: true }).click();
    await next.getByRole("button", { name: "Disconnect folder" }).click();
    await next.getByText("Your workspace is ready").waitFor();
    assert.ok(fs.existsSync(path.join(nested, "sales.csv")));
    console.log(
      "PASS: nested import, per-group totals, auto-refresh, deletion, search, persistence and disconnect",
    );
  } catch (e) {
    const p = app.windows()[0];
    if (p) {
      console.log((await p.locator("body").innerText()).slice(-1300));
      await p.screenshot({ path: "screens/folder-error.png", scale: "css" });
    }
    throw e;
  } finally {
    await app.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
