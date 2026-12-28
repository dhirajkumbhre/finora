import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { makeApp } from './apiHelpers';
import { bearer, validTx } from './helpers';

describe('health and routing', () => {
  it('GET /health is public', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
  it('unknown routes return a JSON 404', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
  it('sets security headers and hides x-powered-by', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('authentication middleware', () => {
  const protectedRoutes: [string, string][] = [
    ['get', '/api/auth/me'], ['get', '/api/transactions'], ['post', '/api/transactions'],
    ['get', '/api/categories'], ['get', '/api/budgets?month=2026-06'], ['get', '/api/goals'],
    ['get', '/api/accounts'], ['get', '/api/recurring'], ['get', '/api/notifications'],
    ['get', '/api/reports/overview?from=2026-01-01&to=2026-12-31'], ['get', '/api/reports/export.csv?from=2026-01-01&to=2026-12-31'],
    ['delete', '/api/auth/me'],
  ];
  it('rejects every protected route without a token (401)', async () => {
    const { app } = makeApp();
    for (const [method, url] of protectedRoutes) {
      const res = await (request(app) as unknown as Record<string, (u: string) => request.Test>)[method](url);
      expect(res.status).toBe(401);
    }
  });
  it('rejects malformed and invalid tokens without leaking details', async () => {
    const { app } = makeApp();
    expect((await request(app).get('/api/auth/me').set('Authorization', 'Basic abc')).status).toBe(401);
    const bad = await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage');
    expect(bad.status).toBe(401);
    expect(JSON.stringify(bad.body).includes('garbage')).toBe(false);
  });
  it('accepts a valid token and bootstraps the user', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/auth/me').set(bearer('alice'));
    expect(res.status).toBe(200);
    expect(res.body.data.uid).toBe('alice');
    expect(res.body.data.profile.email).toBe('alice@example.com');
  });
  it('ignores a uid supplied by the client (header / query / body)', async () => {
    const { app } = makeApp();
    await request(app).get('/api/auth/me').set(bearer('alice'));
    await request(app).get('/api/auth/me').set(bearer('bob'));
    const res = await request(app)
      .post('/api/transactions?uid=bob')
      .set(bearer('alice')).set('X-User-Id', 'bob')
      .send(validTx({ userId: 'bob', uid: 'bob' }));
    expect(res.status).toBe(201);
    expect(res.body.data.userId).toBe('alice');
    const bobList = await request(app).get('/api/transactions').set(bearer('bob'));
    expect(bobList.body.data).toHaveLength(0);
  });
});

describe('transactions over HTTP', () => {
  it('full create / read / edit / delete flow with consistent response shapes', async () => {
    const { app } = makeApp();
    await request(app).get('/api/auth/me').set(bearer('alice'));
    const created = await request(app).post('/api/transactions').set(bearer('alice')).send(validTx());
    expect(created.status).toBe(201);
    const id = created.body.data.id;

    const got = await request(app).get(`/api/transactions/${id}`).set(bearer('alice'));
    expect(got.body.data.title).toBe('Lunch');

    const edited = await request(app).put(`/api/transactions/${id}`).set(bearer('alice')).send(validTx({ title: 'Dinner' }));
    expect(edited.status).toBe(200);
    expect(edited.body.data.title).toBe('Dinner');

    const listed = await request(app).get('/api/transactions?search=dinn').set(bearer('alice'));
    expect(listed.body.data).toHaveLength(1);
    expect(listed.body.meta.total).toBe(1);

    expect((await request(app).delete(`/api/transactions/${id}`).set(bearer('alice'))).status).toBe(204);
    expect((await request(app).get(`/api/transactions/${id}`).set(bearer('alice'))).status).toBe(404);
  });
  it("returns 404 (not 403) when another user's id is used: no existence leak", async () => {
    const { app } = makeApp();
    await request(app).get('/api/auth/me').set(bearer('alice'));
    await request(app).get('/api/auth/me').set(bearer('bob'));
    const id = (await request(app).post('/api/transactions').set(bearer('alice')).send(validTx())).body.data.id;
    expect((await request(app).get(`/api/transactions/${id}`).set(bearer('bob'))).status).toBe(404);
    expect((await request(app).put(`/api/transactions/${id}`).set(bearer('bob')).send(validTx())).status).toBe(404);
    expect((await request(app).delete(`/api/transactions/${id}`).set(bearer('bob'))).status).toBe(404);
  });
  it('returns 400 with field details for invalid input', async () => {
    const { app } = makeApp();
    await request(app).get('/api/auth/me').set(bearer('alice'));
    const res = await request(app).post('/api/transactions').set(bearer('alice')).send(validTx({ amountMinor: -5, date: 'tomorrow' }));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d: { path: string }) => d.path).sort()).toEqual(['amountMinor', 'date']);
  });
  it('rejects path-traversal style ids', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/transactions/..%2F..%2Fadmin').set(bearer('alice'));
    expect(res.status).toBe(400);
  });
});

