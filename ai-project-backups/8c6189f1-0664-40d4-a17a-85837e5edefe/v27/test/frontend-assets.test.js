const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..', 'public');

test('dashboard includes sign-in, role-aware lead view and lead form', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const marker of ['login-form', 'lead-list', 'lead-form', 'user-role', 'logout-button']) assert.ok(html.includes(marker), 'missing ' + marker);
});

test('frontend sends the Supabase access token to protected API routes', () => {
  const js = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(js, /Authorization:\s*"Bearer "\s*\+\s*session\.access_token/);
  assert.match(js, /signInWithPassword/);
  assert.match(js, /\/api\/leads/);
});

test('browser configuration does not contain a service-role key', () => {
  const config = fs.readFileSync(path.join(root, 'config.js'), 'utf8');
  assert.match(config, /supabaseAnonKey/);
  assert.doesNotMatch(config, /service_role|SUPABASE_SECRET_KEYS/i);
});
