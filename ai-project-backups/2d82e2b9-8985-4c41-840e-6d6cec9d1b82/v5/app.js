document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('enquiry-form');
  const submitBtn = document.getElementById('submit-btn');
  const statusDiv = document.getElementById('form-status');

  if (!form || !submitBtn || !statusDiv) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    statusDiv.textContent = '';
    statusDiv.className = 'status-message';

    const nameInput = document.getElementById('name');
    const emailInput = document.getElementById('email');
    const messageInput = document.getElementById('message');

    let isValid = true;

    if (!nameInput || !nameInput.value.trim()) {
      const nameErr = document.getElementById('name-error');
      if (nameErr) nameErr.textContent = 'Name is required.';
      isValid = false;
    } else {
      const nameErr = document.getElementById('name-error');
      if (nameErr) nameErr.textContent = '';
    }

    if (!emailInput || !emailInput.value.trim() || !emailInput.value.includes('@')) {
      const emailErr = document.getElementById('email-error');
      if (emailErr) emailErr.textContent = 'Valid internal email required.';
      isValid = false;
    } else {
      const emailErr = document.getElementById('email-error');
      if (emailErr) emailErr.textContent = '';
    }

    if (!messageInput || !messageInput.value.trim()) {
      const msgErr = document.getElementById('message-error');
      if (msgErr) msgErr.textContent = 'Test message cannot be blank.';
      isValid = false;
    } else {
      const msgErr = document.getElementById('message-error');
      if (msgErr) msgErr.textContent = '';
    }

    if (!isValid) return;

    const payload = {
      name: nameInput.value.trim(),
      email: emailInput.value.trim(),
      message: messageInput.value.trim()
    };

    submitBtn.disabled = true;
    submitBtn.textContent = 'Transmitting...';

    try {
      const response = await fetch('/functions/v1/demo-enquiry', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (response.ok && data.success) {
        statusDiv.textContent = 'Integration test payload accepted successfully.';
        statusDiv.classList.add('success');
        form.reset();
      } else {
        throw new Error(data.error || 'Server rejected payload.');
      }
    } catch (err) {
      statusDiv.textContent = 'Error: ' + (err.message || 'Network failure or mock fallback.');
      statusDiv.classList.add('error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Test Payload';
    }
  });
});
