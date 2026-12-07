// workouts.js: the routes for the user's workouts.
//   POST   /workouts      add a workout     -> 201 (or 400 if something is missing)
//   GET    /workouts      list my workouts  -> 200 (can filter: ?from=2026-11-01&to=2026-11-30)
//   GET    /workouts/:id  see one workout   -> 200 (or 404)
//   PUT    /workouts/:id  edit a workout    -> 200 (or 400 / 404)
//   DELETE /workouts/:id  delete a workout  -> 200 (or 404)
// Only logged-in users get here, so req.user.user_id is the logged-in user.
// A user can only see and change THEIR OWN workouts.
// No SQL here: the SQL is in db/workouts.js.

const express = require('express');
const workouts = require('../db/workouts');
// The goal queries, to tell the user which goals a new workout counts towards (RQ13, UC07).
const goals = require('../db/goals');
// NFR04: the input checks run before the add and edit routes (middleware/validate.js, schemas/workout.js).
const { validate } = require('../middleware/validate');
const { checkWorkout } = require('../schemas/workout');
const { checkPeriod } = require('../lib/dates');

const router = express.Router();

// Make a workout from the data the user sent.
// Calories and equipment are optional, so if they are missing they become null (empty).
function makeWorkout(body) {
  return {
    workoutDate: body.workoutDate,
    exerciseType: body.exerciseType,
    duration: body.duration,
    // 0 calories is a real value, so only a missing or empty value becomes null.
    caloriesBurned: body.caloriesBurned == null || body.caloriesBurned === '' ? null : body.caloriesBurned,
    equipmentUsed: body.equipmentUsed || null,
  };
}

// ---------- ADD ----------
router.post('/', validate(checkWorkout), (req, res) => {
  const body = req.body || {};

    // Save it.
  const workoutId = workouts.createWorkout(req.user.user_id, makeWorkout(body));

  // The goals this workout counts towards, with their new progress (demo feedback from Prof Costas).
  // It runs after the save, so the progress already includes this workout.
  const countsTowards = goals.findGoalsForWorkout(req.user.user_id, body.workoutDate);

  // Send back the new id and those goals. An empty list means no current goal covers this date.
  res.status(201).json({ workoutId: Number(workoutId), goals: countsTowards });
});

// ---------- LIST ----------
router.get('/', (req, res) => {
  // The dates of the filter must be real dates, and from cannot be after to (NFR04).
  const error = checkPeriod(req.query.from, req.query.to);
  if (error) {
    return res.status(400).json({ error: error });
  }

  // All my workouts.
  let list = workouts.listWorkouts(req.user.user_id);

  // If "from" is given, keep only workouts on or after that date.
  if (req.query.from) {
    list = list.filter((workout) => workout.workout_date >= req.query.from);
  }

  // If "to" is given, keep only workouts on or before that date.
  if (req.query.to) {
    list = list.filter((workout) => workout.workout_date <= req.query.to);
  }

  res.status(200).json(list);
});

// ---------- SEE ONE ----------
router.get('/:id', (req, res) => {
  const workout = workouts.getWorkout(Number(req.params.id), req.user.user_id);

  // Not found (or it is someone else's workout).
  if (!workout) {
    return res.status(404).json({ error: 'Workout not found' });
  }

  res.status(200).json(workout);
});

// ---------- EDIT ----------
router.put('/:id', validate(checkWorkout), (req, res) => {
  const body = req.body || {};

  const changed = workouts.updateWorkout(Number(req.params.id), req.user.user_id, makeWorkout(body));

  // 0 = not found (or someone else's workout).
  if (changed === 0) {
    return res.status(404).json({ error: 'Workout not found' });
  }

  res.status(200).json({ updated: true });
});

// ---------- DELETE ----------
router.delete('/:id', (req, res) => {
  const deleted = workouts.deleteWorkout(Number(req.params.id), req.user.user_id);

  // 0 = not found (or someone else's workout).
  if (deleted === 0) {
    return res.status(404).json({ error: 'Workout not found' });
  }

  res.status(200).json({ deleted: true });
});

module.exports = router;