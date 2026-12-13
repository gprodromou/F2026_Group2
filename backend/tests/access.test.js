// access.test.js: every user only sees and changes their own data, and every route checks who is calling (NFR03, NFR02).
// Test case TC43. Uses the demo data from seed.js (the demo user has workouts, goals, and later a report).
// tests/setup.js gives these tests an in-memory database and their own secret.

const request = require('supertest');
const db = require('../src/db/connection');
const { migrate } = require('../src/db/migrate');
const { seed } = require('../src/db/seed');

migrate(db);
seed(db);
const app = require('../src/app');

let demoToken; // the demo user (has the data)
let benToken; // another user (has nothing)
let adminToken;
let workoutId; // a workout of the demo user
let goalId; // a goal of the demo user

const as = (token, method, url, data) => {
  const req = request(app)[method](url).set('Authorization', 'Bearer ' + token);
  return data ? req.send(data) : req;
};
const login = async (email, password) => (await request(app).post('/auth/login').send({ email, password })).body.token;

beforeAll(async () => {
  demoToken = await login('demo@example.com', 'demo1234');
  adminToken = await login('admin@example.com', 'admin1234');
  await request(app).post('/auth/register').send({ name: 'Ben', email: 'ben@example.com', password: 'secret123' });
  benToken = await login('ben@example.com', 'secret123');

  const today = new Date().toISOString().slice(0, 10);
  workoutId = (await as(demoToken, 'post', '/workouts', { workoutDate: today, exerciseType: 'Running', duration: 30, caloriesBurned: 300 })).body.workoutId;
  goalId = (await as(demoToken, 'post', '/goals', { goalType: 'workouts', targetValue: 50, targetDate: '2099-12-31' })).body.goalId;
  await as(demoToken, 'post', '/reports', { from: '2000-01-01', to: '2099-12-31' });
});

// Every route that needs a login, as [method, address].
const PROTECTED = [
  ['get', '/workouts'], ['post', '/workouts'], ['get', '/workouts/1'], ['put', '/workouts/1'], ['delete', '/workouts/1'],
  ['get', '/goals'], ['post', '/goals'], ['get', '/goals/1'], ['get', '/goals/1/progress'], ['put', '/goals/1'], ['delete', '/goals/1'],
  ['get', '/stats'], ['get', '/stats/trend'], ['get', '/reports'], ['post', '/reports'], ['get', '/profile'], ['put', '/profile'],
  ['get', '/share/goals/1'], ['put', '/me/password'], ['get', '/me'], ['post', '/auth/2fa/setup'], ['post', '/auth/2fa/enable'],
  ['get', '/admin/users'], ['get', '/admin/users/1'], ['patch', '/admin/users/1'], ['delete', '/admin/users/1'],
  ['get', '/admin/exercise-plans'], ['get', '/admin/goal-templates'], ['get', '/admin/reports/1'],
];

// Test 1 (NFR03): without a token every one of these routes answers 401.
test('no token: every protected route answers 401', async () => {
  for (const [method, url] of PROTECTED) {
    const res = await request(app)[method](url);
    expect([method, url, res.status]).toEqual([method, url, 401]);
  }
});

// Test 2 (NFR03): a made-up or changed token is refused with 401 too.
test('a made-up token is refused with 401', async () => {
  const res = await as('not.a.real.token', 'get', '/workouts');
  expect(res.status).toBe(401);
  expect(res.body.error).toBe('Invalid or expired token');
});

// Test 3 (NFR03): a user with no data sees nothing of the demo user's data in any list.
test('another user sees none of my workouts, goals, reports or numbers', async () => {
  expect((await as(benToken, 'get', '/workouts')).body).toEqual([]);
  expect((await as(benToken, 'get', '/goals')).body).toEqual([]);
  expect((await as(benToken, 'get', '/reports')).body).toEqual([]);
  const stats = (await as(benToken, 'get', '/stats')).body;
  expect(stats.totals.workouts).toBe(0);
  expect(stats.totals.calories).toBe(0);
  // The demo user does have data, so the empty lists above are not just an empty database.
  expect((await as(demoToken, 'get', '/workouts')).body.length).toBeGreaterThan(5);
  expect((await as(demoToken, 'get', '/reports')).body.length).toBe(1);
});

// Test 4 (NFR03): another user cannot read, change or delete my workout, and it stays as it was.
test("another user cannot read, edit or delete my workout (404) and it stays", async () => {
  const url = '/workouts/' + workoutId;
  expect((await as(benToken, 'get', url)).status).toBe(404);
  const edit = await as(benToken, 'put', url, { workoutDate: '2026-11-01', exerciseType: 'Yoga', duration: 5 });
  expect(edit.status).toBe(404);
  expect((await as(benToken, 'delete', url)).status).toBe(404);

  const mine = await as(demoToken, 'get', url);
  expect(mine.status).toBe(200);
  expect(mine.body.exercise_type).toBe('Running');
});

// Test 5 (NFR03): the same for my goal, its progress and its share summary.
test("another user cannot read, edit, delete or share my goal (404) and it stays", async () => {
  const url = '/goals/' + goalId;
  expect((await as(benToken, 'get', url)).status).toBe(404);
  expect((await as(benToken, 'get', url + '/progress')).status).toBe(404);
  expect((await as(benToken, 'put', url, { goalType: 'calories', targetValue: 1, targetDate: '2099-12-31' })).status).toBe(404);
  expect((await as(benToken, 'delete', url)).status).toBe(404);
  expect((await as(benToken, 'get', '/share/goals/' + goalId)).status).toBe(404);

  const mine = await as(demoToken, 'get', url);
  expect(mine.status).toBe(200);
  expect(mine.body.goal_type).toBe('workouts');
});

// Test 6 (NFR02): a normal user is refused (403) on every admin route.
test('a normal user gets 403 on every admin route', async () => {
  for (const [method, url] of PROTECTED.filter(([, u]) => u.startsWith('/admin'))) {
    const res = await as(demoToken, method, url);
    expect([method, url, res.status]).toEqual([method, url, 403]);
  }
});

// Test 7 (NFR02): an admin is refused (403) on the routes of normal users.
test('an admin gets 403 on the routes of normal users', async () => {
  const userRoutes = PROTECTED.filter(([, u]) => !u.startsWith('/admin') && u !== '/me');
  for (const [method, url] of userRoutes) {
    const res = await as(adminToken, method, url);
    expect([method, url, res.status]).toEqual([method, url, 403]);
  }
});
