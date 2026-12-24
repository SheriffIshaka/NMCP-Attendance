# NMCP-Attendance

`Code.gs` contains an Apps Script backend for automatic sign-in and sign-out.
It records Sierra Leone time, accepting sign-ins through 10:30 AM and sign-outs
from 5:00 PM. Sign-out matches today's sign-in by email, event, activity and
venue. The server records the times; users cannot choose them.

The spreadsheet-bound script requires an `Attendance` sheet with a header row
and these columns in order: timestamp, first name, last name, other name, email,
phone, organisation, event, activity, venue, clock-in and clock-out. Adding the
file to this repository does not deploy it to Google Apps Script.

Before publishing the updated form, deploy `Code.gs` as a **new** web app
deployment accessible to attendance users and put its `/exec` URL in `app.js`.
Leave the existing deployment unchanged until the form switches over: the old
form and new backend are incompatible. If a submission cannot be confirmed,
check the sheet before retrying. The form does not authenticate attendees;
anyone with the matching details can sign in or out.

Run the focused checks with `node --test tests/attendance.test.cjs`.