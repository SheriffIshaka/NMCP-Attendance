# NMCP-Attendance

Attendance uses Sierra Leone time (Africa/Freetown). Sign-in is available through
10:30 AM, and sign-out opens at 5:00 PM. The server records the time; users cannot
choose it. Sign-out matches today's sign-in by email, event, activity and venue.
Each combination can sign in once per day.

## Deploying the attendance backend

Replace the existing spreadsheet-bound Apps Script code with `Code.gs` and deploy
it as a web app with access for attendance users. Update the existing deployment
to the new version, or paste the new `/exec` URL into `app.js` if it changes.
The spreadsheet must have an `Attendance` sheet with a header row and the original
12 columns (timestamp, first name, last name, other name, email, phone,
organisation, event, activity, venue, clock-in and clock-out). Deploy the backend
before publishing the updated app: the old backend does not enforce these rules.

The app's availability buttons use the device clock for convenience. The backend
independently enforces the schedule using its own clock. If a submission cannot be
confirmed, check the sheet before retrying.

The form does not authenticate attendees. Anyone with the matching details can
submit a sign-in or sign-out; restrict access or add authentication if identity
verification is required.

Run the focused checks with `node --test tests/attendance.test.cjs`.
