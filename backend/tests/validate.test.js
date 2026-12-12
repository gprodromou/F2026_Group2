// validate.test.js: bad input is refused with 400 before it reaches the database (NFR04).
// One test for each rule from the build plan: a duration of 0, negative calories, a malformed email,
// then the gaps Marius found while testing (week 9): bad workout values, bad sign-up values, a short new password.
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

// Test 4 (NFR04): the workout values Marius found were accepted (week 9).
// One input for each new rule; each is refused with its own message.
test('a workout with a wrong date, a future date, a too-long duration or a blank type is refused with 400', async () => {
  // A date 3 days from now, written like 2026-12-15.
  const future = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const good = { workoutDate: '2026-12-01', exerciseType: 'Running', duration: 30 };

  const cases = [
    [{ ...good, workoutDate: '2026-13-45' }, 'Date must look like 2026-11-30'],
    [{ ...good, workoutDate: future }, 'A workout cannot be in the future'],
    [{ ...good, duration: 99999 }, 'Duration cannot be more than 1440 minutes (one day)'],
    [{ ...good, exerciseType: '   ' }, 'Exercise type cannot be empty'],
  ];

  for (const [workout, message] of cases) {
    const res = await request(app).post('/workouts').set('Authorization', `Bearer ${token}`).send(workout);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe(message);
  }
});

// Test 5 (NFR04, NFR01): the sign-up values Marius found were accepted (week 9).
test('registering with a short password, a negative height or a wrong date of birth is refused with 400', async () => {
  const good = { name: 'Ben', email: 'ben@example.com', password: 'secret123' };

  const cases = [
    [{ ...good, password: 'a' }, 'Password must have at least 8 characters'],
    [{ ...good, height: -170 }, 'Height must be a number between 50 and 300 cm'],
    [{ ...good, dateOfBirth: 'hello' }, 'Date of birth must look like 2000-05-17 and cannot be in the future'],
  ];

  for (const [user, message] of cases) {
    const res = await request(app).post('/auth/register').send(user);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe(message);
  }
});

// Test 6 (NFR04, NFR01): changing to a password shorter than 8 characters is refused,
// and the old password still works afterwards.
test('changing to a 1-character password is refused with 400', async () => {
  const res = await request(app)
    .put('/me/password')
    .set('Authorization', `Bearer ${token}`)
    .send({ currentPassword: 'secret123', newPassword: 'a' });
  expect(res.status).toBe(400);
  expect(res.body.error).toBe('New password must have at least 8 characters');

  const login = await request(app).post('/auth/login').send({ email: 'anna@example.com', password: 'secret123' });
  expect(login.status).toBe(200);
});