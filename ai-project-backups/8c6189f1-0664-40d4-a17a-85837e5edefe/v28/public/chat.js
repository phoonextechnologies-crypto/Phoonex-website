(() => {
  const cfg = window.PHOONEX_REAL_ESTATE_CONFIG || {};
  const messages = [];
  const host = document.getElementById('messages');
  const form = document.getElementById('chat-form');
  const input = document.getElementById('message');
  const send = document.getElementById('send');
  const status = document.getElementById('status');
  const notice = document.getElementById('notice');
  const apiBase = String(cfg.apiBaseUrl || '').replace(/\/$/, '');

  function addMessage(role, content) {
    const node = document.createElement('article');
    node.className = 'message ' + role;
    node.textContent = content;
    host.appendChild(node);
    host.scrollTop = host.scrollHeight;
  }
  async function checkStatus() {
    if (!apiBase) { status.textContent = 'Assistant setup is pending'; return; }
    try {
      const response = await fetch(apiBase + '/api/public/chat-status');
      const data = await response.json();
      status.textContent = data.available ? 'Available to help' : 'AI provider setup pending';
    } catch (_) { status.textContent = 'Assistant connection unavailable'; }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const content = input.value.trim();
    if (!content || send.disabled) return;
    if (!apiBase) { notice.textContent = 'Backend URL is not configured yet. Please contact the property team.'; return; }
    messages.push({ role: 'user', content });
    addMessage('user', content);
    input.value = '';
    send.disabled = true;
    status.textContent = 'Assistant is thinking…';
    try {
      const response = await fetch(apiBase + '/api/public/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: messages.slice(-8) })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Assistant request failed');
      messages.push({ role: 'assistant', content: data.reply });
      addMessage('assistant', data.reply);
      status.textContent = 'Available to help';
    } catch (error) {
      messages.pop();
      addMessage('assistant', error.message);
      status.textContent = 'Please try again later';
    } finally {
      send.disabled = false;
      input.focus();
    }
  });
  checkStatus();
})();
