// password.test.js: a user can change their password, and only with the right current one (UC04, NFR01).
// tests/setup.js gives these tests an in-memory database and their own secret.

const request = require('supertest');
const db = require('../src/db/connection');
const { migrate } = require('../src/db/migrate');

// Make the tables in the test database, then load the app.
migrate(db);
const app = require('../src/app');

let token; // Anna's login token

// Before the tests: register Anna with the password 'secret123' and log her in.
beforeAll(async () => {
  await request(app).post('/auth/register').send({ name: 'Anna', email: 'anna@example.com', password: 'secret123' });
  const login = await request(app).post('/auth/login').send({ email: 'anna@example.com', password: 'secret123' });
  token = login.body.token;
});

// Test 1 (UC04): the wrong current password is refused, and nothing changes.
test('a wrong current password is refused with 400', async () => {
  const res = await request(app)
    .put('/me/password')
    .set('Authorization', `Bearer ${token}`)
    .send({ currentPassword: 'not-my-password', newPassword: 'newSecret456' });
  expect(res.status).toBe(400);
  expect(res.body.error).toBe('Current password is wrong');
});

// Test 2 (UC04, NFR01): after the change, the new password logs in and the old one does not.
test('after a change the new password logs in and the old one does not', async () => {
  const change = await request(app)
    .put('/me/password')
    .set('Authorization', `Bearer ${token}`)
    .send({ currentPassword: 'secret123', newPassword: 'newSecret456' });
  expect(change.status).toBe(200);

  const withNew = await request(app).post('/auth/login').send({ email: 'anna@example.com', password: 'newSecret456' });
  expect(withNew.status).toBe(200);

  const withOld = await request(app).post('/auth/login').send({ email: 'anna@example.com', password: 'secret123' });
  expect(withOld.status).toBe(401);
});