# Global Propel Kids · Family Hub preview

**TEST evidence · December 17, 2026**
[Signed-in phone](signed-in.png) · [Full lesson](champion.png) · [Desktop](desktop.png) · [Weekly setup](staff-editor.png) · [Second church](harbor.png)

The screenshots show the branch's isolated preview build served on the Cloud computer in Chromium with the actual Supabase browser client, hosted Auth, PostgreSQL and REST API on Kids TEST. The test identities and household records are synthetic. The browser exercised real password sign-in and the existing Family Hub session. The Kids tests used no production credentials, customer records or email delivery.

## Step Zero and deployment scope

Before SQL, read-only Supabase metadata identified **exdocjbmylgxssanymjk** as **Champion Life Platform**, ACTIVE_HEALTHY, us-west-2. Its project URL was https://exdocjbmylgxssanymjk.supabase.co and the branch list confirmed it as the default main branch. No production SQL or deployment was requested.

The non-default, data-free-at-creation Kids TEST branch is **eoaewbocjejdiljemoht**. Its branch history reported MIGRATIONS_FAILED, so the existing prerequisites were checked directly. The additive Kids migration succeeded there. The initial readback showed one settings row, zero lessons, no anonymous RPC access, and all five existing classroom grants. TEST lacks the unrelated partner navigation and Serve Teams context RPCs. The latter can be resolved for an explicitly requested church through the authenticated Kids RPC. A staff-only account can reach the editor without gaining access to household data.

The Kids UI and shared web header rules load only for the dedicated Deploy Preview or an explicitly opted-in local tenant preview. Default and production manifests exclude the module. Public registration routes and check-in flows have no source changes. No merge, production migration, production publish, billing, native release or Adventure Club deployment is part of this change.

## Acceptance evidence

