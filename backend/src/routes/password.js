// password.js: the route that lets a signed-in user change their password (UC04, NFR01).
//   PUT /me/password  with { currentPassword, newPassword }
//   - a field missing              -> 400
//   - current password is wrong    -> 400 (not 401, because 401 would send the website back to the login page)
//   - changed                      -> 200
// Only logged-in, active normal users get here (app.js), so req.user.user_id is the user.
// No SQL here: the SQL is in db/users.js.

const express = require('express');
const users = require('../db/users');
const password = require('../auth/password');
// The shortest password we accept, the same number register uses (schemas/register.js).
const { MIN_PASSWORD } = require('../schemas/register');

const router = express.Router();

router.put('/', (req, res) => {
  const body = req.body || {};

  // 1. Both passwords must be sent.
  if (!body.currentPassword || !body.newPassword) {
    return res.status(400).json({ error: 'Current and new password are required' });
  }

  // 2a. The current password must be right, so someone at an unlocked computer can't change it.
  const user = users.findUserById(req.user.user_id);
  if (!password.checkPassword(body.currentPassword, user.password_hash)) {
    return res.status(400).json({ error: 'Current password is wrong' });
  }

    // 2b. The new password must have at least 8 characters, the same rule as register (NFR04).
  if (String(body.newPassword).length < MIN_PASSWORD) {
    return res.status(400).json({ error: 'New password must have at least 8 characters' });
  }

  // 3. Save only the hash of the new password (NFR01).
  users.updatePassword(req.user.user_id, password.hashPassword(body.newPassword));
  res.status(200).json({ updated: true });
});

module.exports = router;