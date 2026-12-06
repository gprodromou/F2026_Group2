// goals.workout.test.js: saving a workout tells the user which goals it counts towards (RQ13, UC07).
// Demo feedback from Prof Costas: logging a workout should recognise a current goal.
// tests/setup.js gives these tests an in-memory database and their own secret.

const request = require('supertest');
const db = require('../src/db/connection');
const { migrate } = require('../src/db/migrate');

// Make the tables in the test database, then load the app.
migrate(db);
const app = require('../src/app');

let token;  // Anna's login token
let goalId; // Anna's goal: burn 1000 calories, set today, ends in 2099

// Today as text like '2026-12-06', the same format the workout form sends.
const today = new Date().toISOString().slice(0, 10);

// Before the tests: register Anna, log her in, and give her one goal.
beforeAll(async () => {
  await request(app).post('/auth/register').send({ name: 'Anna', email: 'anna@example.com', password: 'secret123' });
  const login = await request(app).post('/auth/login').send({ email: 'anna@example.com', password: 'secret123' });
  token = login.body.token;

  const goal = await request(app)
    .post('/goals')
    .set('Authorization', `Bearer ${token}`)
    .send({ goalType: 'calories', targetValue: 1000, targetDate: '2099-12-31' });
  goalId = goal.body.goalId;
});

// Test 1 (RQ13, UC07): a workout today is inside the goal's dates, so the answer names the goal
// and its progress already counts this workout: 300 of 1000 calories, 30%.
test('saving a workout returns the goal it counts towards, with the new progress', async () => {
  const res = await request(app)
    .post('/workouts')
    .set('Authorization', `Bearer ${token}`)
    .send({ workoutDate: today, exerciseType: 'Running', duration: 30, caloriesBurned: 300 });
  expect(res.status).toBe(201);
  expect(res.body.goals).toHaveLength(1);
  expect(res.body.goals[0]).toMatchObject({ goalId: goalId, current: 300, target: 1000, percent: 30, status: 'active' });
});

// Test 2 (RQ13): a workout from before the goal was set does not count towards it, so no goal comes back.
test('a workout from before the goal started counts towards no goal', async () => {
  const res = await request(app)
    .post('/workouts')
    .set('Authorization', `Bearer ${token}`)
    .send({ workoutDate: '2026-01-01', exerciseType: 'Running', duration: 30, caloriesBurned: 300 });
  expect(res.status).toBe(201);
  expect(res.body.goals).toEqual([]);
});