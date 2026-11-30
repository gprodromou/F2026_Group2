// stats.test.js: checks the statistics routes (TC30, RQ14, RQ15).
// Uses the demo data from seed.js: 10 workouts in the last 3 weeks, 3030 calories, 410 minutes.

const request = require('supertest');
const db = require('../src/db/connection');
const { migrate } = require('../src/db/migrate');
const { seed } = require('../src/db/seed');

migrate(db);
seed(db);
const app = require('../src/app');

let userToken;
let adminToken;

beforeAll(async () => {
  const user = await request(app).post('/auth/login').send({ email: 'demo@example.com', password: 'demo1234' });
  userToken = user.body.token;
  const admin = await request(app).post('/auth/login').send({ email: 'admin@example.com', password: 'admin1234' });
  adminToken = admin.body.token;
});

// Test 1: no token, no statistics.
test('without a token the statistics are refused with 401', async () => {
  const res = await request(app).get('/stats');
  expect(res.statusCode).toBe(401);
});

// Test 2: the totals of all the demo workouts.
test('GET /stats gives the totals of all my workouts', async () => {
  const res = await request(app).get('/stats').set('Authorization', 'Bearer ' + userToken);
  expect(res.statusCode).toBe(200);
  expect(res.body.totals.workouts).toBe(10);
  expect(res.body.totals.calories).toBe(3030);
  expect(res.body.totals.duration).toBe(410);
});

// Test 3: a period with no workouts gives zeros.
test('a period with no workouts gives 0', async () => {
  const res = await request(app).get('/stats?from=2000-01-01&to=2000-12-31').set('Authorization', 'Bearer ' + userToken);
  expect(res.body.totals.workouts).toBe(0);
  expect(res.body.totals.calories).toBe(0);
});

// Test 4: the weekly trend has 4 weeks, and together they hold all 10 workouts.
test('the weekly trend has 4 weeks with all 10 workouts', async () => {
  const res = await request(app).get('/stats/trend?period=week').set('Authorization', 'Bearer ' + userToken);
  expect(res.statusCode).toBe(200);
  expect(res.body.length).toBe(4);

  let total = 0;
  for (const week of res.body) {
    total = total + week.workouts;
  }
  expect(total).toBe(10);
});

// Test 5: the monthly trend has 6 months.
test('the monthly trend has 6 months', async () => {
  const res = await request(app).get('/stats/trend?period=month').set('Authorization', 'Bearer ' + userToken);
  expect(res.statusCode).toBe(200);
  expect(res.body.length).toBe(6);
});

// Test 6: a wrong period is refused.
test('a wrong period is refused with 400', async () => {
  const res = await request(app).get('/stats/trend?period=year').set('Authorization', 'Bearer ' + userToken);
  expect(res.statusCode).toBe(400);
});

// Test 7: the admin has no workouts of their own, so the user statistics are refused (NFR02).
test('the admin gets 403 for the user statistics', async () => {
  const res = await request(app).get('/stats').set('Authorization', 'Bearer ' + adminToken);
  expect(res.statusCode).toBe(403);
});
