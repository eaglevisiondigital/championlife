# Publish a sermon booklet

1. Branch from current `main`. Save the final booklet HTML at `booklets/<slug>/index.html` and add that exact path to `tools/site-build/public-files.json`. Fit the entire cover artwork at every viewport with `background-size: contain` and `background-repeat: no-repeat`.
2. In `sermon-notes.html`, update the featured title, service date, pastor, and service label. Point the iframe, Open Full Booklet button, and direct-open fallback to `/booklets/<slug>/`. Move the old featured booklet into Previous Sermon Booklets with its existing link.
3. In `worship/public-bridge.mjs`, add the new entry using the neighboring fields and `/booklets/<slug>/index.html`. Set its `current` flag to `true` and the outgoing current entry's flag to `false`.
4. Refresh the current-booklet expectations in the sermon and Watch bridge tests. Add the reviewed `sermon-notes.html` Git blob hash to `tools/backend-tests/nmi-integration-inventory.mjs` alongside the existing hashes. Run `node tools/site-build/build.mjs` and confirm `dist/booklets/<slug>/index.html` exists.
5. Open a PR into `main`, review the Netlify Deploy Preview, and merge after checks pass.
6. Publish the Netlify production-context build for the merged `main` commit. If production is locked, publish that build from Netlify when the release is ready. Deploy Previews use isolated backend settings.
7. Open the live Sermon Notes page. Confirm the featured title, date, and embedded booklet, then follow Open Full Booklet and check the destination title. [Live Sermon Notes](https://championlifefwb.com/sermon-notes)
