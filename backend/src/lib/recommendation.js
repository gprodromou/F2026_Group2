// recommendation.js: a simple tip based on how active the user was (RQ16).
// It looks at how many workouts the user did per week in the period, and picks one sentence.

// workouts = how many workouts in the period, from and to = the period's dates ('2026-11-01').
function makeRecommendation(workouts, from, to) {
  // How many days the period has (both ends count), then how many weeks.
  const oneDay = 24 * 60 * 60 * 1000;
  const days = Math.round((new Date(to) - new Date(from)) / oneDay) + 1;
  let weeks = days / 7;
  if (weeks < 1) {
    weeks = 1; // a period shorter than a week counts as one week
  }

  // Workouts per week, with one number after the dot (for example 2.5).
  const perWeek = Math.round((workouts / weeks) * 10) / 10;

  if (workouts === 0) {
    return 'No workouts in this period. Start with 2 short workouts a week.';
  }
  if (perWeek < 2) {
    return 'Low activity: about ' + perWeek + ' workouts a week. Try for at least 3 workouts a week.';
  }
  if (perWeek < 4) {
    return 'Good: about ' + perWeek + ' workouts a week. Keep it up, or add one more.';
  }
  return 'Very active: about ' + perWeek + ' workouts a week. Remember to take rest days too.';
}

module.exports = { makeRecommendation };
