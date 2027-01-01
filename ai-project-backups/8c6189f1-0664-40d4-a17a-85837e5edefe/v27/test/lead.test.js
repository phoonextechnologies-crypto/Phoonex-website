const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../backend/src/server');
const { leadSchema } = require('../backend/src/leadSchema');

function makeDb() {
  const profiles = [
    { id: '11111111-1111-4111-8111-111111111111', email: 'admin@example.com', role: 'admin' },
    { id: '22222222-2222-4222-8222-222222222222', email: 'agent1@example.com', role: 'sales_agent' },
    { id: '33333333-3333-4333-8333-333333333333', email: 'agent2@example.com', role: 'sales_agent' }
  ];
  const leads = [
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', name: 'Owned lead', assigned_agent: profiles[1].id, status: 'new' },
    { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', name: 'Other lead', assigned_agent: profiles[2].id, status: 'new' }
  ];

  function from(table) {
    const q = { action: 'select', rows: null, patch: null, filters: [] };
    q.select = () => q;
    q.eq = (key, value) => { q.filters.push([key, value]); return q; };
    q.insert = rows => { q.action = 'insert'; q.rows = rows; return q; };
    q.update = patch => { q.action = 'update'; q.patch = patch; return q; };
    const filtered = () => {
      let source = table === 'profiles' ? profiles : leads;
      for (const [key, value] of q.filters) source = source.filter(row => row[key] === value);
      return source;
    };
    q.single = async () => {
      if (q.action === 'insert') {
        const row = { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', ...q.rows[0] };
        leads.push(row);
        return { data: row, error: null };
      }
      if (q.action === 'update') {
        const row = filtered()[0];
        if (!row) return { data: null, error: new Error('not found') };
        Object.assign(row, q.patch);
        return { data: row, error: null };
      }
      const row = filtered()[0];
      return row ? { data: row, error: null } : { data: null, error: new Error('not found') };
    };
    q.then = (resolve, reject) => Promise.resolve({ data: filtered(), error: null }).then(resolve, reject);
    return q;
  }
  return { from, leads };
}

async function startServer(t, role, userId) {
  const db = makeDb();
  const authClient = { auth: { getUser: async token => {
    if (token !== 'valid-token') return { data: { user: null }, error: new Error('invalid') };
    return { data: { user: { id: userId } }, error: null };
  } } };
  const profilesById = {
    '11111111-1111-4111-8111-111111111111': { id: userId, email: 'admin@example.com', role },
    '22222222-2222-4222-8222-222222222222': { id: userId, email: 'agent1@example.com', role }
  };
  const originalFrom = db.from;
  db.from = table => {
    const builder = originalFrom(table);
    if (table === 'profiles' && role === 'admin') {
      const oldEq = builder.eq;
      builder.eq = (key, value) => oldEq(key, value);
    }
    return builder;
  };
  // Make the authenticated profile available for the chosen test identity.
  const profile = { id: userId, email: 'test@example.com', role };
  const profileQuery = db.from('profiles');
  const originalSingle = profileQuery.single;
  let databaseClientToken = null;
  const app = createApp({ authClient, createUserClient: token => { databaseClientToken = token; return ({
    from(table) {
      if (table === 'profiles') return {
        select: () => ({ eq: () => ({ single: async () => ({ data: profile, error: null }) }) })
      };
      return db.from(table);
    }
  }) } });
  const server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}`;
  return { url, db, getDatabaseClientToken: () => databaseClientToken };
}

test('the production lead schema is the schema used by validation', () => {
  const good = { name: 'A Person', email: 'a@example.com', phone: '+919876543210', budget: 500000, location: 'Delhi' };
  assert.equal(leadSchema.validate(good).error, undefined);
  assert.ok(leadSchema.validate({ ...good, email: 'bad-email' }).error);
  assert.ok(leadSchema.validate({ ...good, budget: -10 }).error);
  assert.ok(leadSchema.validate({ ...good, unexpected: true }).error);
});

test('rejects requests without a bearer token', async t => {
  const { url } = await startServer(t, 'admin', '11111111-1111-4111-8111-111111111111');
  const response = await fetch(url + '/api/leads');
  assert.equal(response.status, 401);
});

test('rejects invalid Supabase sessions', async t => {
  const { url } = await startServer(t, 'admin', '11111111-1111-4111-8111-111111111111');
  const response = await fetch(url + '/api/leads', { headers: { Authorization: 'Bearer bad-token' } });
  assert.equal(response.status, 401);
});

test('sales agent cannot submit a different assigned_agent', async t => {
  const agentId = '22222222-2222-4222-8222-222222222222';
  const { url } = await startServer(t, 'sales_agent', agentId);
  const response = await fetch(url + '/api/leads', {
    method: 'POST',
    headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'New Lead', email: 'new@example.com', phone: '+919876543210', budget: 100000, location: 'Delhi', assigned_agent: '33333333-3333-4333-8333-333333333333' })
  });
  assert.equal(response.status, 201);
  const created = await response.json();
  assert.equal(created.assigned_agent, agentId);
});

test('sales agent cannot transfer ownership of an existing lead', async t => {
  const agentId = '22222222-2222-4222-8222-222222222222';
  const { url } = await startServer(t, 'sales_agent', agentId);
  const response = await fetch(url + '/api/leads/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', {
    method: 'PUT',
    headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ assigned_agent: '33333333-3333-4333-8333-333333333333' })
  });
  assert.equal(response.status, 403);
});


test('uses the validated bearer token for the database client', async t => {
  const { url, getDatabaseClientToken } = await startServer(t, 'admin', '11111111-1111-4111-8111-111111111111');
  const response = await fetch(url + '/api/leads', { headers: { Authorization: 'Bearer valid-token' } });
  assert.equal(response.status, 200);
  assert.equal(getDatabaseClientToken(), 'valid-token');
});


test('profile endpoint returns the authenticated staff role', async t => {
  const { url } = await startServer(t, 'admin', '11111111-1111-4111-8111-111111111111');
  const response = await fetch(url + '/api/profile', { headers: { Authorization: 'Bearer valid-token' } });
  assert.equal(response.status, 200);
  const profile = await response.json();
  assert.equal(profile.role, 'admin');
});

test('sales agents cannot access the sales-agent assignment directory', async t => {
  const agentId = '22222222-2222-4222-8222-222222222222';
  const { url } = await startServer(t, 'sales_agent', agentId);
  const response = await fetch(url + '/api/agents', { headers: { Authorization: 'Bearer valid-token' } });
  assert.equal(response.status, 403);
});
