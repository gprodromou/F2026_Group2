// workout.js: the rules for a workout the user sends (NFR04).
// Used by validate() on POST /workouts (add) and PUT /workouts/:id (edit).
// Gives back an error message for the first rule that fails, or null if the workout is fine.

function checkWorkout(body) {
  // 1. Date, type and duration must be there (the same rule the route had before).
  // "== null" catches both a missing value and null, but lets 0 through, so 0 gets the clearer message of rule 2.
  if (!body.workoutDate || !body.exerciseType || body.duration == null || body.duration === '') {
    return 'Date, exercise type and duration are required';
  }

  // 2. Duration must be a number above 0 minutes.
  // Number('abc') is NaN, and NaN > 0 is false, so text is refused here too.
  if (!(Number(body.duration) > 0)) {
    return 'Duration must be more than 0 minutes';
  }

  // 3. Calories are optional, but if they are sent they cannot be negative.
  if (body.caloriesBurned != null && body.caloriesBurned !== '' && !(Number(body.caloriesBurned) >= 0)) {
    return 'Calories cannot be negative';
  }

  return null;
}

module.exports = { checkWorkout };