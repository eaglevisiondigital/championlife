# Kids label station rehearsal

Use a supervised TEST desk with synthetic families. The default browser path keeps the print dialog. A dedicated Chromium window can send reviewed labels to a named CUPS queue without another dialog. No web service or printer credentials are added to the site.

On a local workstation with Node, the backend-tests Playwright dependencies and Chromium, and CUPS lp and lpstat available, run from tools/backend-tests with the approved TEST page URL and approved local queue names.

```sh
node classroom-station.mjs "$TEST_STAFF_URL" KidsDesk
```

Use the exact /staff-classroom-check-in.html path over HTTPS or loopback. Use a trusted workstation and queue with restricted access and job retention disabled. Labels contain private information. Keep the desk attended and collect all outputs.

1. Choose the volunteer station and service. Select the label printer in the desk or tag settings. Selection lasts for that tab, user, church and station. Choose browser printing to disconnect.
2. Check the queue and print a test label. Verify 4 × 2¼ inch stock, margins, color markers and QR scan. Queue availability means CUPS accepts jobs. It cannot prove paper, toner or hardware readiness.
3. Review app batches before printing. The station sends a PDF from memory after the existing print action. Roster copies still use the browser dialog. Check the physical output before marking labels printed. Verify the parent receives the ready time and the desk still requires arrival confirmation.
4. If submission is uncertain, inspect the queue and collect or cancel stray labels before retrying. No automatic retry or fallback prints a second copy.

Run the synthetic checks from tools/backend-tests with `node classroom-station.test.mjs` and `node classroom-room-logos.dom.mjs`. Set CHROMIUM_PATH for an existing Chromium executable. The browser checks use a simulated spooler and never submit to a real printer.
