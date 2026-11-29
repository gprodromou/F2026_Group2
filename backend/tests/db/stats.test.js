// stats.test.js: this test file proves the dashboard numbers match a fixed set of workouts (RQ14, RQ15, NFR03).
// tests/setup.js gives these tests an in-memory database and their own secret.

const request = require('supertest');
const db = require('../../src/db/connection');
const { migrate } = require('../../src/db/migrate');
const { createToken } = require('../../src/auth/jwt');
const workouts = require('../../src/db/workouts');
const stats = require('../../src/db/stats');

migrate(db);
const app = require('../../src/app');

// The fixed dataset. Anna: three workouts in November (two on the same day) and one in October.
// Ben: one November workout that must never show up in Anna's numbers.
let anna;
beforeAll(() => {
  const addUser = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)');
  anna = addUser.run('Anna', 'anna@example.com', 'not-a-real-hash').lastInsertRowid;
  const ben = addUser.run('Ben', 'ben@example.com', 'not-a-real-hash').lastInsertRowid;

  const add = (userId, workoutDate, exerciseType, duration, caloriesBurned) =>
    workouts.createWorkout(userId, { workoutDate, exerciseType, duration, caloriesBurned, equipmentUsed: null });
  add(anna, '2026-10-15', 'Running', 30, 300);
  add(anna, '2026-11-02', 'Running', 30, 300);
  add(anna, '2026-11-02', 'Running, Cycling', 60, 500);
  add(anna, '2026-11-09', 'Swimming', 45, 400);
  add(ben, '2026-11-05', 'Yoga', 60, 200);
});

// Test 1 (RQ14, NFR03): through the real app, November gives Anna's 3 November workouts only.
// The October workout is outside the dates, and Ben's workout is not hers.
test('GET /stats totals only my workouts inside the dates', async () => {
  const token = createToken({ user_id: anna, role: 'user' });

  const res = await request(app)
    .get('/stats?from=2026-11-01&to=2026-11-30')
    .set('Authorization', `Bearer ${token}`);

  expect(res.status).toBe(200);
  expect(res.body.totals).toEqual({ workouts: 3, duration: 135, calories: 1200 });
});

// Test 2 (RQ15): calories over time adds up each day, and each type of a two-type workout is counted.
test('calories by day and workouts by type match the fixed dataset', () => {
  expect(stats.getCaloriesByDay(anna, '2026-11-01', '2026-11-30')).toEqual([
    { date: '2026-11-02', calories: 800 },
    { date: '2026-11-09', calories: 400 },
  ]);

  expect(stats.getWorkoutsByType(anna, '2026-11-01', '2026-11-30')).toEqual([
    { exerciseType: 'Running', workouts: 2 },
    { exerciseType: 'Cycling', workouts: 1 },
    { exerciseType: 'Swimming', workouts: 1 },
  ]);
});

// Test 3 (NFR07, NFR08): the dashboard query uses the index from 004_indexes.sql instead of reading the whole table.
// EXPLAIN QUERY PLAN asks SQLite how it would run the query, without running it.
test('the dashboard queries use the workouts index, not a full table scan', () => {
  const plan = db
    .prepare('EXPLAIN QUERY PLAN SELECT COUNT(*) FROM workouts WHERE user_id = ? AND workout_date BETWEEN ? AND ?')
    .all(anna, '2026-11-01', '2026-11-30')
    .map((step) => step.detail)
    .join(' ');

  expect(plan).toContain('idx_workouts_user_date');
});