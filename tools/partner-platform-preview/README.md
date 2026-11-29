# Partner Platform preview

The preview reuses Champion Life's shared Supabase account, organization, People, portal account links, protected tag rules, and published resources. A reader needs a verified account, an active account link, a current member or partner relationship, and an active tag enabled for the requested tenant's Partner Platform area. The RPC derives tenant ownership from the requested slug and applies the same authorization on every read.

The directory shows display names of current members and partners explicitly listed in the tenant's preview directory. The resource list shows published text resources for that tenant's Partner Platform area.

## Run locally

1. Replay the Champion Life schema in a disposable Supabase environment and apply `install.sql` there. Create a `portal_areas` row with `area_key = 'partner_platform'` for each test organization. Configure its partner tag with the existing `set_portal_tag_rule` operation and seed fictional account links, People relationships, and tag assignments. Add fictional directory entries through the database owner and publish sample resources through the existing portal management path.
2. Create an untracked `tools/partner-platform-preview/preview-config.js` with the preview project URL and its publishable key. Use only synthetic users and a disposable Auth project.

   ```js
   window.CHAMPION_LIFE_SUPABASE = {
     url: 'http://127.0.0.1:54321',
     publishableKey: 'YOUR_LOCAL_PUBLISHABLE_KEY'
   };
   ```

3. From the repository root run `python3 -m http.server 8080 --bind 127.0.0.1` and open `http://127.0.0.1:8080/tools/partner-platform-preview/?tenant=fixture-a`. Use the organization slug you provisioned. Sign in with a verified synthetic account.

## Verification

After installing the existing test dependencies with `npm ci --prefix tools/backend-tests`, run:

```sh
node --test tools/backend-tests/partner-platform-preview.test.mjs tools/backend-tests/partner-platform-preview.dom.mjs
```

The database test replays the existing migrations using PGlite and executes reads under authenticated and anonymous database roles. It checks untagged member denial, both directions of tenant isolation, scoped directory and resource output, verification, revocation, and legacy portal resource access. The DOM test exercises account changes and protected output using a mocked Auth and RPC client. The accepted PP08–PP18 fixture definitions are still needed to assess fixture compliance.
