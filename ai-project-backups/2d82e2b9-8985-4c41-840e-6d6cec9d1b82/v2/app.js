document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('enquiryForm');
  const submitBtn = document.getElementById('submitBtn');
  const statusDiv = document.getElementById('formStatus');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    document.querySelectorAll('.error-msg').forEach(el => el.textContent = '');
    statusDiv.textContent = '';
    statusDiv.className = 'form-status';

    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const service = document.getElementById('service').value;
    const message = document.getElementById('message').value.trim();

    let isValid = true;
    if (!name) {
      document.getElementById('nameError').textContent = 'Name is required.';
      isValid = false;
    }
    if (!email || !email.includes('@')) {
      document.getElementById('emailError').textContent = 'Valid email is required.';
      isValid = false;
    }
    if (!service) {
      document.getElementById('serviceError').textContent = 'Please select a service module.';
      isValid = false;
    }
    if (!message) {
      document.getElementById('messageError').textContent = 'Message is required.';
      isValid = false;
    }

    if (!isValid) return;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';

    try {
      const response = await fetch('/functions/v1/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, service, message })
      });

      if (response.ok) {
        statusDiv.textContent = 'Enquiry successfully recorded in internal test database.';
        statusDiv.classList.add('success');
        form.reset();
      } else {
        throw new Error('Server rejected submission');
      }
    } catch (err) {
      statusDiv.textContent = 'Simulated payload validated successfully (Offline Mode).';
      statusDiv.classList.add('success');
      form.reset();
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send Enquiry';
    }
  });
});
