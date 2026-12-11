// ExercisePlans.jsx: the screen where an ordinary user browses the exercise plans (RQ19).
// The admin creates the plans (TemplateList and TemplateForm); this screen only SHOWS them.
// It reads GET /exercise-plans (routes/exercisePlans.js), the read-only side of the week 3 plans.
// It uses the same frame as Goals and History (AppShell).

import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { Card, Spinner, EmptyState } from '../components/ui';
import { useAuth } from '../state/AuthContext';
import { useApi } from '../api/client';

export default function ExercisePlans() {
  const { isSignedIn } = useAuth();
  const api = useApi();

  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(''); // a message to show if the request fails

  // When the screen opens: ask the server for every published plan.
  useEffect(() => {
    if (!isSignedIn) return;
    async function load() {
      try {
        const rows = await api.get('/exercise-plans');
        setPlans(Array.isArray(rows) ? rows : []);
      } catch (err) {
        if (err.status !== 401) setError(err.message); // 401: the API client signs out and redirects
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [api, isSignedIn]);

  // Only signed-in people see the plans.
  if (!isSignedIn) return <Navigate to="/login" replace />;

  return (
    <AppShell title="Exercise Plans">
      {/* Loading, error and empty states: Bogdan C's Spinner and EmptyState (week 8). */}
      {loading && <Spinner label="Loading exercise plans..." />}

      {error && <EmptyState tone="error" title="Could not load the exercise plans." message={error} />}

      {!loading && !error && plans.length === 0 && (
        <EmptyState title="No exercise plans yet." message="When an administrator publishes a plan, it appears here." />
      )}

      {plans.length > 0 && (
        <ul className="plan-list" aria-label="Exercise plans">
          {plans.map((plan) => (
            <li key={plan.exercise_template_id}>
              <Card title={plan.template_name}>
                {plan.category && <p>Category: {plan.category}</p>}
                {plan.description && <p>{plan.description}</p>}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}