'use strict';

// OpenAI-compatible provider adapter. Credentials stay on the backend only.
function createAiProvider(env = process.env, fetchImpl = fetch) {
  const baseUrl = String(env.AI_BASE_URL || '').replace(/\/$/, '');
  const apiKey = env.AI_API_KEY || '';
  const model = env.AI_MODEL || '';
  return {
    configured: Boolean(baseUrl && apiKey && model),
    async reply(messages) {
      if (!baseUrl || !apiKey || !model) {
        const error = new Error('AI provider is not configured');
        error.code = 'AI_NOT_CONFIGURED';
        throw error;
      }
      if (!Array.isArray(messages) || messages.length < 1 || messages.length > 12) {
        throw new Error('Invalid conversation history');
      }
      const safeMessages = messages.map(item => {
        if (!item || !['user', 'assistant'].includes(item.role) ||
            typeof item.content !== 'string' || item.content.length > 1500) {
          throw new Error('Invalid conversation message');
        }
        return { role: item.role, content: item.content };
      });
      const response = await fetchImpl(baseUrl + '/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + apiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: 'You are a helpful real-estate enquiry assistant. Give general property enquiry guidance only. Never invent listings, prices, availability, legal or financial guarantees. Ask for contact details only when the visitor wants a follow-up.' },
            ...safeMessages
          ],
          temperature: 0.3,
          max_tokens: 500
        }),
        signal: AbortSignal.timeout(20000)
      });
      if (!response.ok) {
        const error = new Error('AI provider request failed');
        error.code = 'AI_PROVIDER_ERROR';
        throw error;
      }
      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || !content.trim()) throw new Error('AI provider returned an empty response');
      return content.trim().slice(0, 3000);
    }
  };
}
module.exports = { createAiProvider };
