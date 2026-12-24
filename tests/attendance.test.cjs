const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.join(__dirname, '..');
const details = {
  firstName: 'Ada', lastName: 'Kamara', otherName: '', email: 'ada@example.com',
  phone: '123', organization: 'NMCP', event: 'Workshop', activity: 'Training', venue: 'Hall'
};

function backend() {
  let now = '2026-12-24T10:30:59Z';
  const rows = [Array(12).fill('header')];
  const cache = new Map();
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
  }
  const sheet = {
    getDataRange: () => ({ getValues: () => rows.map(row => row.slice()) }),
    appendRow: row => rows.push(row),
    getRange: (row, column) => ({ setValue: value => { rows[row - 1][column - 1] = value; } })
  };
  const context = vm.createContext({
    Date: Clock, console,
    Utilities: { formatDate: (date, zone, pattern) => {
      assert.equal(zone, 'Africa/Freetown');
      return pattern === 'HH:mm' ? date.toISOString().slice(11, 16) : date.toISOString().slice(0, 10);
    } },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => sheet }), flush() {} },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({
      put: (key, value) => cache.set(key, value), get: key => cache.get(key)
    }) },
    ContentService: {
      MimeType: { JAVASCRIPT: 'javascript' },
      createTextOutput: text => ({ text, setMimeType() { return this; } })
    }
  });
  vm.runInContext(fs.readFileSync(path.join(root, 'Code.gs'), 'utf8'), context);
  return { context, rows, setTime: value => { now = value; } };
}

test('server enforces time windows and records its own times', () => {
  const { context, rows, setTime } = backend();
  const signIn = { ...details, action: 'signIn', clockIn: '01:00' };
  assert.equal(context.recordAttendance(signIn).ok, true);
  assert.equal(rows[1][10], '10:30');
  assert.equal(context.recordAttendance(signIn).ok, false);

  setTime('2026-12-24T10:31:00Z');
  assert.match(context.recordAttendance({ ...signIn, email: 'other@example.com' }).message, /closes/);
  setTime('2026-12-24T16:59:59Z');
  assert.match(context.recordAttendance({ ...details, action: 'signOut' }).message, /opens/);
  setTime('2026-12-24T17:00:00Z');
  assert.equal(context.recordAttendance({ ...details, action: 'signOut', clockOut: '23:59' }).ok, true);
  assert.equal(rows[1][11], '17:00');
  assert.match(context.recordAttendance({ ...details, action: 'signOut' }).message, /already/);
});

test('sign-out requires one matching record for today', () => {
  const { context, rows, setTime } = backend();
  context.recordAttendance({ ...details, action: 'signIn' });
  setTime('2026-12-24T17:00:00Z');
  assert.match(context.recordAttendance({ ...details, venue: 'Other', action: 'signOut' }).message, /No matching/);
  rows.push(rows[1].slice());
  assert.match(context.recordAttendance({ ...details, action: 'signOut' }).message, /Multiple/);
  rows.pop();
  setTime('2026-12-25T17:00:00Z');
  assert.match(context.recordAttendance({ ...details, action: 'signOut' }).message, /No matching/);
});

test('sign-out matches details case-insensitively and ignores surrounding spaces', () => {
  const { context, rows, setTime } = backend();
  context.recordAttendance({ ...details, action: 'signIn' });
  setTime('2026-12-24T17:00:00Z');
  const result = context.recordAttendance({
    action: 'signOut', email: ' ADA@EXAMPLE.COM ', event: 'workshop',
    activity: ' TRAINING ', venue: 'hall'
  });
  assert.equal(result.ok, true);
  assert.equal(rows[1][11], '17:00');
});

test('server returns the result through a request-specific receipt', () => {
  const { context, setTime } = backend();
  setTime('2026-12-24T10:31:00Z');
  const requestId = 'c0d0e0f0-1234-4567-8123-123456789abc';
  context.doPost({ postData: { contents: JSON.stringify({ ...details, action: 'signIn', requestId }) } });
  const response = context.doGet({ parameter: { requestId } }).text;
  assert.match(response, /^attendanceReceipt\(/);
  assert.match(response, /Sign-in closes/);
  assert.match(context.doGet({ parameter: { requestId: 'invalid' } }).text, /Could not confirm/);
});

function frontend() {
  let now = '2026-12-24T10:30:00Z';
  let handler;
  let sent;
  let receipt = { ok: true, message: 'Signed in successfully.' };
  const fields = Object.fromEntries(Object.entries(details).map(([name, value]) => [name, { value }]));
  const form = {
    elements: { namedItem: name => fields[name] },
    addEventListener: (_, fn) => { handler = fn; },
    reset() { this.wasReset = true; }
  };
  const signInBtn = {};
  const signOutBtn = {};
  const status = {};
  const window = { crypto: { randomUUID: () => 'c0d0e0f0-1234-4567-8123-123456789abc' } };
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
  }
  const document = {
    getElementById: id => ({ attendanceForm: form, signInBtn, signOutBtn, statusMessage: status })[id],
    createElement: () => ({ remove() {} }),
    head: { appendChild: () => queueMicrotask(() => window.attendanceReceipt({ ...receipt, requestId: sent.requestId })) }
  };
  const context = vm.createContext({
    document, window, Date: Clock, Intl, console, setTimeout, clearTimeout,
    setInterval: fn => { context.tick = fn; },
    fetch: async (_, options) => { sent = JSON.parse(options.body); }
  });
  vm.runInContext(fs.readFileSync(path.join(root, 'app.js'), 'utf8'), context);
  return {
    form, fields, signInBtn, signOutBtn, status, getSent: () => sent,
    setTime: value => { now = value; context.tick(); },
    setReceipt: value => { receipt = value; },
    submit: action => handler({ preventDefault() {}, submitter: { value: action } })
  };
}

test('app updates the available actions and rejects a late sign-in', async () => {
  const app = frontend();
  assert.equal(app.signInBtn.disabled, false);
  assert.equal(app.signOutBtn.disabled, true);
  app.setTime('2026-12-24T10:31:00Z');
  assert.equal(app.signInBtn.disabled, true);
  await app.submit('signIn');
  assert.match(app.status.textContent, /closes/);
  assert.equal(app.getSent(), undefined);
  app.setTime('2026-12-24T17:00:00Z');
  assert.equal(app.signOutBtn.disabled, false);
});

test('app displays the server receipt and resets only on success', async () => {
  const app = frontend();
  app.setReceipt({ ok: false, message: 'A sign-in already exists.' });
  await app.submit('signIn');
  assert.match(app.status.textContent, /already exists/);
  assert.equal(app.form.wasReset, undefined);
  app.setReceipt({ ok: true, message: 'Signed in successfully.' });
  await app.submit('signIn');
  assert.equal(app.getSent().action, 'signIn');
  assert.equal(app.form.wasReset, true);
});

test('sign-out requires only matching details and sends a sign-out action', async () => {
  const app = frontend();
  app.setTime('2026-12-24T17:00:00Z');
  for (const field of ['firstName', 'lastName', 'phone', 'organization']) {
    app.fields[field].value = '';
  }
  app.fields.venue.value = '';
  await app.submit('signOut');
  assert.match(app.status.textContent, /venue/);
  assert.equal(app.getSent(), undefined);
  app.fields.venue.value = 'Hall';
  app.setReceipt({ ok: true, message: 'Signed out successfully.' });
  await app.submit('signOut');
  assert.equal(app.getSent().action, 'signOut');
  assert.match(app.status.textContent, /Signed out/);
  assert.equal(app.form.wasReset, true);
});
