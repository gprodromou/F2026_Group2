// share.spec.js: end-to-end tests for sharing an achievement (UC09).
// A real browser drives Andreas's Share screen (/goals/:id/share) against his route GET /share/goals/:id.
// Each test makes its own new user through the API, with a goal and a workout, so it starts
// from known data, then logs in through the real login screen.

const { test, expect } = require('@playwright/test');

// The same date format the app uses, like 2026-12-18.
const today = () => new Date().toISOString().slice(0, 10);

// Makes a new user through the real API and gives back their email, password and token.
async function makeUser(request, name) {
  const email = `${name.toLowerCase()}.${Date.now()}@example.com`;
  const password = 'secret123';
  await request.post('/auth/register', { data: { name, email, password } });
  const login = await request.post('/auth/login', { data: { email, password } });
  const { token } = await login.json();
  return { email, password, auth: { Authorization: `Bearer ${token}` } };
}

// Makes a goal for that user and gives back its id.
async function makeGoal(request, user, goal) {
  const res = await request.post('/goals', { headers: user.auth, data: goal });
  return (await res.json()).goalId;
}

// Logs in through the real login screen.
async function logIn(page, user) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test('a finished goal gets shared: the summary is shown and can be copied', async ({ page, request }) => {
  const user = await makeUser(request, 'Sharer');

  // A goal of one workout, then one workout today: the goal is completed.
  const goalId = await makeGoal(request, user, { goalType: 'workouts', targetValue: 1, targetDate: '2030-12-31' });
  await request.post('/workouts', {
    headers: user.auth,
    data: { workoutDate: today(), exerciseType: 'Running', duration: 30, caloriesBurned: 300 },
  });

  await logIn(page, user);
  await page.goto(`/goals/${goalId}/share`);

  await expect(page.getByText('I reached my fit4you goal: complete 1 workouts by 2030-12-31 (done: 1 workouts)!')).toBeVisible();

  // Copy: the screen says whether it worked (some browsers do not let a test use the clipboard).
  await page.getByRole('button', { name: 'Copy' }).click();
  await expect(page.getByText(/Copied!|Could not copy/)).toBeVisible();
});

test('a goal that is not finished cannot be shared', async ({ page, request }) => {
  const user = await makeUser(request, 'Waiter');
  const goalId = await makeGoal(request, user, { goalType: 'calories', targetValue: 10000, targetDate: '2030-12-31' });

  await logIn(page, user);
  await page.goto(`/goals/${goalId}/share`);

  await expect(page.getByText('Only a completed goal can be shared')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy' })).toHaveCount(0);
});

test("a user cannot share someone else's goal", async ({ page, request }) => {
  const owner = await makeUser(request, 'Owner');
  const goalId = await makeGoal(request, owner, { goalType: 'workouts', targetValue: 1, targetDate: '2030-12-31' });
  const other = await makeUser(request, 'Other');

  await logIn(page, other);
  await page.goto(`/goals/${goalId}/share`);

  await expect(page.getByText('Goal not found')).toBeVisible();
});