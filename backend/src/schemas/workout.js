// workout.js: the rules for a workout the user sends (NFR04).
// Used by validate() on POST /workouts (add) and PUT /workouts/:id (edit).
// Gives back an error message for the first rule that fails, or null if the workout is fine.

// isDate checks that a text is a real date like 2026-11-30 (lib/dates.js, Marius's file).
const { isDate } = require('../lib/dates');

// The longest workout we accept: one whole day, in minutes.
const MAX_MINUTES = 24 * 60;

function checkWorkout(body) {
  // 1. Date, type and duration must be there (the same rule the route had before).
  // "== null" catches both a missing value and null, but lets 0 through, so 0 gets the clearer message of rule 3.
  if (!body.workoutDate || !body.exerciseType || body.duration == null || body.duration === '') {
    return 'Date, exercise type and duration are required';
  }

  // 2. The exercise type cannot be only spaces.
  // trim() removes the spaces at the start and end, so "   " becomes "".
  if (typeof body.exerciseType !== 'string' || body.exerciseType.trim() === '') {
    return 'Exercise type cannot be empty';
  }

  // 3. Duration must be a number above 0 minutes.
  // Number('abc') is NaN, and NaN > 0 is false, so text is refused here too.
  if (!(Number(body.duration) > 0)) {
    return 'Duration must be more than 0 minutes';
  }

  // 4. ...and not longer than one day.
  if (Number(body.duration) > MAX_MINUTES) {
    return 'Duration cannot be more than 1440 minutes (one day)';
  }

  // 5. Calories are optional, but if they are sent they cannot be negative.
  if (body.caloriesBurned != null && body.caloriesBurned !== '' && !(Number(body.caloriesBurned) >= 0)) {
    return 'Calories cannot be negative';
  }

  // 6. The date must be a real date, like 2026-11-30.
  if (!isDate(body.workoutDate)) {
    return 'Date must look like 2026-11-30';
  }

  // 7. A workout cannot be in the future.
  // The server counts days in UTC, but Cyprus is 2 hours ahead, so just after midnight
  // a user's "today" is still "tomorrow" for the server. So we allow up to tomorrow (UTC),
  // which means "today" is accepted in every time zone.
  // Dates written as yyyy-mm-dd can be compared as text.
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (body.workoutDate > tomorrow) {
    return 'A workout cannot be in the future';
  }

  return null;
}

module.exports = { checkWorkout };
