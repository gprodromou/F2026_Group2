// share.test.js: checks the share-an-achievement route (UC09).
// A completed goal gives back a shareable summary; any other goal is refused.

const request = require('supertest');
const db = require('../src/db/connection');
const { migrate } = require('../src/db/migrate');

// Make the tables in the test database, then load the app.
migrate(db);
const app = require('../src/app');

let annaToken;
let benToken;
let doneGoalId;   // Anna's goal that is already reached
let openGoalId;   // Anna's goal that is not reached yet

// Register and log in a user, and give back their token.
async function loginAs(name, email) {
  await request(app).post('/auth/register').send({ name: name, email: email, password: 'secret123' });
  const res = await request(app).post('/auth/login').send({ email: email, password: 'secret123' });
  return res.body.token;
}

// Before the tests: two users, two goals for Anna, and one workout of 300 calories today.
beforeAll(async () => {
  annaToken = await loginAs('Anna', 'anna.share@example.com');
  benToken = await loginAs('Ben', 'ben.share@example.com');
  const anna = 'Bearer ' + annaToken;

  // Goal 1: one workout. The workout below reaches it, so it is completed.
  const done = await request(app).post('/goals').set('Authorization', anna)
    .send({ goalType: 'workouts', targetValue: 1, targetDate: '2030-12-31' });
  doneGoalId = done.body.goalId;

  // Goal 2: 10000 calories. One workout of 300 is not enough, so it stays active.
  const open = await request(app).post('/goals').set('Authorization', anna)
    .send({ goalType: 'calories', targetValue: 10000, targetDate: '2030-12-31' });
  openGoalId = open.body.goalId;

  const today = new Date().toISOString().slice(0, 10);
  await request(app).post('/workouts').set('Authorization', anna)
    .send({ workoutDate: today, exerciseType: 'Running', duration: 30, caloriesBurned: 300 });
});

test('a completed goal gives a shareable summary', async () => {
  const res = await request(app).get(`/share/goals/${doneGoalId}`).set('Authorization', 'Bearer ' + annaToken);
  expect(res.statusCode).toBe(200);
  expect(res.body.goalType).toBe('workouts');
  expect(res.body.current).toBe(1);
  expect(res.body.summary).toBe('I reached my fit4you goal: complete 1 workouts by 2030-12-31 (done: 1 workouts)!');
});

test('a goal that is not completed yet cannot be shared (400)', async () => {
  const res = await request(app).get(`/share/goals/${openGoalId}`).set('Authorization', 'Bearer ' + annaToken);
  expect(res.statusCode).toBe(400);
  expect(res.body.error).toBe('Only a completed goal can be shared');
});

test("another user's goal, or a goal that does not exist, returns 404", async () => {
  const ben = await request(app).get(`/share/goals/${doneGoalId}`).set('Authorization', 'Bearer ' + benToken);
  expect(ben.statusCode).toBe(404);

  const missing = await request(app).get('/share/goals/9999').set('Authorization', 'Bearer ' + annaToken);
  expect(missing.statusCode).toBe(404);
});

test('without a token the summary is refused with 401', async () => {
  const res = await request(app).get(`/share/goals/${doneGoalId}`);
  expect(res.statusCode).toBe(401);
});