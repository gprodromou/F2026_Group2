// friendly.test.js: bad dates and other slips get a clear answer, not a wrong one (NFR04, NFR05). Test case TC42.
// Uses the demo data from seed.js. tests/setup.js gives these tests an in-memory database and their own secret.

const request = require('supertest');
const { authenticator } = require('otplib');
const db = require('../src/db/connection');
const { migrate } = require('../src/db/migrate');
const { seed } = require('../src/db/seed');
const { isDate } = require('../src/lib/dates');

migrate(db);
seed(db);
const app = require('../src/app');

let userToken;
let adminToken;

beforeAll(async () => {
  userToken = (await request(app).post('/auth/login').send({ email: 'demo@example.com', password: 'demo1234' })).body.token;
  adminToken = (await request(app).post('/auth/login').send({ email: 'admin@example.com', password: 'admin1234' })).body.token;
});

const get = (url, token = userToken) => request(app).get(url).set('Authorization', 'Bearer ' + token);
const post = (url, data, token = userToken) => request(app).post(url).set('Authorization', 'Bearer ' + token).send(data);

// Test 1 (NFR04): isDate accepts only real dates written like 2026-11-30.
test('isDate accepts real dates only', () => {
  expect(isDate('2026-11-30')).toBe(true);
  expect(isDate('2028-02-29')).toBe(true);
  for (const bad of ['hello', '2026-13-45', '2026-02-30', '30-11-2026', '', undefined, 20261130]) {
    expect(isDate(bad)).toBe(false);
  }
});

// Test 2 (RQ14, NFR04): the statistics refuse bad dates and a start after the end.
test('GET /stats refuses bad dates and a start after the end with 400', async () => {
  const bad = await get('/stats?from=abc&to=xyz');
  expect(bad.status).toBe(400);
  expect(bad.body.error).toBe('Dates must look like 2026-11-30');
  expect((await get('/stats?from=2026-12-31&to=2026-01-01')).status).toBe(400);
  expect((await get('/stats?from=2026-01-01&to=2026-12-31')).status).toBe(200);
});

// Test 3 (RQ14, NFR04): saving a report with bad dates is refused, so nothing wrong is saved.
test('POST /reports refuses bad dates and saves nothing', async () => {
  const before = (await get('/reports')).body.length;
  expect((await post('/reports', { from: 'abc', to: 'def' })).status).toBe(400);
  expect((await post('/reports', { from: '2026-12-31', to: '2026-01-01' })).status).toBe(400);
  expect((await get('/reports')).body.length).toBe(before);
});

// Test 4 (RQ21, NFR04): the admin report refuses bad dates too.
test('GET /admin/reports refuses bad dates with 400', async () => {
  const res = await get('/admin/reports/1?from=2026-13-45&to=2026-12-01', adminToken);
  expect(res.status).toBe(400);
});

// Test 5 (RQ07, NFR04): the workout list refuses a bad date filter.
test('GET /workouts refuses a bad date filter with 400', async () => {
  expect((await get('/workouts?from=abc')).status).toBe(400);
  expect((await get('/workouts?from=2000-01-01&to=2099-12-31')).status).toBe(200);
});

// Test 6 (RQ06): a workout with 0 calories keeps the 0 (it is not turned into "no value").
test('a workout with 0 calories is saved with 0', async () => {
  const added = await post('/workouts', { workoutDate: '2026-12-01', exerciseType: 'Stretching', duration: 20, caloriesBurned: 0 });
  expect(added.status).toBe(201);
  const saved = await get('/workouts/' + added.body.workoutId);
  expect(saved.body.calories_burned).toBe(0);
});

// Test 7 (UC14): when 2FA is already on, setting it up again is refused, so the phone app keeps working.
test('2FA setup is refused with 409 when 2FA is already on', async () => {
  const setup = await post('/auth/2fa/setup', {});
  expect(setup.status).toBe(200);
  const enable = await post('/auth/2fa/enable', { code: authenticator.generate(setup.body.secret) });
  expect(enable.status).toBe(200);

  const again = await post('/auth/2fa/setup', {});
  expect(again.status).toBe(409);
  expect(again.body.error).toBe('2FA is already on');
});

// Test 8 (UC14): a code that just ran out (30 seconds old) still logs in, but an old code does not.
// The 2FA of the demo user was switched on in test 7, and we need its key to make the codes.
test('login accepts the code of the step just before, but not an old one', async () => {
  const secret = db.prepare('SELECT totp_secret FROM users WHERE email = ?').get('demo@example.com').totp_secret;
  const login = (code) => request(app).post('/auth/login').send({ email: 'demo@example.com', password: 'demo1234', code });

  const justBefore = authenticator.clone({ epoch: Date.now() - 30000 }).generate(secret);
  expect((await login(justBefore)).status).toBe(200);

  const old = authenticator.clone({ epoch: Date.now() - 300000 }).generate(secret);
  const refused = await login(old);
  expect(refused.status).toBe(401);
  expect(refused.body.error).toBe('Wrong 2FA code');
});
