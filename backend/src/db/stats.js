// stats.js: the sums and counts behind the dashboard (RQ14, RQ15).
// Marius's statistics routes call these functions instead of writing SQL themselves.
// Every query filters by user_id, so a user only sees their own numbers (NFR03).
// from and to are dates as text like '2026-11-01'. Both ends are included.

// The app's shared database connection (connection.js).
const db = require('./connection');

// RQ14: how much the user did in the period: number of workouts, total minutes, total calories.
// COALESCE(..., 0) turns "no workouts" (NULL) into 0, so the dashboard shows 0 instead of nothing.
function getTotals(userId, from, to) {
  return db
    .prepare(
      `SELECT COUNT(*)                          AS workouts,
              COALESCE(SUM(duration), 0)        AS duration,
              COALESCE(SUM(calories_burned), 0) AS calories
       FROM workouts WHERE user_id = ? AND workout_date BETWEEN ? AND ?`
    )
    .get(userId, from, to);
}

// RQ15: calories per day, oldest first, for the line chart.
// GROUP BY puts all of one day's workouts together, SUM adds up their calories.
function getCaloriesByDay(userId, from, to) {
  return db
    .prepare(
      `SELECT workout_date AS date, COALESCE(SUM(calories_burned), 0) AS calories
       FROM workouts WHERE user_id = ? AND workout_date BETWEEN ? AND ?
       GROUP BY workout_date ORDER BY workout_date`
    )
    .all(userId, from, to);
}

// RQ15: how many workouts of each type, most first, for the bar chart.
// The Log workout form lets a user pick several types, saved as one text like 'Running, Cycling'.
// GROUP BY in SQL would make 'Running, Cycling' its own bar, so we split the text here instead
// and count the workout once under each of its types.
function getWorkoutsByType(userId, from, to) {
  const rows = db
    .prepare('SELECT exercise_type FROM workouts WHERE user_id = ? AND workout_date BETWEEN ? AND ?')
    .all(userId, from, to);

  // counts looks like { Running: 2, Cycling: 1 }.
  const counts = {};
  for (const row of rows) {
    for (const type of row.exercise_type.split(',')) {
      const name = type.trim();
      if (name) counts[name] = (counts[name] || 0) + 1;
    }
  }

  // Turn it into a list for the chart, the biggest bar first.
  return Object.entries(counts)
    .map(([exerciseType, workouts]) => ({ exerciseType, workouts }))
    .sort((a, b) => b.workouts - a.workouts);
}

module.exports = { getTotals, getCaloriesByDay, getWorkoutsByType };