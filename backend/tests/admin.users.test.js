// admin.users.test.js: proves the admin can manage user accounts, and only the admin (RQ17, RQ18, UC10, NFR02).
// tests/setup.js gives these tests an in-memory database and their own secret.

const request = require('supertest');
const db = require('../src/db/connection');
const { migrate } = require('../src/db/migrate');
const { createToken } = require('../src/auth/jwt');
const { hashPassword } = require('../src/auth/password');
const workouts = require('../src/db/workouts');
const goals = require('../src/db/goals');

migrate(db);
const app = require('../src/app');

// One admin, and two users: Sara (will be deactivated) and Tom (will be deleted, with a workout and a goal).
let adminToken;
let sara;
let tom;
beforeAll(async () => {
  // Admins live in their own table, so the admin token carries the admin_id (same as routes/auth.js).
  const adminId = db
    .prepare('INSERT INTO admins (name, email, password_hash) VALUES (?, ?, ?)')
    .run('Test Admin', 'admin@example.com', 'not-a-real-hash').lastInsertRowid;
  adminToken = createToken({ user_id: adminId, role: 'admin' });

  // Sara gets a real hash, because test 2 logs in with her password.
  const addUser = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)');
  sara = addUser.run('Sara', 'sara@example.com', await hashPassword('sara-pass')).lastInsertRowid;
  tom = addUser.run('Tom', 'tom@example.com', 'not-a-real-hash').lastInsertRowid;

  workouts.createWorkout(tom, { workoutDate: '2026-11-20', exerciseType: 'Running', duration: 30, caloriesBurned: 300, equipmentUsed: null });
  goals.createGoal(tom, { goalType: 'workouts', targetValue: 5, targetDate: '2099-12-31' });
});

// Test 1 (RQ17): the admin sees the user list, without any password hashes.
test('the admin can list the users, and no password hash is sent', async () => {
  const res = await request(app).get('/admin/users').set('Authorization', `Bearer ${adminToken}`);

  expect(res.status).toBe(200);
  expect(res.body.users.map((u) => u.email)).toEqual(['sara@example.com', 'tom@example.com']);
  expect(res.body.users[0].password_hash).toBeUndefined();
});

// Test 2 (RQ18, UC10): after the admin deactivates Sara, her correct password no longer logs her in.
test('a deactivated account can no longer log in', async () => {
  const deactivate = await request(app)
    .patch(`/admin/users/${sara}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ accountStatus: 'deactivated' });
  expect(deactivate.status).toBe(200);

  const login = await request(app).post('/auth/login').send({ email: 'sara@example.com', password: 'sara-pass' });
  expect(login.status).toBe(403);
});

// Test 3 (RQ18): deleting Tom also deletes his workout and his goal, so nothing is left pointing at him.
test('deleting a user with workouts and goals removes their rows too', async () => {
  const res = await request(app).delete(`/admin/users/${tom}`).set('Authorization', `Bearer ${adminToken}`);
  expect(res.status).toBe(200);

  const left = (table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`).get(tom).n;
  expect(left('users')).toBe(0);
  expect(left('workouts')).toBe(0);
  expect(left('goals')).toBe(0);
});

// Test 4 (NFR02): an ordinary user's token cannot reach the admin routes.
test('a normal user gets 403 on the admin user routes', async () => {
  const userToken = createToken({ user_id: sara, role: 'user' });

  const res = await request(app).get('/admin/users').set('Authorization', `Bearer ${userToken}`);

  expect(res.status).toBe(403);
});