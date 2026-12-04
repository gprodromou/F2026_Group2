// ExercisePlans.test.jsx: checks the screen where users browse the exercise plans (RQ19).
// fetch is replaced by a fake server that answers GET /exercise-plans,
// and a fake login token stands in for "signed in" (the same way Goals.test.jsx does it).

import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ExercisePlans from '../pages/ExercisePlans';
import { AuthProvider } from '../state/AuthContext';

function makeToken() {
  const encode = (obj) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const payload = { user_id: 7, role: 'user', exp: Math.floor(Date.now() / 1000) + 3600 };
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.fake-signature`;
}

// The plans an administrator created, as the server sends them.
const PLANS = [
  { exercise_template_id: 1, template_name: 'Beginner full body', category: 'Strength', description: 'Three sessions a week.' },
  { exercise_template_id: 2, template_name: 'Morning stretch', category: 'Flexibility', description: '' },
];

// The fake server: GET /exercise-plans gives back the list above.
function fakeServer(plans) {
  global.fetch = jest.fn(() =>
    Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(plans) })
  );
}

function showScreen() {
  render(
    <MemoryRouter initialEntries={['/exercise-plans']}>
      <AuthProvider>
        <Routes>
          <Route path="/exercise-plans" element={<ExercisePlans />} />
          <Route path="/login" element={<p>login page</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

afterEach(() => {
  localStorage.clear();
  delete global.fetch;
});

test('shows the plans an administrator created', async () => {
  localStorage.setItem('token', makeToken());
  fakeServer(PLANS);
  showScreen();

  expect(await screen.findByText('Beginner full body')).toBeTruthy();
  expect(screen.getByText('Morning stretch')).toBeTruthy();
  expect(screen.getByText('Category: Strength')).toBeTruthy();
  expect(screen.getByText('Three sessions a week.')).toBeTruthy();
  expect(global.fetch.mock.calls[0][0]).toBe('/exercise-plans');
});

test('says so when there are no plans yet', async () => {
  localStorage.setItem('token', makeToken());
  fakeServer([]);
  showScreen();

  expect(await screen.findByText('No exercise plans yet.')).toBeTruthy();
});

test('signed out: goes to the login page instead', () => {
  fakeServer(PLANS);
  showScreen();

  expect(screen.getByText('login page')).toBeTruthy();
  expect(global.fetch).not.toHaveBeenCalled();
});