# Security policy

The current Windows beta is experimental. Use fictional or low-sensitivity data. Security fixes target the latest beta. Older builds do not have a separate maintenance branch.

## Report privately

If GitHub shows **Security → Report a vulnerability**, use that private form. If unavailable, open an issue titled **Private security contact requested** with only the affected version and a request for a private channel. Wait for a maintainer to arrange a private report before sharing details. Never include exploit details, production records, credentials or signing material in a public issue.

In the private report, include the affected build, OS, impact, fictional reproduction steps, expected behavior and suggested mitigations. Maintainers should acknowledge privately, coordinate fixes and agree on disclosure timing before publication.

## Trust boundaries

- Tsar saves extracted text, filenames, source hashes and preferences in a local SQLite file. It does not encrypt that database. Device access and backup controls matter.
- Search works offline. Optional model downloads contact Hugging Face. Packaged builds check GitHub for updates by default. Disable automatic checks in Settings to stop future checks.
- A bundled inference process binds to loopback for one request with a temporary credential and exits afterward. Model output is a draft. Verify claims against the underlying files.
- Deleting a snapshot removes it from the active database. It cannot remove external backups, exported copies or the original. Uninstall preserves app data.
- The update client validates the project signature and installer digest. The beta has no Windows publisher certificate. A first installation and subsequent updates have different trust paths.

See [release management](docs/RELEASING.md) for signing key handling.
