// exercisePlans.js: the exercise plans an ordinary user can BROWSE (RQ19).
// The admin creates them through /admin/exercise-plans (admin.exercisePlans.js, week 3).
// These two routes only READ them, so any signed-in person may use them:
//   GET /exercise-plans      every published plan
//   GET /exercise-plans/:id  one plan, or 404
// There is no POST, PUT or DELETE here, so a user cannot change a plan.
// This file has no SQL. All the database code is in db/templates.js (week 2).

const express = require('express');
const templates = require('../db/templates');

const router = express.Router();

// ---------- READ ALL: GET /exercise-plans ----------
router.get('/', (req, res) => {
  res.json(templates.listExerciseTemplates());
});

// ---------- READ ONE: GET /exercise-plans/:id ----------
router.get('/:id', (req, res) => {
  const plan = templates.getExerciseTemplate(Number(req.params.id));

  // No row with that id: 404 = not found.
  if (!plan) {
    return res.status(404).json({ error: 'Exercise plan not found' });
  }

  res.json(plan);
});

module.exports = router;