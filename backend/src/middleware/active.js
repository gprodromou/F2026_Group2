// active.js: the guard that shuts out deactivated and deleted accounts straight away (RQ18, NFR02).
// The login token stays valid for up to a day, and checking it (requireAuth) never looks at the database.
// So without this guard, a user an admin deactivated or deleted could keep using the app with their old token.
// It runs after requireAuth and requireRole('user'), so req.user is already filled in.

// getUser from db/admins.js (week 7) reads one account: user_id, name, email, role and account_status.
const { getUser } = require('../db/admins');

function requireActiveUser(req, res, next) {
  const account = getUser(req.user.user_id);

  // Deleted (no row any more) or deactivated by an admin: refuse with 401, the same as a bad token,
  // so the website sends the user back to the login page, where a deactivated account gets its own message.
  if (!account || account.account_status === 'deactivated') {
    return res.status(401).json({ error: 'This account is no longer active' });
  }

  next();
}

module.exports = { requireActiveUser };