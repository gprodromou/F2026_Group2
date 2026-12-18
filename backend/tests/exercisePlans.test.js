// exercisePlans.test.js: checks the read-only exercise plan routes for ordinary users (RQ19).
// The test database is a temporary one in memory (tests/setup.js), so the real fitness.db is not touched.

const request = require('supertest');
const db = require('../src/db/connection');
const { migrate } = require('../src/db/migrate');
const jwt = require('../src/auth/jwt');
const templates = require('../src/db/templates');

// Create the tables in the temporary database, then load the app.
migrate(db);
const app = require('../src/app');

// An admin publishes one plan (templates belong to an admin, and foreign keys are on).
const adminRow = db
  .prepare('INSERT INTO admins (name, email, password_hash) VALUES (?, ?, ?)')
  .run('Test Admin', 'admin.plans@example.com', 'not-a-real-hash');
const planId = Number(
  templates.addExerciseTemplate(Number(adminRow.lastInsertRowid), 'Beginner full body', 'Strength', 'Three days a week')
);

// A token for an ordinary user.
const userToken = jwt.createToken({ user_id: 2, role: 'user' });

test('a user can list the plans an admin created', async () => {
  const res = await request(app).get('/exercise-plans').set('Authorization', `Bearer ${userToken}`);
  expect(res.statusCode).toBe(200);
  expect(res.body.some((plan) => plan.template_name === 'Beginner full body')).toBe(true);
});

test('a user can open one plan, and a plan that does not exist returns 404', async () => {
  const one = await request(app).get(`/exercise-plans/${planId}`).set('Authorization', `Bearer ${userToken}`);
  expect(one.statusCode).toBe(200);
  expect(one.body.category).toBe('Strength');

  const missing = await request(app).get('/exercise-plans/9999').set('Authorization', `Bearer ${userToken}`);
  expect(missing.statusCode).toBe(404);
});

test('no token: the plans are refused with 401', async () => {
  const res = await request(app).get('/exercise-plans');
  expect(res.statusCode).toBe(401);
});

test('read only: a user cannot create a plan here, and the admin routes still refuse users', async () => {
  const create = await request(app)
    .post('/exercise-plans')
    .set('Authorization', `Bearer ${userToken}`)
    .send({ templateName: 'Sneaky plan' });
  expect(create.statusCode).toBe(404); // there is no POST route here

  const admin = await request(app).get('/admin/exercise-plans').set('Authorization', `Bearer ${userToken}`);
  expect(admin.statusCode).toBe(403);
});