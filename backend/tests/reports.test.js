// reports.test.js: checks the progress reports and the admin performance report (TC40, RQ16, RQ21).
// Uses the demo data from seed.js: 10 workouts in the last 3 weeks.

const request = require('supertest');
const db = require('../src/db/connection');
const { migrate } = require('../src/db/migrate');
const { seed } = require('../src/db/seed');
const { makeRecommendation } = require('../src/lib/recommendation');

migrate(db);
seed(db);
const app = require('../src/app');

let userToken;
let adminToken;

// The last 3 weeks, as text, for the reports.
function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}
const from = daysAgo(20);
const to = daysAgo(0);

beforeAll(async () => {
  const user = await request(app).post('/auth/login').send({ email: 'demo@example.com', password: 'demo1234' });
  userToken = user.body.token;
  const admin = await request(app).post('/auth/login').send({ email: 'admin@example.com', password: 'admin1234' });
  adminToken = admin.body.token;
});

// Test 1: the recommendation rules (RQ16).
test('the recommendation depends on the workouts per week', () => {
  expect(makeRecommendation(0, '2026-11-01', '2026-11-07')).toContain('No workouts');
  expect(makeRecommendation(1, '2026-11-01', '2026-11-07')).toContain('Low activity');
  expect(makeRecommendation(3, '2026-11-01', '2026-11-07')).toContain('Good');
  expect(makeRecommendation(5, '2026-11-01', '2026-11-07')).toContain('Very active');
});

// Test 2: make a report for the last 3 weeks.
test('POST /reports makes and saves a report with a recommendation', async () => {
  const res = await request(app).post('/reports').set('Authorization', 'Bearer ' + userToken).send({ from: from, to: to });
  expect(res.statusCode).toBe(201);
  expect(res.body.workouts).toBe(10);
  expect(res.body.recommendation).toContain('Good'); // 10 workouts in 3 weeks = about 3.3 a week
});

// Test 3: a report without dates is refused.
test('a report without dates is refused with 400', async () => {
  const res = await request(app).post('/reports').set('Authorization', 'Bearer ' + userToken).send({});
  expect(res.statusCode).toBe(400);
});

// Test 4: the saved report is in my list.
test('GET /reports lists my saved report', async () => {
  const res = await request(app).get('/reports').set('Authorization', 'Bearer ' + userToken);
  expect(res.statusCode).toBe(200);
  expect(res.body.length).toBe(1);
  expect(res.body[0].total_workouts).toBe(10);
});

// Test 5: the admin's performance report about the demo user (RQ21).
test('the admin gets a performance report about a user', async () => {
  const res = await request(app)
    .get('/admin/reports/1?from=' + from + '&to=' + to)
    .set('Authorization', 'Bearer ' + adminToken);
  expect(res.statusCode).toBe(200);
  expect(res.body.user.email).toBe('demo@example.com');
  expect(res.body.totals.workouts).toBe(10);
  expect(res.body.recommendation).toBeTruthy();
});

// Test 6: a user that does not exist gives 404.
test('the admin report for an unknown user is 404', async () => {
  const res = await request(app)
    .get('/admin/reports/999?from=' + from + '&to=' + to)
    .set('Authorization', 'Bearer ' + adminToken);
  expect(res.statusCode).toBe(404);
});

// Test 7: a normal user cannot open the admin report (NFR02).
test('a normal user gets 403 for the admin report', async () => {
  const res = await request(app)
    .get('/admin/reports/1?from=' + from + '&to=' + to)
    .set('Authorization', 'Bearer ' + userToken);
  expect(res.statusCode).toBe(403);
});
