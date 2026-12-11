// LoadingStates.test.jsx: the loading, empty and error states (Bogdan C, week 8, NFR05).
//   - Spinner and EmptyState on their own
//   - the plan's test, on real screens: a slow request shows a loading state, and an empty
//     list shows a message, not a blank page (Exercise plans, Goals, History, admin table)

import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { Spinner, EmptyState, Button } from '../components/ui';
import DataTable from '../components/admin/DataTable';
import ExercisePlans from '../pages/ExercisePlans';
import Goals from '../pages/Goals';
import WorkoutList from '../pages/WorkoutList';
import { AuthProvider } from '../state/AuthContext';

// ---------- the two components on their own ----------

describe('Spinner', () => {
  test('shows its text with role="status", so screen readers read it out', () => {
    render(<Spinner label="Loading your goals…" />);
    expect(screen.getByRole('status').textContent).toBe('Loading your goals…');
  });

  test('has a default text and a small size', () => {
    const { container } = render(<Spinner size="small" />);
    expect(screen.getByRole('status').textContent).toBe('Loading…');
    expect(container.querySelector('.spinner--small')).not.toBeNull();
    // the turning circle is decoration only
    expect(container.querySelector('.spinner__circle').getAttribute('aria-hidden')).toBe('true');
  });
});

describe('EmptyState', () => {
  test('shows a title, a message and an action the user can click', () => {
    const onClick = jest.fn();
    render(
      <EmptyState title="No goals yet." message="Add your first one." action={<Button onClick={onClick}>Add goal</Button>} />
    );
    expect(screen.getByText('No goals yet.')).toBeTruthy();
    expect(screen.getByText('Add your first one.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add goal' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull(); // empty is not an error
  });

  test('tone="error" is an alert, so it is read out at once', () => {
    render(<EmptyState tone="error" title="Could not load the plans." message="Server error" />);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Could not load the plans.');
    expect(alert.textContent).toContain('Server error');
    expect(alert.className).toContain('empty-state--error');
  });
});

// ---------- on the real screens ----------

function makeToken() {
  const encode = (obj) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const payload = { user_id: 7, role: 'user', exp: Math.floor(Date.now() / 1000) + 3600 };
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.fake-signature`;
}

// A slow fake server: every request waits until the test calls answer(...).
function slowServer() {
  const waiting = [];
  global.fetch = jest.fn(() => new Promise((resolve) => waiting.push(resolve)));
  return {
    async answer(body, status = 200) {
      await act(async () => {
        while (waiting.length) {
          waiting.shift()({ ok: status < 400, status, json: () => Promise.resolve(body) });
        }
      });
    },
  };
}

function showPage(path, element) {
  localStorage.setItem('token', makeToken());
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path={path} element={element} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

afterEach(() => {
  localStorage.clear();
  delete global.fetch;
});

test('Exercise plans: a slow request shows the spinner, then an empty list shows a message', async () => {
  const server = slowServer();
  showPage('/exercise-plans', <ExercisePlans />);

  expect(screen.getByRole('status').textContent).toBe('Loading exercise plans...');

  await server.answer([]);
  expect(screen.queryByRole('status')).toBeNull();                 // spinner gone
  expect(screen.getByText('No exercise plans yet.')).toBeTruthy(); // not a blank page
});

test('Exercise plans: a failed request shows the error state', async () => {
  const server = slowServer();
  showPage('/exercise-plans', <ExercisePlans />);

  await server.answer({ error: 'Server error' }, 500);
  const alert = screen.getByRole('alert');
  expect(alert.textContent).toContain('Could not load the exercise plans.');
  expect(screen.queryByRole('status')).toBeNull();
});

test('Goals: a slow request shows the spinner, then an empty list shows a message', async () => {
  const server = slowServer();
  showPage('/goals', <Goals />);

  expect(screen.getByRole('status').textContent).toBe('Loading your goals…');

  await server.answer([]);
  expect(screen.queryByText('Loading your goals…')).toBeNull();
  expect(screen.getByText('You have not set any goals yet.')).toBeTruthy();
  expect(screen.getByText('Add your first one on the left.')).toBeTruthy();
});

test('History: a slow request shows the spinner, then an empty list offers to log a workout', async () => {
  const server = slowServer();
  showPage('/workouts', <WorkoutList />);

  expect(screen.getByRole('status').textContent).toBe('Loading your workouts…');

  await server.answer([]);
  expect(screen.queryByText('Loading your workouts…')).toBeNull();
  expect(screen.getByText('You have not logged any workouts yet.')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Log your first workout' })).toBeTruthy();
});

test('Admin table: an empty table shows the EmptyState message inside the table', () => {
  const { container } = render(<DataTable columns={[{ key: 'name', label: 'Name' }]} rows={[]} emptyText="No users yet." />);
  expect(screen.getByText('No users yet.')).toBeTruthy();
  expect(container.querySelector('td .empty-state')).not.toBeNull();
});