describe('error handling', () => {
  it('malformed JSON gives 400 INVALID_JSON', async () => {
    const { app } = makeApp();
    const res = await request(app).post('/api/transactions').set(bearer('alice')).set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
  it('oversized bodies give 413', async () => {
    const { app } = makeApp();
    const res = await request(app).post('/api/transactions').set(bearer('alice')).send({ title: 'x'.repeat(200_000) });
    expect(res.status).toBe(413);
  });
  it('unexpected errors return a generic 500 without internals', async () => {
    const { app, store } = makeApp();
    store.list = async () => { throw new Error('secret firestore path users/alice failed'); };
    const res = await request(app).get('/api/transactions').set(bearer('alice'));
    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe('Something went wrong');
    expect(JSON.stringify(res.body).includes('secret')).toBe(false);
  });
  it('CORS only echoes allow-listed origins', async () => {
    const { app } = makeApp();
    const ok = await request(app).get('/health').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const evil = await request(app).get('/health').set('Origin', 'https://evil.example');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('reports, export and cron endpoint', () => {
  it('exports CSV for the caller only', async () => {
    const { app } = makeApp();
    await request(app).get('/api/auth/me').set(bearer('alice'));
    await request(app).post('/api/transactions').set(bearer('alice')).send(validTx({ title: '=1+1' }));
    const res = await request(app).get('/api/reports/export.csv?from=2026-01-01&to=2026-12-31').set(bearer('alice'));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text.includes("'=1+1")).toBe(true);
  });
  it('overview validates the range', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/reports/overview?from=2026-06-30&to=2026-06-01').set(bearer('alice'));
    expect(res.status).toBe(400);
  });
  it('cron endpoint requires the shared secret', async () => {
    const { app } = makeApp();
    expect((await request(app).post('/api/internal/recurring/run')).status).toBe(401);
    expect((await request(app).post('/api/internal/recurring/run').set('x-cron-secret', 'wrong-secret-0000000')).status).toBe(401);
    const ok = await request(app).post('/api/internal/recurring/run').set('x-cron-secret', 'test-secret-1234567');
    expect(ok.status).toBe(200);
  });
  it('DELETE /api/auth/me wipes only the caller', async () => {
    const { app } = makeApp();
    await request(app).get('/api/auth/me').set(bearer('alice'));
    await request(app).get('/api/auth/me').set(bearer('bob'));
    await request(app).post('/api/transactions').set(bearer('alice')).send(validTx());
    await request(app).post('/api/transactions').set(bearer('bob')).send(validTx());
    expect((await request(app).delete('/api/auth/me').set(bearer('alice'))).status).toBe(204);
    const bob = await request(app).get('/api/transactions').set(bearer('bob'));
    expect(bob.body.data).toHaveLength(1);
  });
});
