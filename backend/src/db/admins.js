// admins.js: all the SQL about the admins table, and the admin's actions on user accounts (RQ17, RQ18, UC10).
// Admins are saved in their own table (admins), not in users (see 001_schema.sql).

// The app's shared database connection.
const db = require('./connection');

// Find one admin by email. Returns the admin, or undefined if no admin has that email.
function findAdminByEmail(email) {
  return db.prepare('SELECT * FROM admins WHERE email = ?').get(email);
}

// The columns an admin may see. password_hash and totp_secret are left out on purpose:
// they never leave the database, not even to an admin (NFR01).
const ACCOUNT_COLUMNS = 'user_id, name, email, role, account_status';

// RQ17: every user account, in the order they signed up.
function listUsers() {
  return db.prepare(`SELECT ${ACCOUNT_COLUMNS} FROM users ORDER BY user_id`).all();
}

// RQ17: one user account, or undefined if nobody has that id.
function getUser(userId) {
  return db.prepare(`SELECT ${ACCOUNT_COLUMNS} FROM users WHERE user_id = ?`).get(userId);
}

// RQ18: deactivate or reactivate an account. status is 'deactivated' or 'active' (the route checks which).
// Returns 1 if the user was changed, 0 if nobody has that id (the route turns 0 into a 404).
function setAccountStatus(userId, status) {
  return db.prepare('UPDATE users SET account_status = ? WHERE user_id = ?').run(status, userId).changes;
}

// RQ18: delete a user and everything that belongs to them.
// Foreign keys are on and 001_schema.sql has no ON DELETE CASCADE, so SQLite refuses to delete
// a user who still has workouts, goals or progress reports. So we delete those rows first.
// db.transaction makes the four deletes one step: if any of them fails, none of them happen,
// so we never end up with half a user (no orphaned rows).
const deleteUser = db.transaction((userId) => {
  db.prepare('DELETE FROM workouts WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM goals WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM progress_reports WHERE user_id = ?').run(userId);
  // Same 1 or 0 answer as setAccountStatus.
  return db.prepare('DELETE FROM users WHERE user_id = ?').run(userId).changes;
});

module.exports = { findAdminByEmail, listUsers, getUser, setAccountStatus, deleteUser };