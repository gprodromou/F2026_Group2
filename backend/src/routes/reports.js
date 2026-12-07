// reports.js: the progress reports of the logged-in user (RQ14, RQ16, UC08).
//
//   POST /reports  { from, to }  make and save a report for that period  -> 201 (or 400)
//   GET  /reports                my saved reports, the newest first        -> 200
//
// A report has the totals for the period (from db/stats.js) and a simple recommendation (RQ16).
// Only logged-in users get here (requireAuth and requireRole('user') in app.js).
// No SQL here: it is in db/reports.js and db/stats.js.

const express = require('express');
const stats = require('../db/stats');
const reports = require('../db/reports');
const { makeRecommendation } = require('../lib/recommendation');
const { checkPeriod } = require('../lib/dates');

const router = express.Router();

// ---------- MAKE A REPORT ----------
router.post('/', (req, res) => {
  const body = req.body || {};

  // 1. Both dates are needed, and the start must not be after the end.
  if (!body.from || !body.to) {
    return res.status(400).json({ error: 'from and to dates are required' });
  }
  // They must be real dates like 2026-11-30, and the start must not be after the end (NFR04).
  const error = checkPeriod(body.from, body.to);
  if (error) {
    return res.status(400).json({ error: error });
  }

  // 2. Add up the user's workouts in the period.
  const totals = stats.getTotals(req.user.user_id, body.from, body.to);

  // 3. Write the summary and the recommendation.
  const report = {
    from: body.from,
    to: body.to,
    workouts: totals.workouts,
    duration: totals.duration,
    calories: totals.calories,
    summary: totals.workouts + ' workouts, ' + totals.duration + ' minutes, ' + totals.calories + ' calories',
    recommendation: makeRecommendation(totals.workouts, body.from, body.to),
  };

  // 4. Save it and send it back with its id.
  const reportId = reports.createReport(req.user.user_id, report);
  report.reportId = Number(reportId);
  res.status(201).json(report);
});

// ---------- MY REPORTS ----------
router.get('/', (req, res) => {
  res.status(200).json(reports.listReports(req.user.user_id));
});

module.exports = router;
