// backup.js: saves a copy of the database, so no workouts or goals are lost (NFR09).
// The app runs locally with no hosting, so fitness.db on the laptop is the only copy of everyone's data.
// Run it with: npm run backup   ->   backups/fitness-2026-12-06T18-30-00.db
// To restore: stop the server, then copy a backup over fitness.db.

const fs = require('fs');     // Node's file tools, to make the backups folder.
const path = require('path'); // Joins a folder and a file name the right way on Mac and Windows.

// Save a copy of db into folder, and give back the new file's name.
// db.backup() is built into better-sqlite3: it copies the database page by page,
// so the copy is complete even if the server is saving something at the same moment.
// It returns a Promise (it finishes a moment later), so this function is async.
async function backupDatabase(db, folder) {
  // Make the folder if it doesn't exist yet (recursive: no error if it already does).
  fs.mkdirSync(folder, { recursive: true });

  // The date and time in the name, like 2026-12-06T18-30-00, so every backup gets its own file.
  // ':' is not allowed in Windows file names, so it becomes '-'.
  const stamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
  const file = path.join(folder, `fitness-${stamp}.db`);

  await db.backup(file);
  return file;
}

// This part runs only from the command line (npm run backup), not when a test requires the file.
if (require.main === module) {
  // The app's shared connection: the same fitness.db the server uses (DB_FILE in .env).
  const db = require('./connection');
  backupDatabase(db, 'backups').then((file) => console.log('Backup saved: ' + file));
}

module.exports = { backupDatabase };