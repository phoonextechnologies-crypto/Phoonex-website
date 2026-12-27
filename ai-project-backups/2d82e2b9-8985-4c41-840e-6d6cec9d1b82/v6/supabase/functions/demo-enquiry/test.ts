import { assertEquals } from 'https://deno.land/std@0.168.0/testing/asserts.ts'

Deno.test('Enquiry validation check - missing fields', async () => {
  const res = await fetch('http://localhost:54321/functions/v1/demo-enquiry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '' }),
  })
  assertEquals(res.status, 400)
  const data = await res.json()
  assertEquals(data.error, 'Missing or invalid required fields')
})
