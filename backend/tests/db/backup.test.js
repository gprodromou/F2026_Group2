// backup.test.js: a backup is a full copy of the database, so no records are lost (NFR09).
// tests/setup.js gives these tests an in-memory database, so the real fitness.db is never touched.

const fs = require('fs');
const os = require('os');     // os.tmpdir() is the computer's folder for temporary files.
const path = require('path');
const Database = require('better-sqlite3');                  // To open the backup file on its own.
const db = require('../../src/db/connection');
const { migrate } = require('../../src/db/migrate');
const workouts = require('../../src/db/workouts');
const { backupDatabase } = require('../../src/db/backup');

// A fresh temporary folder for this test's backup, so nothing is left in the project.
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'fitness-backup-'));

// After the test: delete the temporary folder and the backup in it.
afterAll(() => fs.rmSync(folder, { recursive: true, force: true }));

// Test 1 (NFR09): a backup taken after saving a workout still holds that workout.
test('a backup holds the workouts that were saved before it', async () => {
  migrate(db);
  const anna = db
    .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run('Anna', 'anna@example.com', 'not-a-real-hash').lastInsertRowid;
  workouts.createWorkout(anna, { workoutDate: '2026-12-06', exerciseType: 'Running', duration: 30, caloriesBurned: 300, equipmentUsed: null });

  const file = await backupDatabase(db, folder);

  // Open the backup as its own database (readonly: the test only looks) and find Anna's workout.
  const copy = new Database(file, { readonly: true });
  const saved = copy.prepare('SELECT exercise_type, duration FROM workouts WHERE user_id = ?').all(anna);
  copy.close();

  expect(saved).toEqual([{ exercise_type: 'Running', duration: 30 }]);
});