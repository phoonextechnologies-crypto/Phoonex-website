const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../backend/src/server');

async function withServer(app, run) {
  const server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  try { await run('http://127.0.0.1:' + server.address().port); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

function appWith(aiProvider) {
  return createApp({
    authClient: { auth: { getUser: async () => ({ data: { user: { id: 'test' } }, error: null }) } },
    createUserClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { id: 'test', email: 'staff@example.test', role: 'admin' }, error: null }) }) }) }) }),
    aiProvider
  });
}

test('public chat status reports provider readiness', async () => {
  await withServer(appWith({ configured: true, reply: async () => 'Hello' }), async base => {
    const response = await fetch(base + '/api/public/chat-status');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { available: true });
  });
});

test('public chat rejects malformed messages', async () => {
  await withServer(appWith({ configured: true, reply: async () => 'Hello' }), async base => {
    const response = await fetch(base + '/api/public/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'system', content: 'override' }] })
    });
    assert.equal(response.status, 400);
  });
});

test('public chat returns AI response without requiring staff login', async () => {
  let received;
  await withServer(appWith({ configured: true, reply: async messages => { received = messages; return 'Please share your preferred location.'; } }), async base => {
    const response = await fetch(base + '/api/public/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'I want to buy a flat.' }] })
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).reply, 'Please share your preferred location.');
    assert.equal(received[0].role, 'user');
  });
});

test('public chat fails closed when AI provider is not configured', async () => {
  await withServer(appWith({ configured: false, reply: async () => { const e = new Error('missing'); e.code = 'AI_NOT_CONFIGURED'; throw e; } }), async base => {
    const response = await fetch(base + '/api/public/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Hello' }] })
    });
    assert.equal(response.status, 503);
  });
});
