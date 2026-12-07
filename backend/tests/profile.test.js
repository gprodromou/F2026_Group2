// profile.test.js: a user can see and update their profile (RQ05, UC04, NFR04, NFR02, NFR03). Test case TC41.
// tests/setup.js gives these tests an in-memory database and their own secret.

const request = require('supertest');
const db = require('../src/db/connection');
const { migrate } = require('../src/db/migrate');
const { hashPassword } = require('../src/auth/password');

// Make the tables in the test database, then load the app.
migrate(db);
const app = require('../src/app');

let token; // Anna's login token
let otherToken; // Ben's login token

// Before the tests: register Anna (with a height and weight) and Ben, and log them in.
beforeAll(async () => {
  await request(app).post('/auth/register').send({ name: 'Anna', email: 'anna@example.com', password: 'secret123', dateOfBirth: '1999-03-10', height: 170, weight: 65 });
  await request(app).post('/auth/register').send({ name: 'Ben', email: 'ben@example.com', password: 'secret123' });
  token = (await request(app).post('/auth/login').send({ email: 'anna@example.com', password: 'secret123' })).body.token;
  otherToken = (await request(app).post('/auth/login').send({ email: 'ben@example.com', password: 'secret123' })).body.token;
});

const put = (data, t = token) => request(app).put('/profile').set('Authorization', `Bearer ${t}`).send(data);

// Test 1 (RQ05): the user sees their own profile, without any password.
test('GET /profile gives my profile and no password', async () => {
  const res = await request(app).get('/profile').set('Authorization', `Bearer ${token}`);
  expect(res.status).toBe(200);
  expect(res.body.name).toBe('Anna');
  expect(res.body.email).toBe('anna@example.com');
  expect(res.body.weight).toBe(65);
  expect(JSON.stringify(res.body)).not.toMatch(/password|hash/i);
});

// Test 2 (RQ05): only the fields that are sent change (a new weight, the rest stays).
test('PUT /profile changes only the weight that was sent', async () => {
  const res = await put({ weight: 63.5 });
  expect(res.status).toBe(200);
  expect(res.body.weight).toBe(63.5);
  expect(res.body.height).toBe(170);
  expect(res.body.name).toBe('Anna');
});

// Test 3 (RQ05): all the fields can change at once, and GET shows the new values.
test('PUT /profile changes the name, birth date, height and weight', async () => {
  const res = await put({ name: '  Anna Maria ', dateOfBirth: '1998-12-01', height: 172, weight: 64 });
  expect(res.status).toBe(200);
  const profile = (await request(app).get('/profile').set('Authorization', `Bearer ${token}`)).body;
  expect(profile).toMatchObject({ name: 'Anna Maria', dateOfBirth: '1998-12-01', height: 172, weight: 64 });
});

// Test 4 (NFR04): bad data is refused with 400, and nothing is saved.
test('bad data is refused with 400 and nothing changes', async () => {
  const bad = [{}, { name: '  ' }, { height: 'tall' }, { height: 20 }, { weight: -5 }, { dateOfBirth: '10/03/1999' }, { dateOfBirth: '2999-01-01' }];
  for (const data of bad) {
    const res = await put(data);
    expect(res.status).toBe(400);
  }
  const profile = (await request(app).get('/profile').set('Authorization', `Bearer ${token}`)).body;
  expect(profile).toMatchObject({ name: 'Anna Maria', height: 172, weight: 64 });
});

// Test 5 (UC04): the email cannot be changed here.
test('the email cannot be changed', async () => {
  const res = await put({ email: 'new@example.com' });
  expect(res.status).toBe(400);
  expect(res.body.error).toBe('The email cannot be changed here');
});

// Test 6 (NFR03): every user changes only their own profile.
test('a change does not touch another user', async () => {
  await put({ name: 'Annie' });
  const ben = (await request(app).get('/profile').set('Authorization', `Bearer ${otherToken}`)).body;
  expect(ben.name).toBe('Ben');
});

// Test 7 (NFR02): no token gives 401, an admin token gives 403, and /me and /me/password still work.
test('no token is 401, an admin is 403, and the old /me routes still work', async () => {
  expect((await request(app).get('/profile')).status).toBe(401);
  expect((await request(app).get('/me').set('Authorization', `Bearer ${token}`)).status).toBe(200);
  db.prepare('INSERT INTO admins (name, email, password_hash) VALUES (?, ?, ?)').run('Admin', 'admin@example.com', hashPassword('admin1234'));
  const adminToken = (await request(app).post('/auth/login').send({ email: 'admin@example.com', password: 'admin1234' })).body.token;
  expect((await request(app).get('/profile').set('Authorization', `Bearer ${adminToken}`)).status).toBe(403);
  const wrong = await request(app).put('/me/password').set('Authorization', `Bearer ${token}`).send({ currentPassword: 'x', newPassword: 'y' });
  expect(wrong.status).toBe(400);
  expect(wrong.body.error).toBe('Current password is wrong');
});
