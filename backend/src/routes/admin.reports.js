// admin.reports.js: the admin's performance report about one user (RQ21, UC13).
//
//   GET /admin/reports/:userId?from=...&to=...  -> 200 with the user's report (or 400 / 404)
//
// Only admins can reach it: app.js puts requireAuth and requireRole('admin') in front.
// The report is worked out but not saved, so the user's own report list does not change.
// No SQL here: it is in db/admins.js and db/stats.js.

const express = require('express');
const admins = require('../db/admins');
const stats = require('../db/stats');
const { makeRecommendation } = require('../lib/recommendation');
const { checkPeriod } = require('../lib/dates');

const router = express.Router();

router.get('/:userId', (req, res) => {
  const from = req.query.from;
  const to = req.query.to;

  // 1. Both dates are needed.
  if (!from || !to) {
    return res.status(400).json({ error: 'from and to dates are required' });
  }

  // 1b. They must be real dates, and the start must not be after the end (NFR04).
  const error = checkPeriod(from, to);
  if (error) {
    return res.status(400).json({ error: error });
  }

  // 2. The user must exist (getUser does not give back the password hash).
  const user = admins.getUser(Number(req.params.userId));
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  // 3. The user's numbers for the period, and a recommendation.
  const totals = stats.getTotals(user.user_id, from, to);
  res.status(200).json({
    user: { userId: user.user_id, name: user.name, email: user.email },
    from: from,
    to: to,
    totals: totals,
    workoutsByType: stats.getWorkoutsByType(user.user_id, from, to),
    recommendation: makeRecommendation(totals.workouts, from, to),
  });
});

module.exports = router;
