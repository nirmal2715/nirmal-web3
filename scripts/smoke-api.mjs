import assert from 'node:assert/strict';
import handler from '../api/contact.js';

let ipSuffix = 10;

const invoke = async ({ method = 'POST', body = {}, headers = {} } = {}) => {
  const response = {
    headers: {},
    payload: null,
    statusCode: 200,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; }
  };

  await handler({
    method,
    body,
    headers: { host: 'localhost:8765', ...headers },
    socket: { remoteAddress: `127.0.0.${ipSuffix++}` }
  }, response);

  return response;
};

for (const key of ['RESEND_API_KEY', 'CONTACT_TO_EMAIL', 'CONTACT_FROM_EMAIL']) delete process.env[key];

assert.equal((await invoke({ method: 'GET' })).statusCode, 405);
assert.equal((await invoke({ headers: { origin: 'https://example.com' } })).statusCode, 403);
assert.equal((await invoke({ body: '{not-json' })).statusCode, 400);
assert.equal((await invoke({ body: { message: 'x'.repeat(12_100) } })).statusCode, 413);
assert.equal((await invoke({ body: { company_website: 'bot-filled-this' } })).statusCode, 200);
assert.equal((await invoke({ body: {} })).statusCode, 400);
assert.equal((await invoke({ body: {
  name: 'Test Person', email: 'not-an-email', opportunityType: 'Partnership', message: 'Hello'
} })).statusCode, 400);
assert.equal((await invoke({ body: {
  name: 'Test Person', email: 'test@example.com', opportunityType: 'Partnership', message: 'Hello'
} })).statusCode, 503);
assert.equal((await invoke({ body: {
  kind: 'cv_request', name: 'Test Person', company: 'Example', email: 'test@example.com',
  role: 'Founder', reason: 'Verified opportunity'
} })).statusCode, 503);

console.log('API smoke tests passed: method, origin, payload, honeypot, validation, and unconfigured-delivery paths.');