| Item | Result on TEST | What was observed |
| --- | --- | --- |
| 1. One parent login | Done | [Family Hub](signed-in.png) used the ordinary account password flow with one password token request per identity. Navigation, replay and refresh reused the session. Logout returned 204 and cleared the Kids section. |
| 2. Staff-loaded week | Done | [Weekly setup](staff-editor.png) published [the sample lesson](champion.png) with recap, two questions, practice verse, activity, Spotify playlist link and two games. The playlist destination was checked, playback was outside this test. [January 1 scheduling](january-scheduled.png) withheld the example from the parent API. Staff then [unpublished it to draft](january-draft.png). |
| 3. Daily rotation | Done | [Dec 17 · Psalm 119:105](signed-in.png) and [Dec 18 · Psalm 56:3](next-day.png) used one unchanged week. Changing the TEST church zone to Pacific/Kiritimati advanced the server date, then America/Chicago was restored. Both texts came from the repository's World English Bible. |
| 4. Branded games | Done | The signed-in parent played [Scripture Scramble](scramble-start.png) to [completion](scramble-solved.png) and [Picture Puzzle](puzzle-start.png) to [completion](puzzle-solved.png), then replayed each. Separate tests cover three levels per game. |
| 5. One native header logo | Unproven | [The embedded page](shell-page.png) showed zero repeated marks. The simulated outer header showed one, and 10 route templates passed the web test. Native GoodBarber builds were not available for on-device verification. |
| 6. Tenant separation | Done | [Champion Kids](champion.png) and [Harbor Kids](harbor.png) showed distinct content, colors and artwork. Sixteen authenticated cross-church calls covering current, manage, settings and save returned 403 / 42501 with no data. Both direct URL swaps were denied. The database suite also compares parent and child payloads. |
| 7. Minden | Unproven end to end | Netlify served [the live registration page](https://championlifefwb.com/outreach-register.html?campaign=minden-2026) with HTTP 200 after the first preview. [Local rendering of the production revision](minden-local-check.png) used the live public configuration, returned the correct host and showed 21 inputs. Direct live rendering was blocked by the Cloud network. |
| 8. Preview only | Done | The build tests reject missing or mismatched preview configuration. Production and unrelated builds omit the Kids interface. DT's grade and release approval remain pending. |

## Hosted checks

[Draft PR 246](https://github.com/eaglevisiondigital/championlife/pull/246) · [Current preview](https://deploy-preview-246--championlifechurch.netlify.app/family-hub.html) · [First build](https://6b23f90b8e64ed9fcddb4160--championlifechurch.netlify.app/family-hub.html)

The first Netlify preview was ready at 15:00:59 UTC. The immediate direct Minden check hit the Cloud proxy restriction. Netlify recorded a GET for the preview Family Hub with HTTP 200 at 15:01:00 UTC. The exact live Minden URL returned HTTP 200, text/html, at 15:02:03 UTC (Netlify request 01MA28CK2AW1P3QW0JTPCYTZKA). The published deploy stayed at 6b2320fbecc291337638d7c6. Chromium ran the registration page and dependencies from its published source revision ac99ebf with a read-only lookup of the live campaign. It displayed Family Fun Day Registration and Living Word Minden. No submission was attempted. See the PR for subsequent checks.

The original regression check compared protected preview HTML directly with source bytes. The shared header insertion made that check fail on Watch. The updated test still verifies the original source hashes and line endings. For this preview it separately asserts that the built file equals the reviewed bytes plus only the two expected header tags. It also compares the hosted Kids scripts and styles against the local build.

## Review notes

The sample lesson, questions and Spotify link demonstrate the staff workflow. They are not the approved January curriculum or a verified church playlist. Use **Family Hub → Weekly setup** with a verified church administrator or classroom administrator. Set the dates, enter the lesson, use **Load WEB verse** or confirm another named translation against the source, choose the games and playlist, then save a draft or schedule. Published lessons last seven church-local calendar days. The first listed verse is the take-home practice verse.

The home tenant is free and custom. Other churches select own content, the Dustin add-on, or custom through tenant settings. The add-on starts new weeks with one of four Book 1 missions, exact KJV excerpts and two editable discussion prompts. This is a content selector, with no payment collection or entitlement enforcement. Automatic text matching covers WEB and the two included KJV passages. Other translations depend on staff verification.

The [owner's Adventure Club source](https://github.com/eaglevisiondigital/dustincourageous/tree/e3eae4809fcd38f3c2d93047b9bf5b14068c307f/club-app/src) supplied the game logic and starter missions. The original grayscale [lion and crown files](https://github.com/eaglevisiondigital/championlife/pull/218) are unchanged. The pilot uses the lion and a configurable blue accent. No body copy or image from another church is used as a fallback.

The private tables have RLS and intentionally no client policies. The Supabase advisor reports that configuration. Clients have no direct table grants. Access is through an authenticated invoker RPC with an organization and identity check inside the private function. Examining a different tenant requires authorization for that church. No child tracking or game history is saved.

## Repeat the checks

Run these commands from the repository root with the backend-test dependencies installed. The build checks replace the generated dist directory, so run them before starting the preview server.

```sh
node tools/backend-tests/nmi-integration-inventory.test.mjs
node tools/backend-tests/site-build.test.mjs
node tools/backend-tests/family-kids-build.test.mjs
node --test tools/backend-tests/family-hub*.mjs tools/backend-tests/family-kids.integration.mjs tools/backend-tests/family-kids-games.dom.mjs
node tools/backend-tests/family-kids-staff.browser.mjs
node tools/backend-tests/app-shell.browser.mjs
node tools/platform/serve-family-kids-preview.mjs
```

The local route is http://127.0.0.1:4178/family-hub.html. The second church uses the organization query parameter with the slug harbor-kids-proof-1217. For an authenticated read-only replay, run tools/backend-tests/family-kids-preview.browser.mjs with KIDS_TEST_IDENTITIES pointing outside the repository to synthetic pilot-staff, pilot-parent and second-parent objects containing email and password. Set CHROMIUM_PATH for a system browser. KIDS_TEST_EVIDENCE optionally captures the views. No passwords, bearer tokens or service keys are included in this repository.
