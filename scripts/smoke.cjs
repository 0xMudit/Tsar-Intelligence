const { _electron } = require("playwright-core");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  assert = require("node:assert/strict");
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tsar-test-"));
fs.mkdirSync("screens", { recursive: true });
const run = () =>
  _electron.launch({
    args: ["."],
    env: { ...process.env, TSAR_TEST_PROFILE: profile },
    timeout: 25000,
  });
(async () => {
  let app = await run();
  try {
    const page = await app.firstWindow();
    page.on("console", (m) => console.log(m.text().slice(0, 220)));
    page.on("pageerror", (e) => console.error(e));
    page.setDefaultTimeout(25000);
    await page.locator("tbody tr").first().waitFor();
    await page.waitForTimeout(350);
    console.log((await page.locator("body").innerText()).slice(0, 900));
    await page.screenshot({ path: "screens/overview.png", scale: "css" });
    await page.getByText("invoice-104.pdf").first().waitFor();
    const button = (name) => page.getByRole("button", { name, exact: true });
    await button("Use light theme").click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: "screens/light.png", scale: "css" });
    await button("Settings").click();
    await page.getByRole("dialog").waitFor();
    await page.waitForTimeout(350);
    await page.screenshot({ path: "screens/settings.png", scale: "css" });
    await page.keyboard.press("Escape");
    await button("Use dark theme").click();
    await button("Tsar Chat").click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: "screens/welcome.png", scale: "css" });
    const prompt = page.getByRole("textbox", { name: "Message Tsar" });
    const send = async (q) => {
      await prompt.fill(q);
      await prompt.press("Enter");
    };
    await send("how many files we have?");
    await page.getByText(/You have 5 files in this workspace/).waitFor();
    assert.match(
      await page.locator(".metrics").first().innerText(),
      /0 model tokens.*ms/,
    );
    await send("How many of them are CSVs?");
    await page.getByText(/You have 2 CSV files/).waitFor();
    await send("List them");
    assert.equal(
      await page.locator(".exchange").last().locator(".evidence-link").count(),
      2,
    );
    await button("Overview").click();
    await button("Tsar Chat").click();
    assert.equal(await page.locator(".exchange").count(), 3);
    await page.screenshot({ path: "screens/chat.png", scale: "css" });
    await button("New chat").click();
    await button("Did we pay INV-104 twice?").click();
    await page.getByText("INV-104 · ₹12,400 net debit").waitFor();
    await page.screenshot({ path: "screens/ask.png", scale: "css" });
    await page.getByText(/One net payment remains/).waitFor();
    assert.equal(await page.getByText(/Qwen · verify/).count(), 0);
    await page.locator(".evidence-link").first().click();
    await page.locator(".selected").waitFor();
    await page.keyboard.press("Escape");
    await button("New chat").click();
    await send("Who supplies PO-472?");
    await page.getByText(/Juniper Paper \(SUP-22\)/).waitFor();
    assert.equal(await page.locator(".evidence-link").count(), 2);
    if (process.env.TSAR_TEST_MODEL) {
      await button("New chat").click();
      await send("Describe the order PO-472 in one short sentence.");
      await page.getByText(/Qwen · verify/).waitFor({ timeout: 145000 });
      console.log(
        "Local model reply:",
        (await page.locator(".chat-answer").last().innerText()).slice(0, 260),
      );
      const stats = await page.locator(".metrics").last().innerText();
      console.log("Measured generation", stats);
      assert.match(stats, /[1-9][0-9]* output tokens.*[0-9.]+ tok\/s/);
      await send("Tell me more about it");
      await page
        .getByText(/Qwen · verify/)
        .nth(1)
        .waitFor({ timeout: 145000 });
      await button("New chat").click();
      await send("Write a greeting in French.");
      await page.getByText(/Qwen · verify/).waitFor({ timeout: 145000 });
      console.log(
        "General reply:",
        (await page.locator(".chat-answer").last().innerText()).slice(0, 260),
      );
    }
    await button("Example workspace").click();
    await page.getByRole("menuitem", { name: "My workspace" }).click();
    await button("Tsar Chat").click();
    assert.equal(await page.locator(".exchange").count(), 0);
    await send("How many files do we have?");
    await page.getByText(/You have 0 files/).waitFor();
    await button("Import data").click();
    await page
      .locator("input[type=file]")
      .setInputFiles([
        "public/demo/bank-may.csv",
        "public/demo/invoice-104.pdf",
        "public/demo/suppliers.json",
      ]);
    await button("Import 3 files").click();
    await page.getByText("3 files imported", { exact: false }).waitFor();
    await button("Tsar Chat").click();
    await send("how many files we have?");
    await page.getByText(/You have 3 files in this workspace/).waitFor();
    await button("Import data").click();
    await page
      .locator("input[type=file]")
      .setInputFiles("public/demo/bank-may.csv");
    await page.getByText(/Already added/).waitFor();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+k");
    await page.getByPlaceholder("Search local records…").fill("INV-104");
    await page.getByText("INV-104 · ₹12,400 net debit").waitFor();
    await page.keyboard.press("Escape");
    await app.close();
    app = await run();
    const next = await app.firstWindow();
    await next
      .getByText("3 sources", { exact: false })
      .waitFor({ timeout: 10000 });
    assert.equal(await next.locator("tbody tr").count(), 3);
    await next
      .getByRole("button", { name: "Actions for bank-may.csv" })
      .click();
    await next.getByText("Remove", { exact: true }).click();
    await next.getByRole("button", { name: "Remove source" }).click();
    await next
      .getByText("2 sources", { exact: false })
      .waitFor({ timeout: 5000 });
    const { zipSync, strToU8 } = require("fflate");
    const office = (name, key, xml) => ({
      name,
      mimeType: "application/zip",
      buffer: Buffer.from(zipSync({ [key]: strToU8(xml) })),
    });
    await next.getByRole("button", { name: "Import data" }).click();
    await next.locator("input[type=file]").setInputFiles([
      office(
        "sample.docx",
        "word/document.xml",
        '<w:document xmlns:w="urn:example"><w:p><w:r><w:t>DOC-473</w:t></w:r></w:p></w:document>',
      ),
      office(
        "table.xlsx",
        "xl/worksheets/sheet1.xml",
        '<worksheet><row r="2"><c r="A2" t="inlineStr"><is><t>TEST-399</t></is></c></row></worksheet>',
      ),
      {
        name: "data.tsv",
        mimeType: "text/tab-separated-values",
        buffer: Buffer.from("Item\tLocation\nBOX-410\tPune"),
      },
      {
        name: "unknown.bin",
        mimeType: "application/octet-stream",
        buffer: Buffer.from([0, 1, 2, 255]),
      },
    ]);
    for (const text of ["DOC-473", "TEST-399", "BOX-410", "Metadata only"]) {
      await next
        .getByRole("dialog")
        .getByText(text, { exact: false })
        .first()
        .waitFor({ timeout: 8000 });
    }
    await next.keyboard.press("Escape");
    assert.equal(await next.locator("tbody tr").count(), 2);
    console.log(
      "PASS: chat counts, filtered follow-up, workspace isolation, first run, evidence, calculation, import, duplicate detection, persistence and removal.",
    );
  } finally {
    await app.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
