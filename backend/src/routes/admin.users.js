// admin.users.js: the admin's routes for user accounts (RQ17, RQ18, UC10).
// List the users, open one, deactivate or reactivate one, delete one.
// Only admins can reach them: app.js puts requireAuth and requireRole('admin') in front.
// This file has no SQL. All the database code is in db/admins.js.

const express = require('express');
const admins = require('../db/admins');

const router = express.Router();

// GET /admin/users: every user account (RQ17).
router.get('/', (req, res) => {
  res.json({ users: admins.listUsers() });
});

// GET /admin/users/:id: one user account (RQ17).
router.get('/:id', (req, res) => {
  const user = admins.getUser(Number(req.params.id));
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json({ user: user });
});

// PATCH /admin/users/:id: deactivate or reactivate an account (RQ18).
// The body is { "accountStatus": "deactivated" } or { "accountStatus": "active" }.
router.patch('/:id', (req, res) => {
  const body = req.body || {};

  // Only these two values are allowed, anything else is the client's mistake (400).
  if (body.accountStatus !== 'deactivated' && body.accountStatus !== 'active') {
    return res.status(400).json({ error: "accountStatus must be 'deactivated' or 'active'" });
  }

  const changed = admins.setAccountStatus(Number(req.params.id), body.accountStatus);
  if (changed === 0) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json({ updated: true });
});

// DELETE /admin/users/:id: delete the account and all its workouts, goals and reports (RQ18).
router.delete('/:id', (req, res) => {
  const deleted = admins.deleteUser(Number(req.params.id));
  if (deleted === 0) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json({ deleted: true });
});

module.exports = router;