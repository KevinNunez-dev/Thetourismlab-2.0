import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost } from '../functions/api/subscribe.js';

const originalFetch = globalThis.fetch;
const env = { CLOUDFLARE_ACCOUNT_ID: 'test-account', CLOUDFLARE_EMAIL_API_TOKEN: 'test-token', TURNSTILE_SECRET_KEY: 'test-secret' };
const request = (email = 'visitor@example.com') => new Request('https://preview.example.com/api/subscribe', {
  method: 'POST',
  body: new URLSearchParams({ email, 'cf-turnstile-response': 'test-token' }),
});
afterEach(() => { globalThis.fetch = originalFetch; });

test('sends a validated newsletter subscription request', async () => {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return Response.json(calls.length === 1 ? { success: true, hostname: 'preview.example.com' } : { success: true });
  };
  const response = await onRequestPost({ request: request(), env });
  assert.equal(response.status, 200);
  assert.equal(calls.length, 2);
  assert.match(JSON.parse(calls[1].init.body).text, /visitor@example\.com/);
});

test('rejects an invalid newsletter email without external calls', async () => {
  globalThis.fetch = async () => { throw new Error('unexpected fetch'); };
  const response = await onRequestPost({ request: request('not-an-email'), env });
  assert.equal(response.status, 400);
});

test('reports missing newsletter configuration', async () => {
  const response = await onRequestPost({ request: request(), env: {} });
  assert.equal(response.status, 503);
});
