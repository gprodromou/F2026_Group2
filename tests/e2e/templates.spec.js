// templates.spec.js: end-to-end tests for the template feature (RQ19, RQ20, UC11, UC12).
// A real browser drives Andreas's own screens against his own endpoints:
//   the admin's Templates list and form (/admin/templates)  ->  /admin/exercise-plans, /admin/goal-templates
//   the user's Exercise Plans screen (/exercise-plans)       ->  GET /exercise-plans
// The app runs on a fresh database with the demo logins (tests/e2e/server.js).

const { test, expect } = require('@playwright/test');

const ADMIN = { email: 'admin@example.com', password: 'admin1234' };
const USER = { email: 'demo@example.com', password: 'demo1234' };

// Logs in through the real login screen.
async function logIn(page, who) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(who.email);
  await page.getByLabel('Password', { exact: true }).fill(who.password);
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page).not.toHaveURL(/\/login/); // signed in: the login screen is gone
}

// A name no other test uses, so each test finds exactly its own template.
function uniqueName(start, browserName) {
  return `${start} ${browserName} ${Date.now()}`;
}

test('an administrator creates an exercise plan and a user sees it', async ({ browser, browserName }) => {
  const planName = uniqueName('E2E plan', browserName);

  // The administrator, in his own browser window.
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await logIn(admin, ADMIN);

  await admin.goto('/admin/templates');
  await admin.getByRole('button', { name: 'Add template' }).click();
  await expect(admin).toHaveURL(/\/admin\/templates\/new$/);

  // Kind stays "Exercise plan" (the default).
  await admin.getByLabel('Template name').fill(planName);
  await admin.getByLabel('Category').fill('Strength');
  await admin.getByLabel('Description').fill(`Squats, lunges and deadlifts for ${planName}.`);
  await admin.getByRole('button', { name: 'Save template' }).click();

  // Back on the list, with the new plan in it.
  // exact: true matches the Name cell only, not the description that also contains the name.
  await expect(admin).toHaveURL(/\/admin\/templates$/);
  await expect(admin.getByText(planName, { exact: true })).toBeVisible();
  await adminContext.close();

  // An ordinary user, in a separate window, opens the Exercise Plans screen.
  const userContext = await browser.newContext();
  const user = await userContext.newPage();
  await logIn(user, USER);

  await user.goto('/exercise-plans');
  await expect(user.getByText(planName, { exact: true })).toBeVisible();
  await expect(user.getByText(`Squats, lunges and deadlifts for ${planName}.`)).toBeVisible();
  await userContext.close();
});

test('an administrator creates a goal template, then edits and deletes it', async ({ page, browserName }) => {
  const goalName = uniqueName('E2E goal', browserName);
  const newName = `${goalName} edited`;

  await logIn(page, ADMIN);
  await page.goto('/admin/templates');

  // Create: a goal template needs a goal type.
  await page.getByRole('button', { name: 'Add template' }).click();
  await page.getByLabel('Kind').selectOption('goal');
  await page.getByLabel('Template name').fill(goalName);
  await page.getByLabel('Goal type').fill('workouts');
  await page.getByRole('button', { name: 'Save template' }).click();
  await expect(page.getByRole('row', { name: new RegExp(goalName) })).toBeVisible();

  // Edit: the form opens with the saved values; change the name and save.
  await page.getByRole('row', { name: new RegExp(goalName) }).getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByLabel('Template name')).toHaveValue(goalName);
  await page.getByLabel('Template name').fill(newName);
  await page.getByRole('button', { name: 'Save template' }).click();
  await expect(page.getByText(newName)).toBeVisible();

  // Delete: it asks first, then the row is gone.
  await page.getByRole('row', { name: new RegExp(newName) }).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText(/Are you sure/)).toBeVisible();
  await page.getByRole('button', { name: 'Yes, delete' }).click();
  await expect(page.getByText(newName)).toHaveCount(0);
});

test('the template form refuses an empty name', async ({ page }) => {
  await logIn(page, ADMIN);
  await page.goto('/admin/templates/new');

  await page.getByRole('button', { name: 'Save template' }).click();

  await expect(page.getByText('Template name is required')).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/templates\/new$/); // nothing was saved, still on the form
});

test('an ordinary user cannot open the admin templates', async ({ page }) => {
  await logIn(page, USER);
  await page.goto('/admin/templates');

  // AdminLayout sends anyone who is not an administrator away.
  await expect(page).not.toHaveURL(/\/admin/);
});