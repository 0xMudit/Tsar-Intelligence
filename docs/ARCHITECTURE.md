# Windows beta architecture

The desktop beta uses Electron, Vite, React, TypeScript, shadcn/ui and Tailwind. The original Tauri proposal remains design history. The shell has a sandboxed renderer, an isolated preload bridge and a main process responsible for persistence, model execution and updates.

## Evidence flow

1. A browser file picker or drop supplies selected files. The renderer computes content SHA-256, extracts text and presents a preview. PDF.js uses a local worker. Papa Parse reads delimited rows. Office imports read selected XML parts. No macros are executed.
2. After confirmation, the preload bridge sends snapshots to the main process. SQLite stores serialized rows keyed by content hash in a transaction. A matching hash skips the file. A changed file creates another snapshot.
3. Search lazily indexes terms and row references by source object, ranks rows with BM25, checks quoted phrases and requires exact identifier tokens. A shared reference can bring a second document into the model context. File details expose the source hash. References use logical CSV rows with the header counted as row one, PDF pages, text lines and document paragraphs. The viewer shows extracted evidence. It does not store the original file.
4. The graph connects files through recurring structured references such as PO-472. It bounds the visible neighborhood and identifies shared text. This is a heuristic with no automatic entity merges.
5. For the documented ledger schema, explicit references and reversals drive the deterministic calculation. Incomplete evidence can require manual review. Broader accounting formats need separate tests.
6. Tsar Chat routes common workspace counts, file lists and payment questions to deterministic code. General prompts and explanations go to Qwen with up to six retrieved matches and three recent exchanges. The UI retains at most 40 turns in memory and resets when the source set or workspace changes. A pinned CPU runtime loads verified weights into a short-lived process restricted to loopback. There are no model tools or remote inference fallback.

## Connected folders and answers

Only the main process can obtain a root from the native directory picker. A job ID authorizes sequential reads of the enumerated files. The main process checks paths, file identity and size, and hashes the bytes. The sandboxed renderer uses the same parsers as manual import. The main process stages snapshots until a transaction replaces changed records and removes deleted paths. SQLite keeps folder membership separate from manual imports. The UI groups identical hashes and shows relative locations. The native root path stays in the local database.

The renderer requests a scan on startup and every 30 seconds, pausing while dialogs are open. File identity, size and timestamps determine which records need parsing. A lost root, failed scan or cancellation leaves the previous snapshot intact. A locked file can become metadata only and is retried. The UI clears chat after source changes and preserves the unsent draft. This is periodic refresh, so users can see older results between scans.

For recognized arithmetic questions, Tsar reads structured CSV, TSV, flat JSON or simple, single-sheet XLSX rows. Fixed-point arithmetic uses up to six fractional digits. It rejects unsupported filters, ambiguous sources and mixed currency amounts. Long result sets show up to 20 groups and six example citations. Model replies display completion counts and decoding rate returned by llama.cpp. Total time includes retrieval, model startup and generation.

## Boundaries and limitations

The personal workspace is single-user. SQLite is local and unencrypted. The example is rebuilt from fictional assets under `public/demo`. Import limits bound ordinary usage, but the beta has no hardened isolation for adversarial documents. Avoid untrusted files. Large batch parsing, building the in-memory index and phrase scans may affect responsiveness.

## Code map

| Path | Responsibility |
| --- | --- |
| `desktop/main.cjs`, `preload.cjs` | Desktop lifecycle, renderer policy, IPC |
| `desktop/store.cjs`, `desktop/folders.cjs`, `src/Folders.tsx` | SQLite snapshots, preferences and folder synchronization |
| `src/lib/retrieval.mjs`, `src/lib/analysis.mjs` | Term ranking, evidence selection and column calculations |
| `src/lib/data.ts`, `search.ts`, `reconcile.mjs` | Import, retrieval and ledger rules |
| `src/main.tsx`, `Graph.tsx`, `Investigate.tsx`, `Import.tsx` | Workspace, visual exploration, inspection and preview |
| `src/Chat.tsx`, `src/lib/chat.ts` | Conversation, prompt routing and context selection |
| `desktop/model.cjs`, `engine.cjs`, `src/Model.tsx` | Download, integrity checks, inference and model controls |
| `desktop/updates.cjs`, `scripts/manifest.cjs` | Signed GitHub Releases update channel |

For supported pictures, Chromium renders a bounded PNG and samples colors. A static Windows PowerShell script receives PNG bytes through standard input, runs Windows OCR locally and returns text. No file path or image data enters the command string. Images remain usable without OCR. Scanned PDF pages still need external OCR.

The beta does not implement visual subject recognition, shared workspaces, training on user data, a full ontology, a vector database or arbitrary database connectors.
