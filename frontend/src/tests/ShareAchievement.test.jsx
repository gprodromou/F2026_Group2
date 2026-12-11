// ShareAchievement.test.jsx: checks the share-an-achievement screen (UC09).
// fetch is replaced by a fake server that answers GET /share/goals/:id,
// and a fake login token stands in for "signed in" (the same way Goals.test.jsx does it).

import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ShareAchievement from '../pages/ShareAchievement';
import { AuthProvider } from '../state/AuthContext';

function makeToken() {
  const encode = (obj) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const payload = { user_id: 7, role: 'user', exp: Math.floor(Date.now() / 1000) + 3600 };
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.fake-signature`;
}

const SUMMARY = 'I reached my fit4you goal: burn 1000 kcal by 2030-12-31 (done: 1200 kcal)!';

// The fake server answers with the given status and body.
function fakeServer(status, body) {
  global.fetch = jest.fn(() =>
    Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) })
  );
}

function showScreen(goalId) {
  render(
    <MemoryRouter initialEntries={[`/goals/${goalId}/share`]}>
      <AuthProvider>
        <Routes>
          <Route path="/goals/:id/share" element={<ShareAchievement />} />
          <Route path="/login" element={<p>login page</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  // A fake clipboard, so the Copy button can be checked.
  Object.assign(navigator, { clipboard: { writeText: jest.fn(() => Promise.resolve()) } });
});

afterEach(() => {
  localStorage.clear();
  delete global.fetch;
});

test('shows the shareable summary of a completed goal and copies it', async () => {
  localStorage.setItem('token', makeToken());
  fakeServer(200, { goalId: 3, goalType: 'calories', target: 1000, current: 1200, summary: SUMMARY });
  showScreen(3);

  expect(await screen.findByText(SUMMARY)).toBeTruthy();
  expect(global.fetch.mock.calls[0][0]).toBe('/share/goals/3');

  fireEvent.click(screen.getByText('Copy'));
  expect(navigator.clipboard.writeText).toHaveBeenCalledWith(SUMMARY);
  expect(await screen.findByText('Copied! You can paste it anywhere now.')).toBeTruthy();
});

test('a goal that is not completed shows the reason and no Copy button', async () => {
  localStorage.setItem('token', makeToken());
  fakeServer(400, { error: 'Only a completed goal can be shared' });
  showScreen(4);

  expect(await screen.findByText('Only a completed goal can be shared')).toBeTruthy();
  expect(screen.queryByText('Copy')).toBeNull();
});

test('signed out: goes to the login page instead', () => {
  fakeServer(200, { summary: SUMMARY });
  showScreen(3);

  expect(screen.getByText('login page')).toBeTruthy();
  expect(global.fetch).not.toHaveBeenCalled();
});