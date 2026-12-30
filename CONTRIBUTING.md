# Contributing to Tsar

Make investigations easier to follow for a first-time user and faster to repeat for an experienced one. Start with the [epics](https://github.com/0xMudit/Tsar-Intelligence/issues?q=is%3Aissue%20label%3Aepic) and [milestones](https://github.com/0xMudit/Tsar-Intelligence/milestones). Review the [code of conduct](CODE_OF_CONDUCT.md) first.

## Help without writing code

Try the fictional workspace. Describe the task you attempted, where you hesitated, what you expected and which version you ran. Share fictional records only. For a proposed finding, include one small change in the evidence that should change the answer. Use the [security policy](SECURITY.md) for sensitive findings.

## Windows development

Use Windows x64, Node.js 24, npm and Git. Run these commands in PowerShell from your checkout.

```powershell
npm ci
node node_modules/electron/install.js
npm run runtime
npm test
npm run build
npm run smoke
npm start
```

The Electron installer uses its versioned cache. The runtime step verifies a pinned llama.cpp archive from GitHub. Search and the standard tests need no weights. The default smoke test uses a separate temporary profile with fictional fixtures. Running it opens and closes test windows. An optional full inference test uses the model already downloaded by Tsar.

```powershell
$env:TSAR_TEST_MODEL = '1'
npm run smoke
Remove-Item Env:TSAR_TEST_MODEL
```

## Submit a change

1. Fork the repository, create a short branch and link the story you are addressing.
2. Describe a user-visible outcome. Add a failing test or a repeatable manual case with a fictional fixture.
3. Keep file access narrow. Treat imported text as untrusted. Preserve page and row references and surface incomplete extractions.
4. Use shadcn/ui components in `src/components/ui` and theme tokens in `src/app.css`. Check keyboard navigation, focus return, 200% zoom and a narrow window. Provide both a guided and an efficient route where applicable.
5. Run the checks above. Include the actual results, limitations, before and after screenshots when useful, and a rollback note for storage changes. Format edited source with the installed Prettier.
6. Open a pull request. Never include real workspaces, credentials, model weights, release keys or unrelated generated artifacts.

Use [architecture notes](docs/ARCHITECTURE.md) for module boundaries. Runtime dependencies need a license and offline behavior review. Regenerate bundled notices with `node scripts/notices.cjs` after changing them. Submit only material you can license under [MIT](LICENSE). Third-party terms continue to apply.
