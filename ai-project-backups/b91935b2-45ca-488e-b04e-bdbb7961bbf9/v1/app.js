/*
 * Good Baby E-Commerce Website & Portal - Client-side script
 *
 * NOTE: The WhatsApp phone number is injected via an environment variable
 * (WHATSAPP_NUMBER) at build time. Replace the placeholder with the actual
 * founder‑supplied number in your deployment configuration. Do NOT hard‑code
 * personal phone numbers in source code.
 */

// Retrieve the WhatsApp number from the environment (fallback to a safe placeholder).
const WHATSAPP_NUMBER = typeof process !== 'undefined' && process.env && process.env.WHATSAPP_NUMBER
  ? process.env.WHATSAPP_NUMBER
  : 'YOUR_WHATSAPP_NUMBER';

// Pre‑defined message that will be URL‑encoded when opening WhatsApp.
const WHATSAPP_MESSAGE = encodeURIComponent(
  'Hello PHOONEX Team, I would like to discuss my Good Baby E-Commerce project.'
);

document.addEventListener('DOMContentLoaded', () => {
  const downloadBtn = document.getElementById('download-btn');
  const chatBtn = document.getElementById('chat-btn');

  if (downloadBtn) {
    downloadBtn.addEventListener('click', () => {
      downloadBtn.textContent = 'Generating PDF...';
      setTimeout(() => {
        downloadBtn.textContent = 'Download Complete!';
        setTimeout(() => {
          downloadBtn.textContent = 'Download Summary PDF';
        }, 2000);
      }, 1000);
    });
  }

  if (chatBtn) {
    chatBtn.addEventListener('click', () => {
      // Construct the WhatsApp URL using the configurable number.
      const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${WHATSAPP_MESSAGE}`;
      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    });
  }
});

export async function submitProject(payload) {
  const response = await fetch('/functions/v1/submit-project', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    throw new Error('Failed to submit project');
  }
  return await response.json();
}
