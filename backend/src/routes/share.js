

const express = require('express');
const goals = require('../db/goals');

const router = express.Router();

// What each goal type means in the summary, and the word for its unit.
const WORDING = {
  calories: { verb: 'burn', unit: 'kcal' },
  duration: { verb: 'train for', unit: 'minutes' },
  workouts: { verb: 'complete', unit: 'workouts' },
};

// Builds the sentence, for example:
// "I reached my fit4you goal: burn 1000 kcal by 2030-12-31 (done: 1200 kcal)!"
function makeSummary(progress, targetDate) {
  const words = WORDING[progress.goalType] || { verb: 'reach', unit: '' };
  const target = `${progress.target} ${words.unit}`.trim();
  const done = `${progress.current} ${words.unit}`.trim();
  return `I reached my fit4you goal: ${words.verb} ${target} by ${targetDate} (done: ${done})!`;
}

// ---------- GET /share/goals/:id ----------
router.get('/goals/:id', (req, res) => {
  const goalId = Number(req.params.id);
  const userId = req.user.user_id;

  // getGoal checks the goal belongs to this user; someone else's goal comes back as undefined.
  const goal = goals.getGoal(goalId, userId);
  if (!goal) {
    return res.status(404).json({ error: 'Goal not found' });
  }

  // Only a goal that reached its target can be shared.
  const progress = goals.getGoalProgress(goalId, userId);
  if (progress.status !== 'completed') {
    return res.status(400).json({ error: 'Only a completed goal can be shared' });
  }

  res.json({
    goalId: progress.goalId,
    goalType: progress.goalType,
    target: progress.target,
    current: progress.current,
    targetDate: goal.target_date,
    summary: makeSummary(progress, goal.target_date),
  });
});

module.exports = router;