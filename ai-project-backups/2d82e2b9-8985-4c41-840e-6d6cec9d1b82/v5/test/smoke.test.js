import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

test('verify essential source files exist', () => {
  const files = ['index.html', 'styles.css', 'app.js', 'supabase/migrations/20260330000000_demo_enquiries.sql', 'supabase/functions/demo-enquiry/index.ts'];
  for (const file of files) {
    const exists = fs.existsSync(path.join(process.cwd(), file));
    assert.strictEqual(exists, true, `Missing required file: ${file}`);
  }
});

test('verify frontend API contract matches backend endpoint', () => {
  const appJs = fs.readFileSync(path.join(process.cwd(), 'app.js'), 'utf8');
  assert.strictEqual(appJs.includes('/functions/v1/demo-enquiry'), true, 'Frontend must target /functions/v1/demo-enquiry');
});
