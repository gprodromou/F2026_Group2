// active.test.js: a deactivated or deleted account is shut out at once, even with a token from before (RQ18, NFR02).
// Test 3 (week 9): the same is true for the 2FA routes.
// tests/setup.js gives these tests an in-memory database and their own secret.

const request = require('supertest');
const db = require('../../src/db/connection');
const { migrate } = require('../../src/db/migrate');
// The same functions the admin routes use to deactivate and delete an account (week 7).
const { setAccountStatus, deleteUser } = require('../../src/db/admins');

// Make the tables in the test database, then load the app.
migrate(db);
const app = require('../../src/app');

// Register a user, log them in, and give back their id and token.
async function signUp(name, email) {
  const reg = await request(app).post('/auth/register').send({ name: name, email: email, password: 'secret123' });
  const login = await request(app).post('/auth/login').send({ email: email, password: 'secret123' });
  return { id: reg.body.userId, token: login.body.token };
}

// Test 1 (RQ18, NFR02): Anna logs in, then an admin deactivates her. Her old token no longer works.
test('a deactivated account is refused with 401 even with its old token', async () => {
  const anna = await signUp('Anna', 'anna@example.com');
  setAccountStatus(anna.id, 'deactivated');

  const res = await request(app).get('/workouts').set('Authorization', `Bearer ${anna.token}`);
  expect(res.status).toBe(401);
  expect(res.body.error).toBe('This account is no longer active');
});

// Test 2 (RQ18, NFR02): Ben logs in, then an admin deletes his account. His old token no longer works.
test('a deleted account is refused with 401 even with its old token', async () => {
  const ben = await signUp('Ben', 'ben@example.com');
  deleteUser(ben.id);

  const res = await request(app).get('/workouts').set('Authorization', `Bearer ${ben.token}`);
  expect(res.status).toBe(401);
  expect(res.body.error).toBe('This account is no longer active');
});

// Test 3 (RQ18, NFR02): Cara logs in, then an admin deactivates her. Her old token cannot turn on 2FA.
// Before week 9 the 2FA routes did not use requireActiveUser, so this answered 200 with a new key.
test('a deactivated account cannot set up 2FA with its old token', async () => {
  const cara = await signUp('Cara', 'cara@example.com');
  setAccountStatus(cara.id, 'deactivated');

  const res = await request(app).post('/auth/2fa/setup').set('Authorization', `Bearer ${cara.token}`);
  expect(res.status).toBe(401);
  expect(res.body.error).toBe('This account is no longer active');
});