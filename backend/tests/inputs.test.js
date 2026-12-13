// inputs.test.js: wrong input and missing things get a clear answer (400, 401 or 404), never a crash or a wrong save (NFR04).
// Test case TC44. Uses the demo data from seed.js.
// tests/setup.js gives these tests an in-memory database and their own secret.

const request = require('supertest');
const db = require('../src/db/connection');
const { migrate } = require('../src/db/migrate');
const { seed } = require('../src/db/seed');
const { makeRecommendation } = require('../src/lib/recommendation');
const errors = require('../src/middleware/errors');
const { requireRole } = require('../src/middleware/role');

migrate(db);
seed(db);
const app = require('../src/app');

let userToken;
let adminToken;
const as = (token, method, url, data) => {
  const req = request(app)[method](url).set('Authorization', 'Bearer ' + token);
  return data ? req.send(data) : req;
};
const login = async (email, password) => (await request(app).post('/auth/login').send({ email, password })).body.token;

beforeAll(async () => {
  userToken = await login('demo@example.com', 'demo1234');
  adminToken = await login('admin@example.com', 'admin1234');
});

// Test 1 (NFR04): login without an email or without a password is refused with 401.
test('login without an email or a password is refused with 401', async () => {
  for (const body of [{}, { email: 'demo@example.com' }, { password: 'demo1234' }]) {
    const res = await request(app).post('/auth/login').send(body);
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Wrong email or password');
  }
});

