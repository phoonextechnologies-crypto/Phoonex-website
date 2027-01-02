const test = require('node:test');
const assert = require('node:assert/strict');
const { createAiProvider } = require('../backend/src/aiProvider');
const { createWhatsAppProvider } = require('../backend/src/whatsappProvider');

test('AI provider fails closed without backend credentials', async () => {
  const provider = createAiProvider({});
  assert.equal(provider.configured, false);
  await assert.rejects(provider.reply([{ role: 'user', content: 'Hello' }]), { code: 'AI_NOT_CONFIGURED' });
});

test('AI provider validates conversation size before network request', async () => {
  const provider = createAiProvider({
    AI_BASE_URL: 'https://ai.example/v1',
    AI_API_KEY: 'test-only',
    AI_MODEL: 'test-model'
  }, async () => { throw new Error('network should not be called'); });
  await assert.rejects(provider.reply([{ role: 'system', content: 'not allowed' }]), /Invalid conversation message/);
});

test('AI provider sends bounded messages to configured backend', async () => {
  let request;
  const provider = createAiProvider({
    AI_BASE_URL: 'https://ai.example/v1/',
    AI_API_KEY: 'test-only',
    AI_MODEL: 'test-model'
  }, async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'Hello there' } }] }) };
  });
  assert.equal(await provider.reply([{ role: 'user', content: 'Hello' }]), 'Hello there');
  assert.equal(request.url, 'https://ai.example/v1/chat/completions');
  assert.equal(request.options.headers.Authorization, 'Bearer test-only');
});

test('WhatsApp provider fails closed without credentials', async () => {
  const provider = createWhatsAppProvider({});
  assert.equal(provider.configured, false);
  await assert.rejects(provider.sendText('+919876543210', 'Hello'), { code: 'WHATSAPP_NOT_CONFIGURED' });
});

test('WhatsApp provider validates recipient before network request', async () => {
  const provider = createWhatsAppProvider({
    WHATSAPP_ACCESS_TOKEN: 'test-only',
    WHATSAPP_PHONE_NUMBER_ID: '12345'
  }, async () => { throw new Error('network should not be called'); });
  await assert.rejects(provider.sendText('invalid-number', 'Hello'), /Invalid WhatsApp recipient/);
});
