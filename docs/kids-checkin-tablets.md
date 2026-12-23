# Kids Check-In and Tablet Stations

## Campus and Schedule

Champion Life’s campus is 650 Denton Boulevard NW, Fort Walton Beach, FL 32547. The [address record](https://github.com/hotchkissmade/churches/blob/83fa50dfeb91e7b1352bb26ef3a19e31b440951b/data/fl/325/d77fhpv22.json#L1-L15) gives 30.439878, −86.624367. The radius is one mile. The forward migration matches the old pin at four decimal places under the `champion-life` organization. It leaves other locations untouched. A database with no matching row gets no replacement campus. Verify the intended row before any separately approved rollout.

The existing Campus form stores the latitude, longitude, radius and time zone per organization and campus. The migration records the source address in `geofence_address`. If the campus moves, update that address along with the pin. Each service uses the scheduled start and end in `private.classroom_sessions`. Sessions linked to separate events are excluded. The reminder starts 60 minutes before service and ends at the scheduled end, provided family check-in is open. If a station opens check-in later, families become eligible at that later time.

A verified adult can enable reminders on Kids Check-In. A foreground Kids Check-In or Family Hub page checks for eligible services every minute with location permission. Only the browser measures distance. The server rechecks current household access, room eligibility and open attendance, then records one claim per household and service. The prompt opens the household’s check-in form for that service. There is no background push. Denying location leaves manual check-in available.

## Check the Label Printer

Choose the station, then select **Print Test Label**. Select the right printer in the browser dialog each time. A saved printer name is a reminder on this device. It cannot choose the destination or detect printer problems. Check the paper size (4 × 2.25 inches), the text and all four edges before selecting **Yes, Label Printed**. A ready status records that staff check for this user, station, device and campus day. Changing the printer name or selecting **Reset Check** clears it.

During a service, open **Label Printer** to repeat the check. Administrators can choose a station under **Manage** and **Tag Printing Settings** to test its printer or edit the station. The choice to queue app labels or print on arrival and the separate paper security tag setting apply across the organization. Review these choices before saving.

At the desk, check the names and rooms on the paper labels, then choose **Mark labels printed**. Closing a print dialog leaves the batch unconfirmed. If a label is missing or damaged, reprint it before confirming. For pre-check-ins, choose **Done / Next Family** when the adult collects the labels. A walk-in is already present and the issuing staff member confirms the print at the same station.

## Pair a Tablet

1. On a staff device, open Classroom Check-In and select the station and open session. Use a volunteer station for families or a classroom station for a room count.
2. Open **Tablet Kiosk** and select **Get Station Code**. A new code disconnects the previous tablet for that station.
3. On a dedicated tablet, open `/classroom-kiosk.html`. Enter the 10-digit code within five minutes. The code works once. The tablet holds only the station token in memory. Reloading requires a new code.
4. At a family station, scan the pre-check-in QR code or enter the security code. Review the names and rooms. Walk-ins and families awaiting staff review of queued labels use the staffed desk.
5. If the tablet prints the labels, show them and the code to staff. At the signed-in arrival desk, scan the code, open **Printed on a Tablet**, compare the printed names and rooms, check the box and select **Mark labels printed**. No second print is needed. On the tablet, select **Check Label Status**, then **Confirm Check-In** once the adult has the labels. If the screen has cleared, scan the code again. The tablet resets after six seconds on success or 45 seconds of inactivity.
6. Use **Sign Out** on the tablet or **Disconnect Tablet** on the staff device to end access. Sessions also expire at the service end. Use the tablet’s built-in app pinning or Guided Access to restrict browser and operating system controls.

The server binds each tablet to one station and service, rechecks the issuing staff grant and room clearance, and flags kiosk arrivals in the existing audit log. Before showing a receipt and again at arrival, the server checks each child's active household membership, drop-off permission and room eligibility. A family station cannot request the roster or a count. A classroom sees only its room total. Staff sign-in, site navigation and personal account data stay off the tablet.

## Review

The nine December 23 migrations follow the existing Classroom release pack. That pack remains frozen. For a disposable rehearsal, run the following from the repository root with the backend test dependencies and Chromium installed.

```sh
node tools/backend-tests/classroom-geofence.test.mjs
node tools/backend-tests/classroom-kiosk.test.mjs
CONTEXT=deploy-preview NETLIFY=true HEAD="$(git branch --show-current)" node tools/site-build/build.mjs
CLASSROOM_PROOF_OUTPUT="$PWD/classroom-local.json" node tools/backend-tests/classroom-checkin-preview.browser.mjs
```

The Classroom Check-In workflow also checks the immutable preview and PR alias against the build. It serves the candidate frontend with simulated locations, synthetic identities, local SQL and a simulated print dialog. The preview has no production database fallback.
