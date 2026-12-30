<img src="public/mark.svg" alt="Tsar elephant" width="80">

# Tsar Intelligence

**Follow a question across your files. Check every finding against the original.**

Tsar is a local-first Windows application for individuals and small businesses. Import files, explore shared references and open the extracted records behind a finding.

**Beta 0.2 · Windows x64 · MIT**

[Download Tsar for Windows](https://github.com/0xMudit/Tsar-Intelligence/releases/download/v0.2.0-beta.1/Tsar-Setup-0.2.0-beta.1.exe) · [Release notes](https://github.com/0xMudit/Tsar-Intelligence/releases/tag/v0.2.0-beta.1)

The installer is unsigned by Windows Authenticode. Windows may show an unknown publisher warning. Check the installer SHA-256 against the release notes before running. Start with fictional records. The local database is unencrypted.

## Connect a folder

Choose **Data sources → Connect folder → Choose folder**, review the folder and confirm. Tsar includes hidden files and nested folders. It skips links, junctions and its own profile directories. While open it checks connected folders every 30 seconds. Use **Refresh** to check immediately. Changes replace the indexed copy and clear previous chat context. A failed scan keeps the last successful snapshot with a warning. **Disconnect** removes the folder’s records and leaves originals and separate imports alone.

**Tsar Chat** shows generated output tokens, generation speed when available, and total elapsed time. A direct calculation uses zero model tokens. Try “Tell me about each file”, “Which files mention PO-472?” or, with a table containing Region and Units, “Total units by region”. Ask for sum, average, minimum or maximum on a named column. Include the file name when more than one table matches. Check the linked evidence before acting on an answer.

## Try the beta

Open **Example workspace → Tsar Chat** and send “How many files do we have?” Then ask “How many of them are CSVs?” or “List them.” Open any file chip to inspect the extracted text. Press **Enter** to send, **Shift + Enter** for a new line, or **New chat** to clear the conversation.

Ask “Did we pay INV-104 twice?” Inspect row 24 to see the reversal. Use **Ctrl K** to find a record or **Ctrl O** to import files into **My workspace**. Select a node in the graph to check its evidence.

For general chat and local explanations, choose **Settings → Download Qwen**. Tsar downloads the [Qwen2.5 0.5B Instruct Q2_K model](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) directly from Hugging Face, verifies the 415 MB file and uses a bundled llama.cpp CPU runtime. Try “Who supplies PO-472?” The model gets up to six matches and three recent exchanges. Treat generated answers as drafts. File counts and the example payment calculation work without a model.

Chat stays in memory for this session. Switching workspaces, changing the source set or restarting clears it. Use the sun or moon in the top bar to switch between the light and dark variants of [Vescrow 1.2 by Abdulmuiz Adelaja](https://tweakcn.com/themes/cml5dyjea000004jr66ytcg0l).

| Input | Beta behavior |
| --- | --- |
| PNG, JPEG, BMP, GIF, WebP and AVIF | Image size, orientation and sampled colors. Windows OCR reads visible text when available. Check recognition errors against the original. The model cannot identify subjects. |
| Text PDFs | Extracted pages, up to 200 pages. Scanned images need external OCR. |
| CSV, TSV, JSON, JSONL and NDJSON | Logical rows or JSON items. The first delimited row supplies headers. |
| PPTX, ODT, ODS and ODP | Slide text or paragraphs. Embedded media and visual layouts are excluded. |
| Text | UTF-8 or UTF-16 with a byte order mark. |
| DOCX and XLSX | Paragraphs and raw cell values. No macro execution or formula evaluation. |
| Other files | Readable UTF-8 text when possible. Otherwise filename, size and fingerprint only. |

Manual imports accept up to 40 files per batch. Folder connections have no 40-file batch limit. Extraction limits are 25 MB and 10,000 records per file. Manual imports and connected folders each have a 48 MiB snapshot budget. Large or unsupported files in connected folders may have metadata only. Identical contents share a single search result with their paths. Manual imports of changed versions remain separate until removed. Use the original file to confirm extracted text and layout.

## Run from source

Use Windows x64 with Node.js 24 and npm.

```powershell
npm ci
node node_modules/electron/install.js
npm run runtime
npm start
```

Run `npm test`, `npm run build`, `npm run smoke` and `npm run smoke:folders` to verify this branch. `npm run preview` creates an unpacked Windows build under `release/beta-0.2/win-unpacked`. It uses a separate Tsar Preview profile and disables app updates.

Regular packaged builds check for signed GitHub updates at startup and every six hours, including beta releases. Disable automatic checks in Settings for offline use. Model downloads are separate. See [release instructions](docs/RELEASING.md) for publishing a version.

[Implementation](docs/ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [Help](SUPPORT.md) · [Changelog](CHANGELOG.md)

[Example investigation](#example-investigation) · [Architecture](#architecture) · [Roadmap](#roadmap) · [Research](#research)

## Example investigation

**Did we pay invoice INV-104 twice?** A bookkeeper imports one invoice and a bank export. These records are fictional.

| Source | Date | Evidence |
| --- | --- | --- |
| invoice-104.pdf, page 1 | 3 May | Juniper Paper issued INV-104 for ₹12,400. |
| bank.csv, row 18 | 5 May | Debit of ₹12,400, reference A71, memo INV-104. |
| bank.csv, row 23 | 7 May | Debit of ₹12,400, reference B29, memo INV-104. |
| bank.csv, row 24 | 8 May | Credit of ₹12,400, reversal of B29. |

**Expected finding** — Two debits reference INV-104. The bank reversed B29 on 8 May. The net debit is ₹24,800 − ₹12,400 = **₹12,400**, equal to the invoice amount. These rows show one net payment. They do not establish that the vendor received it.

Remove row 24 and the answer should change to **possible duplicate payment**. Restore it and the review flag should clear. Import the same CSV twice and the total should stay the same.

This is the first test for Tsar. One small change in the evidence should change the conclusion, and a user should be able to see why.

## One workspace, two audiences

The following experience goals describe the broader roadmap. The beta supports the invoice example using a specific ledger schema. General reconciliation, corrections, timelines and export remain planned.

| Who | Question | What Tsar should show |
| --- | --- | --- |
| Individual | Which subscriptions went up this quarter? | A before-and-after comparison with links to both charges and any change in billing frequency. |
| Researcher | Where do these reports disagree? | Side-by-side passages with dates, units and definitions highlighted. |
| Small business | Which invoices might have been paid twice? | A review queue with payments, reversals and unresolved matches. |
| Operations team | Which customer orders depend on a delayed shipment? | A path from the shipment through purchase orders and parts to affected orders. |

The first desktop release targets one user per workspace. Shared workspaces would require separate access controls and a review of how permissions apply to derived information.

## How an investigation should feel

1. **Import** selected files. Preview the fields, flag parsing errors and keep the originals unchanged.
2. **Ask** a question or open a saved investigation. Start with a short answer and a list of unresolved questions.
3. **Inspect** the timeline, table or relationship graph. Selecting a finding should open the original page or row beside it.
4. **Correct** a proposed match. Keep a history of what changed and rerun affected calculations.
5. **Export** a brief with its sources, assumptions and unresolved conflicts. Preview exactly what leaves the workspace.

## Architecture

The proposed design separates evidence, calculations and model suggestions. A local language model can propose that two names refer to the same supplier. A reviewer can accept or reject the link. Code computes the totals.

```mermaid
flowchart TD
    A["Selected PDFs and CSVs"] --> B["Parse and retain source locations"]
    B --> C["Local evidence store"]
    C --> D["Text search and SQL"]
    C --> E["Entity and event graph"]
    D --> F["Evidence for the question"]
    E --> F
    F --> G["Local model drafts an explanation"]
    F --> H["Rules check amounts and dates"]
    G --> I["Review findings beside sources"]
    H --> I
    I --> J["Record corrections and refresh affected links"]
    J --> C
```

### Original desktop proposal

The beta uses Electron, React, shadcn/ui and SQLite with an isolated preload bridge. The table preserves the original design options for comparison. See [the implementation notes](docs/ARCHITECTURE.md) for the current stack.

| Layer | First choice | Design constraint |
| --- | --- | --- |
| Desktop | Tauri 2, Rust, React and TypeScript | Ship a signed Windows installer first. Keep file access in the native layer. |
| Storage | SQLite with FTS5 and indexed relationship tables | Keep one database per workspace. Preserve source versions, page numbers and row identifiers. |
| Inference | llama.cpp with a compatible quantized model | Support CPU inference. Offer an optional model download with size, license and hardware requirements shown first. |
| Retrieval | BM25 and exact ID lookup, then optional embeddings | Start with a measurable baseline. Add semantic retrieval only if it improves recall on representative questions. |
| Analytics | Typed SQL queries and Rust functions | Use integer minor units for money, separate currencies and retain the original date text for ambiguous dates. |

The installer should include the runtime and a small fictional demo. Search and arithmetic should work without a model. Users should be able to import compatible weights offline. No account, cloud database or hosted model should be required for local analysis.

### Data structures and algorithms

- **Source tracking.** Store each claim with its source version, page or row, extraction method and review status. Use a content fingerprint to detect repeat imports. Keep distinct transactions even when their values match.
- **Entity resolution.** Group plausible matches by normalized identifiers before comparing names. Show why records matched, preserve competing candidates and support undo. A similar name alone should never silently merge two suppliers.
- **Relationship queries.** Store typed edges with forward and reverse indexes. Use bounded breadth-first search for questions such as which orders depend on a supplier. Show the actual path and flag truncated results.
- **Change detection.** Compare recurring charges within a currency and billing cycle. Use a rolling median and median absolute deviation only when enough observations exist. Flag unusual values for review.
- **Local ML.** Evaluate an optional match-ranking model on reviewed examples, with separate training and evaluation records. Let users opt in to learning from corrections. Measure false merges and missed matches against simple rules.
- **Large collections.** Test graph community summaries for broad questions across many documents. Compare their accuracy, indexing time and memory cost with direct retrieval before making them a default.

## Privacy and reliability goals

- Index only explicitly selected sources. Treat document text as untrusted data and prevent it from issuing commands or triggering network calls.
- Keep imports, prompts, indexes and corrections on the device by default. Make model downloads explicit and test the entire analysis workflow offline.
- Distinguish facts from inferences. When records disagree, show both. When evidence is missing, say what would resolve the question.
- Remove derived text, vectors and unsupported links when a source is removed. Invalidate affected summaries and identify any remaining evidence.
- Keep the first version read-only toward source systems. Require review before exporting anything.

## Roadmap

| Milestone | Completion test |
| --- | --- |
| 01 · Evidence viewer | Import a text PDF and CSV, search an invoice ID and open the correct page and row offline. |
| 02 · Reconciliation | Pass the example above, including the missing reversal and repeat import cases. Test unrelated invoices with identical amounts. |
| 03 · Local assistant | Generate a cited explanation, reject unsupported claims and preserve the numerical result with inference switched off. |
| 04 · Investigation tools | Switch between graph and timeline, undo an incorrect link and show which findings changed. |
| 05 · Desktop preview | Install on a clean Windows machine without a developer toolchain. Publish measured RAM, disk use and indexing time alongside the signed installer. |

## Research

These public materials inform the design. Tsar is an independent project with no affiliation with Palantir. The proposed implementation reflects our own design choices.

| Reading | Design question for Tsar |
| --- | --- |
| [A Brief Analysis of Palantir Gotham, BigDIA 2024](https://ieeexplore.ieee.org/document/10808897) | How can a graph, timeline and table share the same underlying objects? |
| [Björn Karlsson, A world of Palantir](https://doi.org/10.1080/1369118X.2024.2410255) | How can users challenge categories and relationships that shape what they see? |
| [Palantir engineering, Connecting AI to Decisions](https://blog.palantir.com/connecting-ai-to-decisions-with-the-palantir-ontology-c73f7b0a1a72) | What decision does each view help the user make? |
| [Wes Field, How Palantir Foundry’s Ontology Deploys Data Science to the Front Line](https://blog.palantir.com/how-palantir-foundrys-ontology-deploys-data-science-to-the-front-line-7a9679bdfd01) | How should corrections and outcomes inform evaluation? |
| [Papadakis et al., A Survey of Blocking and Filtering Techniques for Entity Resolution](https://arxiv.org/abs/1905.06167) | How can candidate selection reduce work without missing real matches? |
| [Edge et al., From Local to Global](https://arxiv.org/abs/2404.16130) | When do graph summaries improve answers across a collection? |

Implementation references · [Tauri Windows packaging](https://v2.tauri.app/distribute/windows-installer/) · [SQLite FTS5](https://www.sqlite.org/fts5.html) · [llama.cpp](https://github.com/ggml-org/llama.cpp)

## Feedback and licensing

Useful issues describe a question, a **fictional** set of records, the expected answer and one change that should reverse it. Please keep private files, customer details, credentials and real financial records out of public issues.

Tsar is licensed under [MIT](LICENSE). Third-party software and model weights retain [their own terms](NOTICE.md).
