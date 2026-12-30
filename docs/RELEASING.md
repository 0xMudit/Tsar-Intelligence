# Releasing Tsar for Windows

The updater reads published GitHub Releases for `0xMudit/Tsar-Intelligence`, including prereleases. It selects a newer semantic version with a signed manifest. A push or a tag alone cannot update a desktop.

## Prepare a candidate

Use the trusted Windows signing account and a clean checkout. Review the release diff and pinned dependency lock. Update the package and lockfile versions together and update the changelog. Run the contributor checks and verify the demo offline. Run the optional local inference check with fictional data.

The public verification key is in `desktop/update-public.pem`. The matching private key is protected by Windows DPAPI for the signing account in `%LOCALAPPDATA%\TsarRelease\signer.dpapi`. Keep it out of Git, CI artifacts and support logs. Protect the Windows profile and arrange recovery before relying on this channel. Copying only the encrypted file to a new account will not restore signing access. Never replace a live trust key silently. Loss of access may require a manually installed new trust root.

```powershell
npm run runtime
npm run dist
node scripts/verify-release.cjs
```

This produces the NSIS installer and `release/tsar-win.json`. The manifest signature covers the version, filename, length and SHA-256. The build does not provide Windows Authenticode signing. Test first install, existing profile upgrade, model retention, offline start and uninstall on a disposable Windows machine. Publish known limitations with the release.

## Publish only after approval

Create and push the reviewed commit and matching version tag, for example `v0.1.0-beta.1`. On that clean tagged checkout, build the candidate and run `npm run release` to publish both verified files using GitHub CLI. The command creates a public release and marks prerelease versions accordingly. Keep release permissions and credentials limited to trusted maintainers.

## Client behavior

The packaged app checks after launch and every six hours. Settings allows manual checks and disabling automatic checks. The client rejects older versions, malformed metadata, wrong signatures and altered installers. A verified update is staged for exit or immediate restart. Test a real two-version upgrade before announcing unattended delivery. For a rollback, ship a corrected higher version after review. Never instruct users to disable verification.