// Test 2 (NFR04): sign-up with a bad email, a short password, a bad height or weight or a bad birth date is refused with 400.
test('sign-up with bad values is refused with 400 and a clear message', async () => {
  const ok = { name: 'Eva', email: 'eva@example.com', password: 'secret123' };
  const cases = [
    [{ ...ok, email: 'eva' }, 'Email address is not valid'],
    [{ ...ok, password: '123' }, 'Password must have at least 8 characters'],
    [{ ...ok, height: 'tall' }, 'Height must be a number between 50 and 300 cm'],
    [{ ...ok, weight: 5 }, 'Weight must be a number between 20 and 500 kg'],
    [{ ...ok, dateOfBirth: 'hello' }, 'Date of birth must look like 2000-05-17 and cannot be in the future'],
    [{ name: 'Eva' }, 'Name, email and password are required'],
  ];
  for (const [body, message] of cases) {
    const res = await request(app).post('/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe(message);
  }
  // The same account with good values is accepted, so the checks do not block good input.
  expect((await request(app).post('/auth/register').send(ok)).status).toBe(201);
});

// Test 3 (NFR04): changing the password needs both passwords, the right current one and 8 characters.
test('change password: missing, wrong or short passwords are refused with 400', async () => {
  const put = (data) => as(userToken, 'put', '/me/password', data);
  expect((await put({ newPassword: 'newSecret456' })).status).toBe(400);
  expect((await put({ currentPassword: 'demo1234' })).status).toBe(400);
  expect((await put({ currentPassword: 'wrong', newPassword: 'newSecret456' })).body.error).toBe('Current password is wrong');
  expect((await put({ currentPassword: 'demo1234', newPassword: 'short' })).body.error).toBe('New password must have at least 8 characters');
});

// Test 4 (UC14): 2FA cannot be switched on before the setup, and not with a wrong code.
test('2FA enable before the setup is refused with 400, and so is a wrong code', async () => {
  const early = await as(userToken, 'post', '/auth/2fa/enable', { code: '123456' });
  expect(early.status).toBe(400);
  expect(early.body.error).toBe('Set up 2FA first');

  await as(userToken, 'post', '/auth/2fa/setup');
  const wrong = await as(userToken, 'post', '/auth/2fa/enable', { code: '000000' });
  expect(wrong.status).toBe(400);
  expect(wrong.body.error).toBe('Wrong 2FA code');
});

// Test 5 (NFR04): goals with a wrong type, no target or no date are refused with 400.
test('goals with a wrong type, a zero target or no date are refused with 400', async () => {
  const ok = { goalType: 'workouts', targetValue: 5, targetDate: '2099-12-31' };
  const cases = [
    [{ ...ok, goalType: 'swimming' }, 'Goal type must be calories, duration or workouts'],
    [{ ...ok, targetValue: 0 }, 'Target value must be more than 0'],
    [{ ...ok, targetDate: undefined }, 'Target date is required'],
  ];
  for (const [body, message] of cases) {
    const res = await as(userToken, 'post', '/goals', body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe(message);
  }
});

// Test 6 (NFR04): editing a workout with bad data is refused (400), and a workout that does not exist gives 404.
test('workout edit: bad data gives 400 and an unknown workout gives 404', async () => {
  const good = { workoutDate: '2026-11-01', exerciseType: 'Yoga', duration: 20 };
  expect((await as(userToken, 'put', '/workouts/1', { ...good, duration: 0 })).status).toBe(400);
  expect((await as(userToken, 'put', '/workouts/99999', good)).status).toBe(404);
  expect((await as(userToken, 'delete', '/workouts/99999')).status).toBe(404);
});

// Test 7 (NFR04): a report needs both dates, and a period shorter than a week counts as one week.
test('a report without dates is refused, and a one-day period counts as one week', async () => {
  const res = await as(userToken, 'post', '/reports', { from: '2026-11-01' });
  expect(res.status).toBe(400);
  expect(res.body.error).toBe('from and to dates are required');

  // 3 workouts on one day: the period is shorter than a week, so it counts as one week (3 a week = "Good").
  expect(makeRecommendation(3, '2026-11-01', '2026-11-01')).toMatch(/^Good/);
});

// Test 8 (RQ17, RQ18): the admin gets 404 for a user that does not exist, and 400 for a wrong status.
test('admin users: an unknown user gives 404, a wrong status gives 400', async () => {
  expect((await as(adminToken, 'get', '/admin/users/99999')).status).toBe(404);
  expect((await as(adminToken, 'patch', '/admin/users/99999', { accountStatus: 'active' })).status).toBe(404);
  expect((await as(adminToken, 'delete', '/admin/users/99999')).status).toBe(404);
  const wrong = await as(adminToken, 'patch', '/admin/users/1', { accountStatus: 'banned' });
  expect(wrong.status).toBe(400);
  expect(wrong.body.error).toBe("accountStatus must be 'deactivated' or 'active'");
});

// Test 9 (RQ19, RQ20): template edit without a name gives 400, and an unknown template gives 404 (exercise plans and goal templates).
test('admin templates: a missing name gives 400 and an unknown template gives 404', async () => {
  for (const base of ['/admin/exercise-plans', '/admin/goal-templates']) {
    expect((await as(adminToken, 'put', base + '/1', { description: 'x' })).status).toBe(400);
    expect((await as(adminToken, 'put', base + '/99999', { templateName: 'X', goalType: 'workouts' })).status).toBe(404);
    expect((await as(adminToken, 'delete', base + '/99999')).status).toBe(404);
  }
});

// Test 10: broken JSON gives 400, an unknown address gives a JSON 404, and an unexpected error gives a short 500 answer.
test('broken JSON gives 400, an unknown address 404, and a crash a short 500 answer', async () => {
  const broken = await request(app).post('/auth/login').set('Content-Type', 'application/json').send('{bad');
  expect(broken.status).toBe(400);
  expect(broken.body.error).toBe('The data sent is not valid JSON');

  const unknown = await as(userToken, 'get', '/nothing-here');
  expect(unknown.status).toBe(404);

  // Call the error handler directly with a made-up error. console.error is silenced so the test output stays clean.
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  let sent;
  const res = { status: (code) => ({ json: (body) => { sent = { code, body }; } }) };
  errors.errorHandler(new Error('boom'), {}, res, () => {});
  spy.mockRestore();
  expect(sent).toEqual({ code: 500, body: { error: 'Something went wrong' } });
});

// Test 11 (NFR02): the role guard answers 401 when it runs without a logged-in user.
test('requireRole answers 401 when there is no logged-in user', () => {
  let sent;
  const res = { status: (code) => ({ json: (body) => { sent = { code, body }; } }) };
  requireRole('admin')({}, res, () => {});
  expect(sent).toEqual({ code: 401, body: { error: 'Login required' } });
});
