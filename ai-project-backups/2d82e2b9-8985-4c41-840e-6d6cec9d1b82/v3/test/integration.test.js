import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

test('Verify HTML and CSS assets exist', () => {
  const htmlPath = path.resolve('index.html');
  const cssPath = path.resolve('styles.css');
  const appPath = path.resolve('app.js');

  assert.strictEqual(fs.existsSync(htmlPath), true, 'index.html must exist');
  assert.strictEqual(fs.existsSync(cssPath), true, 'styles.css must exist');
  assert.strictEqual(fs.existsSync(appPath), true, 'app.js must exist');
});

test('Verify Supabase migration and edge function exist', () => {
  const migrationPath = path.resolve('supabase/migrations/20260309000000_create_enquiries.sql');
  const edgeFunctionPath = path.resolve('supabase/functions/enquiries/index.ts');

  assert.strictEqual(fs.existsSync(migrationPath), true, 'SQL migration must exist');
  assert.strictEqual(fs.existsSync(edgeFunctionPath), true, 'Deno Edge Function must exist');

  const migrationContent = fs.readFileSync(migrationPath, 'utf8');
  assert.match(migrationContent, /create table if not exists public\.enquiries/i);
  assert.match(migrationContent, /enable row level security/i);
});

test('Verify API endpoint contract alignment', () => {
  const appJsContent = fs.readFileSync(path.resolve('app.js'), 'utf8');
  assert.match(appJsContent, /\/functions\/v1\/enquiries/);

  const edgeContent = fs.readFileSync(path.resolve('supabase/functions/enquiries/index.ts'), 'utf8');
  assert.match(edgeContent, /enquiries/);
  assert.match(edgeContent, /POST/);
  assert.match(edgeContent, /GET/);
});
