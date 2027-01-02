'use strict';

// Meta WhatsApp Cloud API adapter. It does not send anything until the
// customer configures credentials in their own backend environment.
function createWhatsAppProvider(env = process.env, fetchImpl = fetch) {
  const token = env.WHATSAPP_ACCESS_TOKEN || '';
  const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID || '';
  const apiVersion = env.WHATSAPP_API_VERSION || 'v21.0';
  return {
    configured: Boolean(token && phoneNumberId),
    async sendText(to, body) {
      if (!token || !phoneNumberId) {
        const error = new Error('WhatsApp provider is not configured');
        error.code = 'WHATSAPP_NOT_CONFIGURED';
        throw error;
      }
      if (!/^\+[1-9][0-9]{7,14}$/.test(String(to)) ||
          typeof body !== 'string' || !body.trim() || body.length > 1000) {
        throw new Error('Invalid WhatsApp recipient or message');
      }
      const response = await fetchImpl(
        'https://graph.facebook.com/' + apiVersion + '/' + encodeURIComponent(phoneNumberId) + '/messages',
        {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + token,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: String(to).replace(/^\+/, ''),
            type: 'text',
            text: { preview_url: false, body: body.trim() }
          }),
          signal: AbortSignal.timeout(15000)
        }
      );
      if (!response.ok) {
        const error = new Error('WhatsApp provider request failed');
        error.code = 'WHATSAPP_PROVIDER_ERROR';
        throw error;
      }
      return response.json();
    }
  };
}
module.exports = { createWhatsAppProvider };
