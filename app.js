// Replace with your Apps Script Web App URL (ends with /exec)
const API_URL = 'https://script.google.com/macros/s/AKfycbzLdFLlFFIrxuLHtjT_jIsem3lO23e4XZy-qpx8Yujf50qu153ABH6Psqkyz5KGre4JVw/exec';

const form = document.getElementById('attendanceForm');
const submitBtn = document.getElementById('submitBtn');
const statusEl = document.getElementById('statusMessage');

function showStatus(message, type) {
  statusEl.textContent = message;
  statusEl.className = 'status-message ' + type;
}

form.addEventListener('submit', async function (e) {
  e.preventDefault();

  // Collect values
  const payload = {
    firstName: form.firstName.value.trim(),
    lastName: form.lastName.value.trim(),
    otherName: form.otherName.value.trim(),
    email: form.email.value.trim(),
    phone: form.phone.value.trim(),
    organization: form.organization.value.trim(),
    event: form.event.value.trim(),
    activity: form.activity.value.trim(),
    venue: form.venue.value.trim(),
    clockIn: form.clockIn.value,
    clockOut: form.clockOut.value
  };

  // Basic validation
  const required = ['firstName', 'lastName', 'email', 'phone',
                    'organization', 'event', 'activity', 'venue', 'clockIn'];
  for (const key of required) {
    if (!payload[key]) {
      showStatus('Please fill in: ' + key, 'error');
      return;
    }
  }

  submitBtn.disabled = true;
  showStatus('Submitting...', 'success');

  try {
    await fetch(API_URL, {
      method: 'POST',
      mode: 'no-cors',                       // Apps Script can't answer CORS preflight
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(payload)
    });

    // With no-cors we can't read the response, so assume success
    showStatus('Attendance submitted successfully.', 'success');
    form.reset();
  } catch (err) {
    console.error(err);
    showStatus('Submission failed. Please try again.', 'error');
  } finally {
    submitBtn.disabled = false;
  }
});
