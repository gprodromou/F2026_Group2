-- 004_indexes.sql: makes the dashboard and goal queries fast (NFR07, NFR08).
-- Every dashboard query (db/stats.js) and every goal progress query (db/goals.js) asks for
-- "this user's workouts between two dates". Without an index SQLite reads every row of the
-- workouts table to answer that. With this index it jumps straight to that user's rows,
-- already sorted by date, so it only reads the rows it needs.
CREATE INDEX idx_workouts_user_date ON workouts (user_id, workout_date);

-- The goals list and the goal checks always look up one user's goals.
CREATE INDEX idx_goals_user ON goals (user_id);
