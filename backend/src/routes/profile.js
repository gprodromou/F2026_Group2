// profile.js: the user's own profile (RQ05, UC04).
//   GET /profile  -> 200 with { userId, name, email, dateOfBirth, height, weight }
//   PUT /profile  with any of { name, dateOfBirth, height, weight }
//     - bad data (schemas/profile.js)  -> 400, nothing is saved
//     - saved                          -> 200 with the new profile
// Only the fields that are sent change, so the user can update only the weight.
// Only logged-in, active normal users get here (app.js), so req.user.user_id is the user.
// No SQL here: the SQL is in db/users.js.

const express = require('express');
const users = require('../db/users');
const { validate } = require('../middleware/validate');
const { checkProfile } = require('../schemas/profile');

const router = express.Router();

// Turn the database row into the answer. The password hash is never sent.
function toProfile(user) {
  return {
    userId: user.user_id,
    name: user.name,
    email: user.email,
    dateOfBirth: user.date_of_birth,
    height: user.height,
    weight: user.weight,
  };
}

// Show my profile.
router.get('/', (req, res) => {
  res.status(200).json(toProfile(users.findUserById(req.user.user_id)));
});

// Change my profile.
router.put('/', validate(checkProfile), (req, res) => {
  const body = req.body;
  users.updateProfile(req.user.user_id, {
    name: body.name === undefined ? undefined : body.name.trim(),
    dateOfBirth: body.dateOfBirth,
    height: body.height,
    weight: body.weight,
  });
  res.status(200).json(toProfile(users.findUserById(req.user.user_id)));
});

module.exports = router;
