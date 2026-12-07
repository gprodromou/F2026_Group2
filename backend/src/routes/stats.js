// stats.js: the statistics routes for the logged-in user (RQ14, RQ15, UC08).
//   GET /stats?from=...&to=...     totals and chart data for a period     -> 200
//   GET /stats/trend?period=week   one row per week (the last 4 weeks)    -> 200
//   GET /stats/trend?period=month  one row per month (the last 6 months)  -> 200
// Only logged-in users get here (requireAuth and requireRole('user') in app.js).
// No SQL here: the sums are in db/stats.js (Georgios).

const express = require('express');
const stats = require('../db/stats');
const { checkPeriod } = require('../lib/dates');

const router = express.Router();

// A date as text like '2026-11-30'.
function asText(date) {
  return date.toISOString().slice(0, 10);
}

// One row of the trend: the period's dates and its totals.
function trendRow(userId, from, to) {
  const totals = stats.getTotals(userId, from, to);
  return { from: from, to: to, workouts: totals.workouts, duration: totals.duration, calories: totals.calories };
}

// TOTALS FOR A PERIOD (RQ14, RQ15)
// Without from or to, the period has no start or no end, so it covers everything.
router.get('/', (req, res) => {
  // Dates that are not real dates (or a start after the end) are refused with 400 (NFR04).
  const error = checkPeriod(req.query.from, req.query.to);
  if (error) {
    return res.status(400).json({ error: error });
  }
  const from = req.query.from || '0000-01-01';
  const to = req.query.to || '9999-12-31';
  const userId = req.user.user_id;

  res.status(200).json({
    totals: stats.getTotals(userId, from, to),
    caloriesByDay: stats.getCaloriesByDay(userId, from, to),
    workoutsByType: stats.getWorkoutsByType(userId, from, to),
  });
});

//  WEEKLY OR MONTHLY TREND (RQ15) 
router.get('/trend', (req, res) => {
  const period = req.query.period || 'week';
  if (period !== 'week' && period !== 'month') {
    return res.status(400).json({ error: "period must be 'week' or 'month'" });
  }

  const userId = req.user.user_id;
  const rows = [];

  if (period === 'week') {
    // The last 4 weeks of 7 days, the last one ending today. Oldest first.
    for (let i = 3; i >= 0; i--) {
      const end = new Date();
      end.setDate(end.getDate() - i * 7);
      const start = new Date(end);
      start.setDate(start.getDate() - 6);
      rows.push(trendRow(userId, asText(start), asText(end)));
    }
  } else {
    // The last 6 months, this month included. Oldest first.
    // A month goes from day 01 to day 31: dates are compared as text, so '-31' also
    // works for shorter months (no date is bigger than '2026-11-31').
    for (let i = 5; i >= 0; i--) {
      const month = new Date();
      month.setDate(15); // the middle of the month, so moving back never skips a month
      month.setMonth(month.getMonth() - i);
      const yearAndMonth = asText(month).slice(0, 7); // like '2026-11'
      rows.push(trendRow(userId, yearAndMonth + '-01', yearAndMonth + '-31'));
    }
  }

  res.status(200).json(rows);
});

module.exports = router;
