# Quick giving draft

PR 268 is based on the draft giving branch in PR 237. Only static files are served from the quick preview. The short paths are /q/ for General Offering and /q/sowgo/ for SowGo Outreach. Each page links to its own QR artwork. The draft and integration previews use different codes. Neither is for live promotion.

The page opens with a visible monthly choice, one-time second, and no amount. The donor chooses the fund and method. SowGo defaults to 21132 monthly and switches visibly to 21131 for one time. The review shows amount, currency, frequency, fund and method. Unsupported or duplicate fund parameters stop before any action.

The static build excludes the payment bridge, authentication, functions and database setup. Its content security policy blocks network connections and form submissions. It does not start collections. Build checks are in review.test.mjs.

The uninstalled bridge uses the existing TEST form, challenge, single-line checkout, hosted fields or wallet event and the original order status. Uncertain outcomes allow only status reads. The saved-card candidate requires authenticated ownership, current matching mandate and vault binding, a new canonical order and a unique server claim. The server rejects unbound Kids or Youth requests instead of sending them to Online. The existing signed webhook and ledger are the only receipt path. No independent receipt sender is added.

The supervised path needs successful merchant Query verification, signed webhook delivery and Vault proof first. Then validate the actual browser wallet configuration and domain, canonical order reservation, signed settlement callback, contact and receipt restrictions before testing. Never enable this static draft by editing the DOM. No instruction here authorizes an installation, checkout opening, live payment, outgoing message or production switch.
