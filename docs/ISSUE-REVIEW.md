# Issue review at the start of beta 0.2

Reviewed 49 issues against the published 0.1.0-beta.2 implementation and the available tests. Three stories met the acceptance criteria. The eight epics and 38 other stories remain open. New work in the local 0.2 preview needs separate verification before closing additional stories.

| Completed | Evidence |
| --- | --- |
| [#12 Contributor setup and reporting](https://github.com/0xMudit/Tsar-Intelligence/issues/12) | MIT license, contribution guide, security reporting instructions and community policies |
| [#19 Windows regression CI](https://github.com/0xMudit/Tsar-Intelligence/issues/19) | [Windows checks](https://github.com/0xMudit/Tsar-Intelligence/actions/runs/52688550740) and a deliberate wrong expected total that failed the named test locally |
| [#36 Invoice reversal](https://github.com/0xMudit/Tsar-Intelligence/issues/36) | Reversal removal and restoration, duplicate imports, unrelated IDs, ambiguous reversals, currency checks and reopened evidence |

## Open work by epic

| Epic | Open stories | Examples of remaining acceptance work |
| --- | --- | --- |
| #1 Product and UX | #9, #13, #14, #15, #45 | Measure success with independent users, including keyboard access and recovery after mistakes. |
| #2 Desktop and onboarding | #16, #17, #18, #20, #35 | Verify error contracts and zoom, add independent workspaces, unify commands and support reset and cancellation across workflows. |
| #3 Ingestion | #22, #23, #24, #25, #26 | Retain original page context, support column mapping, verify exact search across restarts and review missing or replaced sources. |
| #4 Knowledge graph | #27, #29, #30, #31, #32 | Explain paths, review and undo proposed links and invalidate findings when source versions change. |
| #5 Local AI | #33, #39, #41, #44, #48 | Test resource failure, disclose truncated evidence, validate generated claims and compare answers and rankings to labeled cases. |
| #6 Investigations | #34, #37, #38, #40, #42 | Preserve search context and investigation state, compare subscriptions, synchronize timeline views and preview redacted exports. |
| #7 Privacy and reliability | #10, #21, #28, #43, #46 | Verify consent boundaries, offline diagnostics, recovery under disk pressure and removal of derived data. |
| #8 Testing and distribution | #11, #47, #49 | Add a machine-readable expected-answer manifest, benchmark target hardware and obtain Windows publisher signing. Update-manifest verification is already implemented. |

The 0.2 preview focuses on #22, #25, #26 and #39. Folder sync replaces an edited file's current snapshot. Removing a file from a reachable folder drops its indexed copy. When a whole folder is offline Tsar keeps the last successful snapshot and warns the user. Per-file history and manual relinking remain open under #26.
