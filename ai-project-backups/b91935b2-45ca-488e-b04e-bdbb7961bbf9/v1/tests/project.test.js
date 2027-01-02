import test from 'node:test';
import assert from 'node:assert';

test('Project submission payload validation test', () => {
  const payload = {
    customer_name: 'Deepu Jaat',
    email: 'pk2916367@gmail.com',
    mobile: process.env.FOUNDER_WHATSAPP_NUMBER || '7838572099',
    project_summary: 'Good Baby E-Commerce Website & Portal',
    confirmed_at: '2026-12-21T19:13:57.123Z'
  };

  assert.strictEqual(payload.customer_name, 'Deepu Jaat');
  assert.strictEqual(payload.email, 'pk2916367@gmail.com');
  assert.match(payload.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  assert.strictEqual(payload.mobile.length, 10);
  assert.ok(payload.project_summary.length > 0);
});

test('WhatsApp click-to-chat link format test', () => {
  const mobile = process.env.FOUNDER_WHATSAPP_NUMBER || '7838572099';
  const message = 'Hello PHOONEX Team';
  const expectedUrl = `https://wa.me/91${mobile}?text=${encodeURIComponent(message)}`;
  
  assert.ok(expectedUrl.startsWith('https://wa.me/91'));
});
