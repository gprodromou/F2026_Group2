// goals.dates.test.js: this test file checks that a goal cannot be set or moved to a date in the past (NFR04, demo feedback).
// tests/setup.js gives these tests an in-memory database and their own secret.

const request = require('supertest');
const db = require('../src/db/connection');
const { migrate } = require('../src/db/migrate');
const { createToken } = require('../src/auth/jwt');
const goals = require('../src/db/goals');

migrate(db);
const app = require('../src/app');

// One user with one goal that ends far in the future.
let token;
let goalId;
beforeAll(() => {
  const userId = db
    .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run('Anna', 'anna@example.com', 'not-a-real-hash').lastInsertRowid;
  token = createToken({ user_id: userId, role: 'user' });
  goalId = goals.createGoal(userId, { goalType: 'calories', targetValue: 1000, targetDate: '2099-12-31' });
});

// Yesterday as text like '2026-11-28': always in the past, whatever day the tests run.
const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

// Test 1 (NFR04): creating a goal that ends yesterday is refused with a clear message.
test('a new goal with a date in the past is refused with 400', async () => {
  const res = await request(app)
    .post('/goals')
    .set('Authorization', `Bearer ${token}`)
    .send({ goalType: 'calories', targetValue: 1000, targetDate: yesterday });

  expect(res.status).toBe(400);
  expect(res.body.error).toBe('Target date cannot be in the past');
});

// Test 2 (NFR04): moving an existing goal to yesterday is refused the same way.
test('editing a goal to a date in the past is refused with 400', async () => {
  const res = await request(app)
    .put(`/goals/${goalId}`)
    .set('Authorization', `Bearer ${token}`)
    .send({ goalType: 'calories', targetValue: 1000, targetDate: yesterday });

  expect(res.status).toBe(400);
  expect(res.body.error).toBe('Target date cannot be in the past');
});