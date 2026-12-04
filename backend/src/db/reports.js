// reports.js: all the SQL about the progress_reports table (RQ14, RQ16, UC08).
// Every query uses user_id, so a user only sees their own reports (NFR03).

const db = require('./connection');

// Save a report and give back its report_id.
function createReport(userId, report) {
  const result = db
    .prepare(
      'INSERT INTO progress_reports (user_id, start_date, end_date, total_workouts, total_duration, total_calories, summary, recommendation) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(userId, report.from, report.to, report.workouts, report.duration, report.calories, report.summary, report.recommendation);
  return result.lastInsertRowid;
}

// All the reports of this user, the newest first.
function listReports(userId) {
  return db.prepare('SELECT * FROM progress_reports WHERE user_id = ? ORDER BY report_id DESC').all(userId);
}

module.exports = { createReport, listReports };
