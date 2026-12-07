# Tenant 2 readiness

The preview candidate provisions **Harborlight Fellowship** as a fictional second church. The owner uses a one-time invitation and the existing email sign-in flow. The People workspace and organization settings use the selected organization's ID and the signed-in user's current grants.

## Provisioning

1. Apply the candidate migrations to a disposable preview database with the Champion Life baseline. Run `node tools/site-build/build.mjs` with `CONTEXT=tenant-preview`, `TENANT_PREVIEW_SUPABASE_URL`, and `TENANT_PREVIEW_SUPABASE_PUBLISHABLE_KEY`. The build requires a loopback API and writes the setup, sign-in, and People pages to `.supabase/tenant-preview`.
2. Serve that directory on `http://127.0.0.1:<port>`. Run `node tools/platform/provision-preview-tenant.mjs --help` for the operator arguments. Set `CHAMPION_TENANT_LOCAL_SERVICE_ROLE_KEY` in the operator's process to the local Supabase service-role JWT. Share the returned invitation privately with the intended owner. The link expires after 48 hours. Provisioning the same pending tenant for the same owner with a freshly generated link replaces the prior link.
3. Open the invitation, verify the invited address through email sign-in, and accept. The claim transaction creates the tenant's canonical Person record, reviewed account link, Owner admin role assignment, Administration department, and Owner tag assignment.
4. Use Organization Settings to update the name, accent color, and giving label. The organization has a giving configuration with all six feature switches disabled and empty default fund and destination references.

The trusted operator provisions the tenant. The owner can manage People, staff, households, and tags inside that organization. Further staff delegation uses the existing People role flow and requires a reviewed account link.

## Build items

| Gap | Result |
| --- | --- |
| A second organization needed manual creation and trusted staff SQL. | The service-only provisioning RPC creates the organization, disabled giving configuration, and pending invite atomically. It rejects existing legacy slugs and serializes same-slug requests. |
| A new owner had no first-owner invitation or claim path. | The browser uses the existing verified email flow. An expiring link binds the claim to the exact verified address. Only the token digest is stored in the database. Claim retries by the same eligible owner preserve the existing assignment. |
| Owner role and tags needed manual setup. | Claim assigns the organization-scoped Owner admin role, Administration department, and Owner tag through the existing People, staff, and tag model. The role omits payment, finance, outreach, and legacy learning authority. |
| People and onboarding used Champion Life branding and legacy navigation. | The tenant preview renders the authorized organization name, color, and settings link. Its build includes only the onboarding and People surfaces. |
| Tenant-specific giving defaults could be inherited from legacy configuration. | Provisioning creates an explicitly disabled giving configuration and a descriptive label. Gateway, merchant, fund, and checkout setup remain pending product work. |
| Legacy course catalog and People course projections lacked an organization boundary. | The migration binds the catalog to its owning organization, scopes the People joins, and preserves established learner access and the existing Champion Life learner entry point. The acceptance branch's Dream Track dashboard requires a reviewed relationship or enrollment for tenant-managed accounts. |
| Member intake could default a tenant-managed account into Champion Life. | The legacy intake route now requires tenant-specific authorization for a tenant-managed account. The ordinary Champion Life intake route and reviewed household invitations remain available. |
| Legacy portal linking could look up a tenant-managed identity outside the destination organization. | Account linking now requires an established relationship for a managed account that belongs to another tenant. Missing and out-of-scope accounts produce the same result. Existing reviewed links and dual-tenant relationships keep their scope. |
| Staff after the first owner require a separate verified account link. | Existing tenant-scoped role delegation works after trusted review. A tenant-admin invitation flow for subsequent staff remains a build item. |
| Public Forms branding, outreach, portals, and the shared workspace navigation contain legacy organization assumptions. | These surfaces remain outside this tenant preview. Each needs tenant-qualified configuration, navigation, and its own end-to-end acceptance before it is enabled for new tenants. |
| The dormant Dream Track installer's baseline check expects the old course access policies. | The installed acceptance variant is covered. A fresh Dream Track installation after the tenant migrations requires a reviewed update to the installer's baseline check. |
| The pinned Netlify Deploy Preview predates the tenant setup route. | The new route is built and tested on loopback. The Supabase acceptance branch passed a rollback-only proof. A hosted web build pinned to an isolated backend and delivery of a hosted invite remain release acceptance items. |

## Verification

- Local browser proof used real Supabase Auth, PostgreSQL and PostgREST with email confined to a local SMTP sink. Both identities signed in using delivered codes. The owner accepted the invitation and saved settings. Each user saw their own People records. Cross-tenant People, settings, and giving RPCs were denied in both directions, and the scoped People, tag, and household queries returned no foreign rows.
- On December 3, 2026, the Supabase `champion-life-acceptance` branch passed the migration and provisioning assertions in a rollback transaction. The post-rollback check confirmed the candidate schema and synthetic tenant and Auth rows were absent. This branch verification used SQL Auth fixtures. The browser proof exercised actual delivered codes locally.
- Run `TEST_POSTGRES_BIN="$(pg_config --bindir)" npm run test:tenant-2:native --prefix tools/backend-tests` for the repeatable database, preview build and browser-script regression checks.
