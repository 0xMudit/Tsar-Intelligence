# Windows beta architecture

The desktop beta uses Electron, Vite, React, TypeScript, shadcn/ui and Tailwind. The original Tauri proposal remains design history. The shell has a sandboxed renderer, an isolated preload bridge and a main process responsible for persistence, model execution and updates.

## Evidence flow

1. A browser file picker or drop supplies selected files. The renderer computes content SHA-256, extracts text and presents a preview. PDF.js uses a local worker. Papa Parse reads delimited rows. Office imports read selected XML parts. No macros are executed.
2. After confirmation, the preload bridge sends snapshots to the main process. SQLite stores serialized rows keyed by content hash in a transaction. A matching hash skips the file. A changed file creates another snapshot.
3. Search ranks in-memory records by phrase and token matches. File details expose the source hash. References use logical CSV rows with the header counted as row one, PDF pages, text lines and document paragraphs. The viewer shows extracted evidence. It does not store the original file.
4. The graph connects files through recurring structured references such as PO-472. It bounds the visible neighborhood and identifies shared text. This is a heuristic with no automatic entity merges.
5. For the documented ledger schema, explicit references and reversals drive the deterministic calculation. Incomplete evidence can require manual review. Broader accounting formats need separate tests.
6. Ask Tsar routes common workspace counts, file lists and payment questions to deterministic code. General prompts and explanations go to Qwen with up to six retrieved matches and three recent exchanges. The UI retains at most 40 turns in memory and resets when the source set or workspace changes. A pinned CPU runtime loads verified weights into a short-lived process restricted to loopback. There are no model tools or remote inference fallback.

## Boundaries and limitations

The personal workspace is single-user. SQLite is local and unencrypted. The example is rebuilt from fictional assets under `public/demo`. Import limits bound ordinary usage, but the beta has no hardened isolation for adversarial documents. Avoid untrusted files. Large batch parsing and linear search may affect responsiveness.

## Code map

| Path | Responsibility |
| --- | --- |
| `desktop/main.cjs`, `preload.cjs` | Desktop lifecycle, renderer policy, IPC |
| `desktop/store.cjs` | SQLite snapshots and preferences |
| `src/lib/data.ts`, `search.ts`, `reconcile.mjs` | Import, retrieval and ledger rules |
| `src/main.tsx`, `Graph.tsx`, `Investigate.tsx`, `Import.tsx` | Workspace, visual exploration, inspection and preview |
| `src/Chat.tsx`, `src/lib/chat.ts` | Conversation, prompt routing and context selection |
| `desktop/model.cjs`, `engine.cjs`, `src/Model.tsx` | Download, integrity checks, inference and model controls |
| `desktop/updates.cjs`, `scripts/manifest.cjs` | Signed GitHub Releases update channel |

The beta does not implement general OCR, shared workspaces, training on user data, a full ontology, a vector database or arbitrary database connectors.
