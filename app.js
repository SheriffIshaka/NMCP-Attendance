// Deploy the accompanying Apps Script as a web app and paste its /exec URL here.
const API_URL = 'https://script.google.com/macros/s/AKfycbzLdFLlFFIrxuLHtjT_jIsem3lO23e4XZy-qpx8Yujf50qu153ABH6Psqkyz5KGre4JVw/exec';
const TIME_ZONE = 'Africa/Freetown';
const form = document.getElementById('attendanceForm');
const signInBtn = document.getElementById('signInBtn');
const signOutBtn = document.getElementById('signOutBtn');
const statusEl = document.getElementById('statusMessage');
let submitting = false;

function showStatus(message, type) {
  statusEl.textContent = message;
  statusEl.className = 'status-message ' + type;
}

function minutesInSierraLeone() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date());
  const hour = Number(parts.find(part => part.type === 'hour').value);
  const minute = Number(parts.find(part => part.type === 'minute').value);
  return hour * 60 + minute;
}

function updateButtons() {
  const minutes = minutesInSierraLeone();
  signInBtn.disabled = submitting || minutes > 10 * 60 + 30;
  signOutBtn.disabled = submitting || minutes < 17 * 60;
}

function getReceipt(requestId) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => finish(new Error('Receipt timed out')), 15000);

    function finish(error, receipt) {
      clearTimeout(timer);
      script.remove();
      delete window.attendanceReceipt;
      if (error) reject(error);
      else resolve(receipt);
    }

    window.attendanceReceipt = receipt => {
      if (receipt.requestId === requestId) finish(null, receipt);
    };
    script.onerror = () => finish(new Error('Receipt unavailable'));
    script.src = API_URL + '?requestId=' + encodeURIComponent(requestId);
    document.head.appendChild(script);
  });
}

form.addEventListener('submit', async function (e) {
  e.preventDefault();
  const action = e.submitter && e.submitter.value;
  if (submitting || (action !== 'signIn' && action !== 'signOut')) return;

  const minutes = minutesInSierraLeone();
  if (action === 'signIn' && minutes > 10 * 60 + 30) {
    showStatus('Sign-in closes after 10:30 AM Sierra Leone time.', 'error');
    updateButtons();
    return;
  }
  if (action === 'signOut' && minutes < 17 * 60) {
    showStatus('Sign-out opens at 5:00 PM Sierra Leone time.', 'error');
    updateButtons();
    return;
  }

  if (!window.crypto || !window.crypto.randomUUID) {
    showStatus('A secure browser connection is required to submit attendance.', 'error');
    return;
  }
  const payload = { action, requestId: window.crypto.randomUUID() };
  const fields = ['firstName', 'lastName', 'otherName', 'email', 'phone',
    'organization', 'event', 'activity', 'venue'];
  for (const field of fields) payload[field] = form.elements.namedItem(field).value.trim();
  const required = action === 'signIn'
    ? ['firstName', 'lastName', 'email', 'phone', 'organization', 'event', 'activity', 'venue']
    : ['email', 'event', 'activity', 'venue'];
  for (const field of required) {
    if (!payload[field]) {
      showStatus('Please fill in: ' + field, 'error');
      return;
    }
  }

  submitting = true;
  updateButtons();
  showStatus('Submitting...', 'success');

  try {
    await fetch(API_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(payload)
    });
    const receipt = await getReceipt(payload.requestId);
    showStatus(receipt.message, receipt.ok ? 'success' : 'error');
    if (receipt.ok) form.reset();
  } catch (err) {
    console.error(err);
    showStatus('Could not confirm the submission. Check with the attendance administrator before trying again.', 'error');
  } finally {
    submitting = false;
    updateButtons();
  }
});

updateButtons();
setInterval(updateButtons, 30000);
