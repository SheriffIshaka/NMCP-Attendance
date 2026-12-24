# NMCP-Attendance

`Code.gs` contains an Apps Script backend for automatic sign-in and sign-out.
It is not compatible with the current form in `app.js`; the form must be updated
before deploying this script to its endpoint. It records Sierra Leone time,
accepting sign-ins through 10:30 AM and sign-outs from 5:00 PM.

The spreadsheet-bound script requires an `Attendance` sheet with a header row
and these columns in order: timestamp, first name, last name, other name, email,
phone, organisation, event, activity, venue, clock-in and clock-out. Adding the
file to this repository does not deploy it to Google Apps Script.