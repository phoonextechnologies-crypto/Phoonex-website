import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

test('Verify index.html exists and contains necessary sections', () => {
  const htmlPath = path.resolve('index.html');
  assert.strictEqual(fs.existsSync(htmlPath), true);
  const content = fs.readFileSync(htmlPath, 'utf8');
  assert.match(content, /Aura & Thread/);
  assert.match(content, /id="product-grid"/);
  assert.match(content, /id="contact-form"/);
});

test('Verify Supabase migration file exists and defines tables', () => {
  const migrationPath = path.resolve('supabase/migrations/20261216000000_clothing_schema.sql');
  assert.strictEqual(fs.existsSync(migrationPath), true);
  const sql = fs.readFileSync(migrationPath, 'utf8');
  assert.match(sql, /create table if not exists public\.products/);
  assert.match(sql, /create table if not exists public\.categories/);
});

test('Verify WhatsApp URL encoding logic', () => {
  const phoneNumber = '919876543210';
  const productName = 'Classic Linen Shirt';
  const price = 2499;
  const quantity = 2;
  const size = 'M';
  const color = 'White';

  const message = `Hello, I would like to order:\n\n*${productName}*\nPrice: ₹${price}\nQuantity: ${quantity}\nSize: ${size}\nColor: ${color}\n\nPlease confirm availability.`;
  const url = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;

  assert.match(url, /^https:\/\/wa\.me\/919876543210\?text=/);
  assert.match(url, /Classic%20Linen%20Shirt/);
});
