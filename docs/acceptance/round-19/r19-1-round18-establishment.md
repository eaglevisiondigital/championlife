# R19-1 Round 18 GitHub evidence

## GitHub refs read during Round 19

| Ref | SHA |
| --- | --- |
| `main` | [`b77be3c225f3abd687abb73a84e48e574ee6f977`](https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977) |
| `codex/sowgo-dashboard-verification-20261129` | [`a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`](https://github.com/eaglevisiondigital/championlife/commit/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83) |
| `codex/r2-7-sowgo-hosted-20261129` | [`1349171af7593e781c00103c93e356b3014b5b1a`](https://github.com/eaglevisiondigital/championlife/commit/1349171af7593e781c00103c93e356b3014b5b1a) |
| `codex/registration-relationship-only-20261128` | [`94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`](https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f) |
| `codex/r18-1-round17-establishment` | [`8d8ad64c437ea9abae82fd1543d998e66d1cc820`](https://github.com/eaglevisiondigital/championlife/commit/8d8ad64c437ea9abae82fd1543d998e66d1cc820) |
| `codex/r18-2-pr179-completion` | [`2bcedec50ca3a8f1c17d0efeaa91d92484c6af5d`](https://github.com/eaglevisiondigital/championlife/commit/2bcedec50ca3a8f1c17d0efeaa91d92484c6af5d) |
| `codex/r18-3-pr178-scope-paths` | [`06c11433be3a2745cde03fc3c579b0742bf88db3`](https://github.com/eaglevisiondigital/championlife/commit/06c11433be3a2745cde03fc3c579b0742bf88db3) |
| `codex/r18-4-minden-closeout` | [`68a43999e4bcbe2265b7fbffebb4b1eb2db2d5a5`](https://github.com/eaglevisiondigital/championlife/commit/68a43999e4bcbe2265b7fbffebb4b1eb2db2d5a5) |
| `codex/r18-5-named-access` | [`72976136439568adac9bd8a61fd4a5d4f87f5ae5`](https://github.com/eaglevisiondigital/championlife/commit/72976136439568adac9bd8a61fd4a5d4f87f5ae5) |
| `codex/r18-6-closeout-consolidation` | [`cf5fdcd9f811e50f9fe5af872a795578d79f5833`](https://github.com/eaglevisiondigital/championlife/commit/cf5fdcd9f811e50f9fe5af872a795578d79f5833) |

PR #179 merged into the integration branch at `a5b87829`. PR #181 merged that branch into `main` at `b77be3c` on November 30 at 3:41 p.m. CST. [PR #179](https://github.com/eaglevisiondigital/championlife/pull/179) · [PR #181](https://github.com/eaglevisiondigital/championlife/pull/181)

`git merge-tree` reproduced `b6ede1f32267325ca754826b81101f9da486bacb`. The GitHub candidate merge commit `f903b4f` and squash commit `b77be3c` resolve to that same tree. The comparison and `git diff --check` exited successfully. Candidate workflow conclusions were `success` for [Shared Platform Gate 0 native upgrade](https://github.com/eaglevisiondigital/championlife/actions/runs/46418739224), [Isolated Outreach candidate](https://github.com/eaglevisiondigital/championlife/actions/runs/46418739197), and [NMI Friday integration candidate](https://github.com/eaglevisiondigital/championlife/actions/runs/46418739423). The [separate hosted Chromium job](https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640) recorded an HTTP 200 and passing synthetic dashboard checks against the PR #181 preview. GitHub returned empty workflow and combined status lists for the exact squash SHA. The Round 18 record also reports zero check runs on that SHA. [Candidate tree](https://github.com/eaglevisiondigital/championlife/commit/f903b4fcc6ea66f0794dee67a2474eb773dc0eb0) · [Squash checks](https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977/checks)

PR #178 is open and unmerged at `94f0ec3`; its current head has a successful earlier Outreach workflow and preview status. The separate refreshed Round 18 scope candidates `a006d81` and `6a6293a` each failed two jobs at the protected-page assertion. [PR #178](https://github.com/eaglevisiondigital/championlife/pull/178) · [Head workflow](https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326) · [Refreshed scope record](https://github.com/eaglevisiondigital/championlife/commit/06c11433be3a2745cde03fc3c579b0742bf88db3)

The committed Round 18 verdict tables contain **32 PROVEN, 42 NOT PROVEN, and five owner-only decisions**. They also reconcile all 44 open Round 17 items. [Round 18 closeout commit](https://github.com/eaglevisiondigital/championlife/commit/cf5fdcd9f811e50f9fe5af872a795578d79f5833)
