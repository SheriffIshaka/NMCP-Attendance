const API_URL = 'YOUR_APPS_SCRIPT_EXEC_URL'; // Replace with the URL copied in Step 2

function submitAttendance(name, status) {
  const formData = new URLSearchParams();
  formData.append('name', name);
  formData.append('status', status);

  fetch(API_URL, {
    method: 'POST',
    mode: 'no-cors',        // Apps Script does not support CORS response reading
    redirect: 'follow',
    body: formData           // Must use URLSearchParams, cannot pass JSON directly
  }).then(() => {
    alert('Submitted successfully');
  }).catch(err => console.error('Submission failed', err));
}
