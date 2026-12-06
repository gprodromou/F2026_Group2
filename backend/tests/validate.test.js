// validate.test.js: bad input is refused with 400 before it reaches the database (NFR04).
// One test for each rule from the build plan: a duration of 0, negative calories, a malformed email.
// tests/setup.js gives these tests an in-memory database and their own secret.

const request = require('supertest');
const db = require('../src/db/connection');
const { migrate } = require('../src/db/migrate');

// Make the tables in the test database, then load the app.
migrate(db);
const app = require('../src/app');

let token; // Anna's login token, filled in before the tests

// Before the tests: register Anna and log her in.
beforeAll(async () => {
  await request(app).post('/auth/register').send({ name: 'Anna', email: 'anna@example.com', password: 'secret123' });
  const res = await request(app).post('/auth/login').send({ email: 'anna@example.com', password: 'secret123' });
  token = res.body.token;
});

// Test 1 (NFR04): a workout of 0 minutes is refused.
test('a workout with a duration of 0 is refused with 400', async () => {
  const res = await request(app)
    .post('/workouts')
    .set('Authorization', `Bearer ${token}`)
    .send({ workoutDate: '2026-12-01', exerciseType: 'Running', duration: 0, caloriesBurned: 300 });
  expect(res.status).toBe(400);
  expect(res.body.error).toBe('Duration must be more than 0 minutes');
});

// Test 2 (NFR04): negative calories are refused.
test('a workout with negative calories is refused with 400', async () => {
  const res = await request(app)
    .post('/workouts')
    .set('Authorization', `Bearer ${token}`)
    .send({ workoutDate: '2026-12-01', exerciseType: 'Running', duration: 30, caloriesBurned: -50 });
  expect(res.status).toBe(400);
  expect(res.body.error).toBe('Calories cannot be negative');
});

// Test 3 (NFR04): an email without @ and a domain is refused at sign-up.
test('registering with a malformed email is refused with 400', async () => {
  const res = await request(app)
    .post('/auth/register')
    .send({ name: 'Ben', email: 'ben-at-example', password: 'secret123' });
  expect(res.status).toBe(400);
  expect(res.body.error).toBe('Email address is not valid');
});