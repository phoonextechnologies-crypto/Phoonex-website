document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('enquiryForm');
  const submitBtn = document.getElementById('submitBtn');
  const formStatus = document.getElementById('formStatus');

  const validateField = (field) => {
    const errorSpan = document.getElementById(`${field.id}Error`);
    if (!field.validity.valid) {
      if (field.validity.valueMissing) {
        errorSpan.textContent = `${field.previousElementSibling.textContent} is required.`;
      } else if (field.validity.typeMismatch || field.validity.tooShort) {
        errorSpan.textContent = `Please enter a valid ${field.id}.`;
      }
      return false;
    }
    if (errorSpan) {
      errorSpan.textContent = '';
    }
    return true;
  };

  if (form) {
    form.addEventListener('input', (e) => {
      if (['name', 'email', 'message'].includes(e.target.id)) {
        validateField(e.target);
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      formStatus.textContent = '';
      formStatus.className = 'form-status';

      const nameField = document.getElementById('name');
      const emailField = document.getElementById('email');
      const messageField = document.getElementById('message');

      const isNameValid = validateField(nameField);
      const isEmailValid = validateField(emailField);
      const isMessageValid = validateField(messageField);

      if (!isNameValid || !isEmailValid || !isMessageValid) {
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting...';

      const payload = {
        name: nameField.value.trim(),
        email: emailField.value.trim(),
        message: messageField.value.trim()
      };

      try {
        const response = await fetch('/functions/v1/enquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (!response.ok) {
          throw new Error('Server returned an error status');
        }

        const result = await response.json();
        formStatus.textContent = 'Enquiry successfully recorded.';
        formStatus.classList.add('success');
        form.reset();
      } catch (err) {
        formStatus.textContent = 'Network or server error. Please retry.';
        formStatus.classList.add('error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Enquiry';
      }
    });
  }
});
