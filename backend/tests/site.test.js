// site.test.js: Express serves the built website, and the API still answers (production build that runs locally).
// The test does not need a real "npm run build": it makes a tiny test page in a temporary folder
// and points the backend at it with FRONTEND_DIST.
// tests/setup.js gives these tests an in-memory database and their own secret.

const fs = require('fs');
const os = require('os');     // Node's computer information, here the temporary folder.
const path = require('path');

// 1. Make a temporary folder with a small index.html in it, like frontend/dist after a build.
// This MUST happen before the app (and config.js) is loaded, because config.js reads FRONTEND_DIST once, when it loads.
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'fit4you-site-'));
fs.writeFileSync(path.join(folder, 'index.html'), '<!doctype html><title>Fit4You test page</title>');
process.env.FRONTEND_DIST = folder;

// 2. Now load the app, the same way the other tests do.
const request = require('supertest');
const db = require('../src/db/connection');
const { migrate } = require('../src/db/migrate');
migrate(db);
const app = require('../src/app');

// Test 1: a browser opening the history page gets the website, not the API.
test('a browser opening /workouts gets the website', async () => {
  const res = await request(app).get('/workouts').set('Accept', 'text/html');
  expect(res.status).toBe(200);
  expect(res.text).toContain('Fit4You test page');
});

// Test 2: the same address called by the website's code still reaches the API.
// No token, so the API's own answer is 401 in JSON, which proves the request went past the website.
test('an API call to /workouts still reaches the API', async () => {
  const res = await request(app).get('/workouts').set('Accept', 'application/json');
  expect(res.status).toBe(401);
  expect(res.body.error).toBeDefined();
});
