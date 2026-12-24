const TIME_ZONE = 'Africa/Freetown';
const REQUEST_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
    if (!REQUEST_ID_PATTERN.test(data.requestId)) throw new Error('Invalid request ID');
  } catch (error) {
    console.error(error);
    return ContentService.createTextOutput('Invalid request');
  }

  let result;
  try {
    result = recordAttendance(data);
  } catch (error) {
    console.error(error);
    result = { ok: false, message: 'Attendance could not be recorded. Please contact the administrator.' };
  }
  CacheService.getScriptCache().put(data.requestId, JSON.stringify(result), 600);
  return ContentService.createTextOutput('Request processed');
}

function doGet(e) {
  const requestId = e.parameter.requestId || '';
  let result = null;
  if (REQUEST_ID_PATTERN.test(requestId)) {
    const cached = CacheService.getScriptCache().get(requestId);
    if (cached) result = JSON.parse(cached);
  }
  if (!result) {
    result = { ok: false, message: 'Could not confirm the submission. Check with the attendance administrator before trying again.' };
  }
  result.requestId = REQUEST_ID_PATTERN.test(requestId) ? requestId : '';
  return ContentService.createTextOutput('attendanceReceipt(' + JSON.stringify(result) + ');')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function recordAttendance(data) {
  if (data.action !== 'signIn' && data.action !== 'signOut') {
    return { ok: false, message: 'Invalid attendance action.' };
  }
  const fields = data.action === 'signIn'
    ? ['firstName', 'lastName', 'email', 'phone', 'organization', 'event', 'activity', 'venue']
    : ['email', 'event', 'activity', 'venue'];
  if (fields.some(field => typeof data[field] !== 'string' || !data[field].trim())) {
    return { ok: false, message: 'Please complete the required attendance details.' };
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return { ok: false, message: 'Attendance is busy. Please try again.' };
  }
  try {
    const now = new Date();
    const time = Utilities.formatDate(now, TIME_ZONE, 'HH:mm');
    if (data.action === 'signIn' && time > '10:30') {
      return { ok: false, message: 'Sign-in closes after 10:30 AM Sierra Leone time.' };
    }
    if (data.action === 'signOut' && time < '17:00') {
      return { ok: false, message: 'Sign-out opens at 5:00 PM Sierra Leone time.' };
    }

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Attendance');
    if (!sheet) throw new Error('Attendance sheet not found');
    const today = Utilities.formatDate(now, TIME_ZONE, 'yyyy-MM-dd');
    const normalize = value => String(value || '').trim().toLowerCase();
    const rows = sheet.getDataRange().getValues();
    const matches = [];
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (row[0] instanceof Date &&
          Utilities.formatDate(row[0], TIME_ZONE, 'yyyy-MM-dd') === today &&
          normalize(row[4]) === normalize(data.email) &&
          normalize(row[7]) === normalize(data.event) &&
          normalize(row[8]) === normalize(data.activity) &&
          normalize(row[9]) === normalize(data.venue)) {
        matches.push(i + 1);
      }
    }

    if (data.action === 'signIn') {
      if (matches.length) return { ok: false, message: 'A sign-in already exists for these details today.' };
      sheet.appendRow([now, data.firstName.trim(), data.lastName.trim(),
        typeof data.otherName === 'string' ? data.otherName.trim() : '',
        data.email.trim(), data.phone.trim(), data.organization.trim(),
        data.event.trim(), data.activity.trim(), data.venue.trim(), time, '']);
      SpreadsheetApp.flush();
      return { ok: true, message: 'Signed in successfully.' };
    }
    if (matches.length !== 1) {
      return { ok: false, message: matches.length
        ? 'Multiple matching sign-ins were found. Please contact the administrator.'
        : 'No matching sign-in was found for today. Check your email, event, activity and venue.' };
    }
    if (rows[matches[0] - 1][11]) {
      return { ok: false, message: 'You have already signed out for these details today.' };
    }
    sheet.getRange(matches[0], 12).setValue(time);
    SpreadsheetApp.flush();
    return { ok: true, message: 'Signed out successfully.' };
  } finally {
    lock.releaseLock();
  }
}
