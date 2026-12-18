// server.js (e2e): starts the real app for the end-to-end tests, on a FRESH database.
// Playwright runs it (see playwright.config.js). Every run starts from the same known data:
//   1. delete the old e2e database
//   2. create the tables (migrate) and the demo data (seed): demo@example.com and admin@example.com
//   3. start the normal server (backend/src/server.js), which also serves the built website
// The database file tests/e2e/e2e.db stays out of Git (*.db in .gitignore).

const fs = require('fs');
const path = require('path');

// Settings for this run, set BEFORE the backend reads them.
process.env.DB_FILE = path.join(__dirname, 'e2e.db');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'e2e-test-secret';
process.env.PORT = process.env.PORT || '3100';

// 1. A fresh database every time.
fs.rmSync(process.env.DB_FILE, { force: true });

// 2. Tables and demo data, through the project's own migrate and seed.
const db = require('../../backend/src/db/connection');
const { migrate } = require('../../backend/src/db/migrate');
const { seed } = require('../../backend/src/db/seed');
migrate(db);
seed(db);

// 3. The normal server.
require('../../backend/src/server');