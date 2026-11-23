/**
 * DB-free tests of the real Express app: authentication, role enforcement, input validation,
 * uploads and the money maths. Run with `npm test`. (Flows that need MongoDB are covered by the
 * manual checklist in the README.)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import jwt from 'jsonwebtoken';

process.env.UPLOADS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ix-up-'));
process.env.JWT_ACCESS_SECRET = 'test-secret-test-secret';

import { config } from '../config';
import { User } from '../models/User';
import { createApp } from '../app';
import { computeTotals } from '../utils/money';
import { normalizeConcept, toMediaPath } from '../modules/ai/ai.routes';
import { sniffImage } from '../modules/uploads/uploads.routes';

const users: Record<string, any> = {
  cust: { _id: '650000000000000000000001', name: 'C', email: 'c@x.in', role: 'customer', isActive: true },
  admin: { _id: '650000000000000000000002', name: 'A', email: 'a@x.in', role: 'admin', isActive: true },
  tech: { _id: '650000000000000000000003', name: 'T', email: 't@x.in', role: 'technician', isActive: true },
  gone: { _id: '650000000000000000000004', name: 'G', email: 'g@x.in', role: 'customer', isActive: false },
};
// Stub the only DB call made by authentication.
(User as any).findById = (id: string) => ({
  select: () => ({ lean: async () => Object.values(users).find((u) => u._id === String(id)) || null }),
});
const tokenFor = (u: any) => jwt.sign({ id: u._id, role: u.role }, config.jwtSecret);

let base = '';
let server: any;
test.before(async () => {
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const call = (method: string, url: string, who?: any, body?: any) =>
  fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(who ? { Authorization: `Bearer ${tokenFor(who)}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

test('health is public', async () => assert.equal((await call('GET', '/health')).status, 200));

test('protected routes reject missing / bad tokens', async () => {
  assert.equal((await call('GET', '/api/v1/projects')).status, 401);
  const r = await fetch(base + '/api/v1/projects', { headers: { Authorization: 'Bearer nope' } });
  assert.equal(r.status, 401);
});

test('suspended accounts are locked out even with a valid token', async () => {
  assert.equal((await call('GET', '/api/v1/auth/me', users.gone)).status, 401);
});

test('customers cannot reach admin-only endpoints (privilege escalation closed)', async () => {
  for (const [m, u, b] of [
    ['GET', '/api/v1/users'], ['PATCH', '/api/v1/users/650000000000000000000001', { role: 'super_admin' }],
    ['POST', '/api/v1/users', { name: 'x', email: 'x@x.in', password: 'password1', role: 'admin' }],
    ['GET', '/api/v1/reports/dashboard'], ['GET', '/api/v1/reports/analytics'],
    ['GET', '/api/v1/expenses'], ['POST', '/api/v1/expenses', { title: 't', category: 'c', amount: 5 }],
    ['POST', '/api/v1/quotations', { title: 't' }], ['POST', '/api/v1/invoices', {}],
    ['GET', '/api/v1/coupons'], ['POST', '/api/v1/services', { name: 'x', category: 'y' }],
    ['POST', '/api/v1/payments/manual', {}], ['GET', '/api/v1/ai/health'],
  ] as any[]) {
    const r = await call(m, u, users.cust, b);
    assert.equal(r.status, 403, `${m} ${u} should be 403 for a customer, got ${r.status}`);
  }
});

test('technicians cannot see finance or quotations', async () => {
  assert.equal((await call('GET', '/api/v1/invoices', users.tech)).status, 403);
  assert.equal((await call('GET', '/api/v1/expenses', users.tech)).status, 403);
  assert.equal((await call('POST', '/api/v1/quotations/650000000000000000000009/respond', users.tech, { decision: 'approve' })).status, 403);
});

test('input validation happens before the database', async () => {
  assert.equal((await call('POST', '/api/v1/auth/login', undefined, {})).status, 400);
  assert.equal((await call('POST', '/api/v1/auth/register', undefined, { name: 'A', email: 'bad', password: 'longenough' })).status, 400);
  assert.equal((await call('POST', '/api/v1/auth/register', undefined, { name: 'A', email: 'a@b.co', password: 'short' })).status, 400);
  assert.equal((await call('POST', '/api/v1/bookings', users.cust, { serviceCategory: 'Plumbing', scheduledDate: 'nonsense' })).status, 400);
  assert.equal((await call('POST', '/api/v1/ai-designs/generate', users.cust, { roomType: 'Bedroom' })).status, 400); // photo required
  assert.equal((await call('POST', '/api/v1/reviews', users.cust, { rating: 9 })).status, 400);
  assert.equal((await call('GET', '/api/v1/projects/not-an-id', users.cust)).status, 400);
  const bad = await fetch(base + '/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
  assert.equal(bad.status, 400);
});

test('the AI webhook needs the shared secret', async () => {
  assert.equal((await call('POST', '/api/v1/ai-designs/webhook', undefined, { job_id: 'x' })).status, 403);
});

test('media proxy rejects path tricks', async () => {
  assert.equal((await fetch(base + '/media/..%2Fsecret.png')).status, 400);
  assert.equal((await fetch(base + '/media/evil.sh')).status, 400);
});

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test('uploads store real images and refuse everything else', async () => {
  const ok = await call('POST', '/api/v1/uploads', users.cust, { dataUrl: 'data:image/png;base64,' + PNG.toString('base64') });
  assert.equal(ok.status, 201);
  const url = (await ok.json()).data.url as string;
  assert.match(url, /^\/uploads\/\d{4}-\d{2}\/[0-9a-f]{32}\.png$/);
  const served = await fetch(base + url);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get('content-type'), 'image/png');
  const html = await call('POST', '/api/v1/uploads', users.cust, { dataUrl: 'data:image/png;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64') });
  assert.equal(html.status, 400);
  assert.equal((await call('POST', '/api/v1/uploads', undefined, { base64: 'x' })).status, 401);
  assert.equal(sniffImage(PNG)?.ext, 'png');
});

test('quotation maths is computed on the server and clamps abuse', () => {
  const t = computeTotals([{ description: 'Paint', quantity: 2, unitPrice: 1000 }, { description: 'Bad', quantity: -1, unitPrice: 5 }, { description: '', quantity: 1, unitPrice: 5 }], 18, 500);
  assert.equal(t.items.length, 1);
  assert.equal(t.subtotal, 2000);
  assert.equal(t.taxAmount, 270);
  assert.equal(t.totalAmount, 1770);
  assert.equal(computeTotals([{ description: 'x', quantity: 1, unitPrice: 100 }], 18, 9999).discount, 100); // discount capped
  assert.equal(computeTotals([{ description: 'x', quantity: 1, unitPrice: 100 }], 500, 0).taxPercent, 100);
  assert.equal(computeTotals('garbage' as any).items.length, 0);
});

test('AI concept normalisation + media path mapping', () => {
  assert.equal(toMediaPath('/generated/a.jpg'), '/media/a.jpg');
  assert.equal(toMediaPath('https://x/y.jpg'), 'https://x/y.jpg');
  const c = normalizeConcept({ concept_id: 'c1', title: 'T', style: 'Modern', generated_image_url: '/generated/a.jpg', design_description: 'd',
    color_palette: ['#fff'], estimated_cost: { total_estimated_cost_inr: 1000, breakdown: { painting: { amount_inr: 400 }, labour: { amount_inr: 600 } } } });
  assert.equal(c.imageUrl, '/media/a.jpg');
  assert.equal(c.generated_image_url, '/media/a.jpg');
  assert.deepEqual(c.costBreakdown, { painting: 400, labour: 600 });
  assert.equal(c.totalEstimatedCostInr, 1000);
});
