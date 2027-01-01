const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../server');

async function withServer(fetchImpl, run) {
  const server = createApp({ fetchImpl }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;

  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

test('accepts a valid prefix and forwards padding to Pwned Passwords', async () => {
  await withServer(async (url, options) => {
    assert.equal(url, 'https://api.pwnedpasswords.com/range/ABCDE');
    assert.equal(options.headers['Add-Padding'], 'true');
    return new Response('0123456789ABCDEF0123456789ABCDEF:12\r\n', { status: 200 });
  }, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/pwned-range`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ hashPrefix: 'aBcDe' }),
    });

    assert.equal(response.status, 200);
    assert.match(await response.text(), /^0123456789/);
  });
});

test('rejects missing, malformed and full-hash inputs', async () => {
  await withServer(async () => {
    throw new Error('The upstream API should not be called');
  }, async (baseUrl) => {
    for (const hashPrefix of [undefined, 'ABC', 'ABCDE1', 'A'.repeat(40), 'ABCDE<script>']) {
      const response = await fetch(`${baseUrl}/api/pwned-range`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ hashPrefix }),
      });
      assert.equal(response.status, 400);
    }
  });
});

test('returns a leak-check unavailable response when the upstream fails', async () => {
  await withServer(async () => {
    throw new Error('network unavailable');
  }, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/pwned-range`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ hashPrefix: 'ABCDE' }),
    });

    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: 'Could not check for leaks' });
  });
});
