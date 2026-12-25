const test = require('node:test');
const assert = require('node:assert');
const { app } = require('../src/app');

test('Health endpoint returns success status', async () => {
    const server = app.listen(0);
    const port = server.address().port;
    try {
        const response = await fetch(`http://localhost:${port}/api/health`);
        const data = await response.json();
        assert.strictEqual(response.status, 200);
        assert.strictEqual(data.status, 'ok');
    } finally {
        await new Promise((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
        });
    }
});
