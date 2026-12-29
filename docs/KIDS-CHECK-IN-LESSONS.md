# Kids Check-In lesson files

Champion Life already has lesson uploads and downloads. [Commit 5447174](https://github.com/eaglevisiondigital/championlife/commit/5447174ae8bb6cd91e0f6b3be683594cafb888a2) added them on December 9, 2026. The links below show the app at the base of PR #270, before its test changes.

## For Sunday, January 3, 2027

1. As a classroom administrator, open **Manage** and **Teacher resources and assignments**. Choose the classroom. Under **Teachers and main helpers**, find the teacher, choose **Teacher** and select **Assign** if needed.
2. Open **Lessons**. Choose **Sunday morning** and check that **Service date** says January 3, 2027. Choose a file and select **Upload file**. Check the filename on the download button.
3. The assigned teacher signs in separately. In **My classrooms**, open **Lessons** under the room’s **Sunday morning** heading. Check the date, download the file and open it on the device.

Each classroom has one file per date and category. A new upload replaces the file in that slot. Files must be nonempty and no larger than 5 MiB. Administrators can upload for today or a future Sunday or Wednesday, using the campus time zone. Assigned teachers and main helpers can download.

## Where the app does this

| What happens | App code at the base of PR #270 |
| --- | --- |
| The staff page loads the classroom app. | [Staff page](https://github.com/eaglevisiondigital/championlife/blob/db094706402cda8ff2a8ccdd202c956172b4ee37/staff-classroom-check-in.html#L44-L46) |
| An administrator chooses the room and assigns staff. | [Classroom and role controls](https://github.com/eaglevisiondigital/championlife/blob/db094706402cda8ff2a8ccdd202c956172b4ee37/assets/js/classroom-checkin-staff.js#L2084-L2134) |
| The teacher sees assigned rooms and service dates. | [My classrooms and date selection](https://github.com/eaglevisiondigital/championlife/blob/db094706402cda8ff2a8ccdd202c956172b4ee37/assets/js/classroom-checkin-staff.js#L1940-L2013) |
| The browser reads the selected file, uploads the bytes and saves downloaded bytes to a file. | [Upload and download buttons](https://github.com/eaglevisiondigital/championlife/blob/db094706402cda8ff2a8ccdd202c956172b4ee37/assets/js/classroom-checkin-staff.js#L2036-L2074) |
| PostgreSQL checks the signed-in account, its room assignment and administrator rights. | [Access checks](https://github.com/eaglevisiondigital/championlife/blob/db094706402cda8ff2a8ccdd202c956172b4ee37/supabase/migrations/20261209130000_classroom_teacher_resources.sql#L36-L89) |
| PostgreSQL validates the date, stores the bytes and retrieves them by church, room, date and category. | [File storage and retrieval](https://github.com/eaglevisiondigital/championlife/blob/db094706402cda8ff2a8ccdd202c956172b4ee37/supabase/migrations/20261209130000_classroom_teacher_resources.sql#L115-L164) |

The [classroom application pack](https://github.com/eaglevisiondigital/championlife/blob/db094706402cda8ff2a8ccdd202c956172b4ee37/supabase/release/classroom/build.mjs#L18-L21) also includes this database migration. Its presence in the repository does not establish which remote databases have applied it.

## How the draft checks access

The [signed-in lesson walk](../tools/backend-tests/classroom-follow-lessons.mjs) uses synthetic accounts and two different files for the same Sunday. The administrator uploads both and downloads Pre-K to confirm that file exists. The Elementary teacher downloads and opens the Elementary file. The check compares every byte with the upload. It also checks that the teacher cannot see the Pre-K filename, open that classroom, read or download its file, or replace the Elementary lesson.

## For parents in the draft

Sign in and open **Classroom Check-In**. Under your household, find **Classroom lessons**. Choose the child's room, find the service date and select **View lesson** or **Download lesson**. Text, PNG and JPEG files open on the page. PDF display depends on the browser. Download other file types to open them in a compatible app.

The [family page](../assets/js/classroom-checkin-family.js) and [parent lesson query](../supabase/migrations/20261229131700_classroom_parent_lessons.sql) use the same file the administrator uploaded. The query checks the signed-in adult's verified link, active household, access to the child and current assignment to an active classroom for every request. The child must belong to that household. An age match or a visit alone does not give access. The page lists lesson files by service date. Staff notes and other resource categories stay private.

The test signs in two families with children assigned to different rooms. Each parent sees and downloads their own room's file. Requests naming the other room, another household or another church are denied. A new download also fails when staff revoke the assignment after the parent opens the page.

## Remote evidence on December 29

A read-only Supabase check on [Kids Preview TEST](https://supabase.com/dashboard/project/eoaewbocjejdiljemoht/database/migrations) found **classroom_teacher_resources** at version **20261209173102**. Its single stored SQL statement and the [repository migration dated 20261209130000](../supabase/migrations/20261209130000_classroom_teacher_resources.sql) have the same SHA-256 digest, `8b9311ecd9fab7d2e32920056d4980a6c5ced324b56661ccfc3801b54ac44354`. The three tables and both public and private teacher functions were present. The new parent function was absent there.

The [project mapping](../config/platform/acceptance-targets.json) assigns Kids Preview to PR #218. PR #270 tests the hosted draft using a separate disposable database. The test does not apply migrations to either site. No current production migration status was verified. The [December 16 adoption note](../supabase/release/classroom/ADOPTION.md) describes an earlier comparison.
