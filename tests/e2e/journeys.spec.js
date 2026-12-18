// journeys.spec.js: end-to-end journeys through the whole app (Yanna, week 9; UC01, UC02, UC05,
// UC06, UC08, UC14, UC04). A real browser clicks through the real screens, which talk to the
// real API and a fresh database (tests/e2e/server.js), the way a user would. If these pass,
// the product works from end to end.
//
//   1. the main journey: sign up -> turn on two-factor -> log out -> log in with the code ->
//      log a workout -> see it in the history -> set a goal -> see the summary and the charts
//   2. the profile: change the weight, then the password, then log in with the new password
//   3. a wrong password on the login screen shows an error and keeps the email
//
// The two-factor codes come from the same library the server uses (backend/src/lib/totp.js),
// so the test plays the part of the phone app.

const { test, expect } = require('@playwright/test');
const { authenticator } = require('../../backend/src/lib/totp');

// A new email every run (and every browser), so sign-up never meets "email already registered".
const uniqueEmail = (name, browserName) => `${name}.${browserName}.${Date.now()}@example.com`;

// Opens the three-line menu and presses Log out; the app goes back to the login screen.
async function logOut(page) {
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);
}

// Fills in the login screen and presses Log In.
async function fillLogin(page, email, password) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log In' }).click();
}

test('sign up, two-factor, log in, log a workout, set a goal, see the summary', async ({ page, browserName }) => {
  const email = uniqueEmail('journey', browserName);
  const password = 'journey123';

  // ---------- 1. Sign up (UC01): two steps, Register then Statistics ----------
  await page.goto('/register');
  await page.getByLabel('Full name').fill('Journey Tester');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page.getByRole('heading', { name: 'Statistics' })).toBeVisible();
  await page.getByLabel('Height (whole)').fill('170');
  await page.getByLabel('Weight (whole)').fill('65');
  await page.getByLabel('Day').selectOption('14');
  await page.getByLabel('Month').selectOption('5');
  await page.getByLabel('Year').selectOption('2000');
  await page.getByRole('button', { name: 'Complete' }).click();

  // ---------- 2. Turn on two-factor login (UC14) ----------
  // After signing up, the app opens the setup screen with a QR code and the key to type by hand.
  await expect(page).toHaveURL(/\/two-factor\/setup$/);
  const secret = (await page.locator('.secret-key').textContent()).trim();
  expect(secret.length).toBeGreaterThan(10);
  await page.getByLabel('Authentication code').fill(authenticator.generate(secret));
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(page).not.toHaveURL(/two-factor/); // 2FA is on, the user is in the app

  // ---------- 3. Log out, then log in with the password AND the code (UC02, UC03) ----------
  await logOut(page);
  await fillLogin(page, email, password);
  await expect(page).toHaveURL(/\/two-factor\/verify$/); // the password alone is not enough now
  await page.getByLabel('Authentication code').fill(authenticator.generate(secret));
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page).not.toHaveURL(/two-factor|login/);

  // ---------- 4. Log a workout (UC05): one screen, today's date is already chosen ----------
  await page.goto('/workouts/new');
  await page.getByLabel('Minutes').selectOption('45');
  await page.getByLabel('Calories (kcal)').selectOption('350');
  await page.getByLabel('Type of workout').selectOption('Cardiovascular');
  await page.getByLabel('Equipment used').selectOption('Treadmill');
  await page.getByRole('button', { name: 'Save workout' }).click();

  // Saving opens the history, with the new workout in it (RQ06, RQ07).
  await expect(page).toHaveURL(/\/workouts$/);
  const workouts = page.getByRole('list', { name: 'Your workouts' });
  await expect(workouts).toContainText('Cardiovascular');
  await expect(workouts).toContainText('Treadmill');

  // ---------- 5. Set a goal (UC06) and see its progress (UC07) ----------
  await page.goto('/goals');
  await page.getByLabel('Type of goal').selectOption('workouts');
  await page.getByLabel('Target value (workouts)').selectOption('5');
  const nextYear = String(new Date().getFullYear() + 1);
  await page.getByLabel('Day').selectOption('31');
  await page.getByLabel('Month').selectOption('12');
  await page.getByLabel('Year').selectOption(nextYear);
  await page.getByRole('button', { name: 'Add goal' }).click();

  const goals = page.getByRole('list', { name: 'Your goals' });
  await expect(goals).toContainText('Do 5 workouts');
  await expect(goals).toContainText(`31 Dec ${nextYear}`);
  // the workout logged today already counts: 1 of 5 workouts
  await expect(goals).toContainText('1 workout of 5 workouts');
  await expect(goals.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '20');

  // ---------- 6. The summary and the charts (UC08) ----------
  await page.goto('/workouts');
  await expect(page.getByRole('region', { name: 'Summary of the workouts shown' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Time by workout type (minutes)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Calories burned per day' })).toBeVisible();
});

test('the profile: change the weight, then the password, and log in with the new one', async ({ page, request, browserName }) => {
  // A new user made through the API, so this test does not depend on the first one.
  const email = uniqueEmail('profile', browserName);
  const oldPassword = 'oldpass123';
  const newPassword = 'newpass456';
  await request.post('/auth/register', {
    data: { name: 'Profile Tester', email, password: oldPassword, dateOfBirth: '1999-03-02', height: 180, weight: 80 },
  });

  await fillLogin(page, email, oldPassword);
  await expect(page).not.toHaveURL(/\/login/);

  // The menu links to the profile (RQ05, UC04).
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('link', { name: 'My Profile' }).first().click();
  await expect(page.getByRole('heading', { name: 'My Profile' })).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveValue(email);

  // Change the weight; after a reload the new weight is still there (saved in the database).
  await page.getByLabel(/Weight/).fill('78.5');
  await page.getByRole('button', { name: 'Save details' }).click();
  await expect(page.getByText('Your details have been saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/Weight/)).toHaveValue('78.5');

  // Change the password (UC04, NFR01).
  await page.getByLabel('Current password').fill(oldPassword);
  await page.getByLabel('New password', { exact: true }).fill(newPassword);
  await page.getByLabel('Repeat new password').fill(newPassword);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Your password has been changed.')).toBeVisible();

  // The old password no longer works, the new one does.
  await logOut(page);
  await fillLogin(page, email, oldPassword);
  await expect(page).toHaveURL(/\/login$/);
  await fillLogin(page, email, newPassword);
  await expect(page).not.toHaveURL(/\/login/);
});

test('a wrong password shows an error and keeps the email', async ({ page }) => {
  await fillLogin(page, 'demo@example.com', 'wrong-password');

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('alert').or(page.locator('.form-error')).first()).toBeVisible();
  await expect(page.getByLabel('Email address')).toHaveValue('demo@example.com');
});
