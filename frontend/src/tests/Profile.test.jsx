// Profile.test.jsx: tests for the profile and settings screen (week 8; RQ05, UC04).
//   - the form is filled from GET /profile, and the email cannot be typed in
//   - changing the details sends PUT /profile (no email, no user id) and shows "saved"
//   - bad details are refused before anything is sent
//   - changing the password sends PUT /me/password and empties the boxes
//   - a wrong current password shows the server's message and keeps what was typed
//   - the two new passwords must match
//   - signed out -> login page; administrator -> admin area; /account is routed; menu link
// fetch is replaced by a fake server that answers like Marius's and George's routes.
// A fake login token stands in for "signed in", and the real AuthProvider and API client are used.

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Profile, { buildProfilePayload, DETAIL_RULES, PASSWORD_RULES } from '../pages/Profile';
import AppRoutes from '../routes';
import { AuthProvider } from '../state/AuthContext';
import { validateForm } from '../lib/validate';

function makeToken(role = 'user') {
  const encode = (obj) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const payload = { user_id: 7, role, exp: Math.floor(Date.now() / 1000) + 3600 };
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.fake-signature`;
}

const PROFILE = {
  userId: 7, name: 'Anna Smith', email: 'anna@example.com',
  dateOfBirth: '2001-05-17', height: 168, weight: 62,
};

const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });

// The fake server. passwordStatus: what PUT /me/password answers.
function fakeServer({ passwordStatus = 200 } = {}) {
  let profile = { ...PROFILE };
  global.fetch = jest.fn(async (url, options = {}) => {
    const method = (options.method || 'GET').toUpperCase();
    const body = options.body ? JSON.parse(options.body) : {};
    if (url === '/profile' && method === 'GET') return reply(200, profile);
    if (url === '/profile' && method === 'PUT') {
      profile = { ...profile, ...body };
      return reply(200, profile);
    }
    if (url === '/me/password' && method === 'PUT') {
      return passwordStatus === 200
        ? reply(200, { updated: true })
        : reply(400, { error: 'Current password is wrong' });
    }
    return reply(404, { error: 'Not found' });
  });
}

// The calls the page made, as { method, url, body }.
const calls = () =>
  global.fetch.mock.calls.map(([url, o = {}]) => ({
    method: (o.method || 'GET').toUpperCase(),
    url,
    body: o.body ? JSON.parse(o.body) : undefined,
    auth: o.headers && o.headers.Authorization,
  }));

function showProfile({ role = 'user', signedIn = true } = {}) {
  if (signedIn) localStorage.setItem('token', makeToken(role));
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/account']}>
        <Routes>
          <Route path="/account" element={<Profile />} />
          <Route path="/login" element={<h1>Login page</h1>} />
          <Route path="/admin/templates" element={<h1>Admin page</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  localStorage.clear();
  fakeServer();
});

describe('the rules', () => {
  test('details: name required, height and weight in range, birth date not in the future', () => {
    const errors = validateForm(
      { name: ' ', dateOfBirth: '2999-01-01', height: '20', weight: '600' },
      DETAIL_RULES
    );
    expect(Object.keys(errors).sort()).toEqual(['dateOfBirth', 'height', 'name', 'weight']);
    expect(validateForm({ name: 'Anna', dateOfBirth: '2001-05-17', height: '168', weight: '62.5' }, DETAIL_RULES))
      .toEqual({});
  });

  test('password: at least 8 characters, different from the old one, repeated the same', () => {
    expect(validateForm({ currentPassword: 'old', newPassword: 'short', repeatPassword: 'short' }, PASSWORD_RULES))
      .toHaveProperty('newPassword');
    expect(validateForm({ currentPassword: 'samepass1', newPassword: 'samepass1', repeatPassword: 'samepass1' }, PASSWORD_RULES))
      .toHaveProperty('newPassword');
    expect(validateForm({ currentPassword: 'old', newPassword: 'newpass123', repeatPassword: 'newpass12' }, PASSWORD_RULES))
      .toHaveProperty('repeatPassword');
  });

  test('the payload sends numbers and never the email', () => {
    expect(buildProfilePayload({ name: ' Anna ', email: 'a@b.c', dateOfBirth: '2001-05-17', height: '168', weight: '61.5' }))
      .toEqual({ name: 'Anna', dateOfBirth: '2001-05-17', height: 168, weight: 61.5 });
  });
});

describe('Profile screen', () => {
  test('fills the form from the server; the email cannot be typed in', async () => {
    showProfile();
    expect(await screen.findByDisplayValue('Anna Smith')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'My Profile' })).toBeTruthy();
    expect(screen.getByLabelText('Email').readOnly).toBe(true);
    expect(screen.getByLabelText(/Date of birth/).value).toBe('2001-05-17');
    expect(screen.getByLabelText(/Weight/).value).toBe('62');
    expect(calls()[0]).toMatchObject({ method: 'GET', url: '/profile' });
    expect(calls()[0].auth).toMatch(/^Bearer /); // the token goes with the request
  });

  test('changing the weight saves it and says so', async () => {
    showProfile();
    await screen.findByDisplayValue('Anna Smith');
    type(/Weight/, '60.5');
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));

    expect(await screen.findByText('Your details have been saved.')).toBeTruthy();
    const put = calls().find((c) => c.method === 'PUT' && c.url === '/profile');
    expect(put.body).toEqual({ name: 'Anna Smith', dateOfBirth: '2001-05-17', height: 168, weight: 60.5 });
    expect(put.body).not.toHaveProperty('email');
    expect(put.body).not.toHaveProperty('userId'); // the server takes the user from the token
    expect(screen.getByLabelText(/Weight/).value).toBe('60.5');
  });

  test('bad details are refused before anything is sent', async () => {
    showProfile();
    await screen.findByDisplayValue('Anna Smith');
    type(/Name/, '');
    type(/Height/, '10');
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));

    expect(await screen.findByText('Name is required')).toBeTruthy();
    expect(screen.getByText('Height must be between 50 and 300 cm')).toBeTruthy();
    expect(calls().some((c) => c.method === 'PUT')).toBe(false);
  });

  test('changing the password sends both passwords and empties the boxes', async () => {
    showProfile();
    type('Current password', 'oldpass123');
    type('New password', 'newpass456');
    type('Repeat new password', 'newpass456');
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));

    expect(await screen.findByText('Your password has been changed.')).toBeTruthy();
    const put = calls().find((c) => c.url === '/me/password');
    expect(put).toMatchObject({ method: 'PUT', body: { currentPassword: 'oldpass123', newPassword: 'newpass456' } });
    expect(screen.getByLabelText('Current password').value).toBe('');
    expect(screen.getByLabelText('New password').value).toBe('');
  });

  test('a wrong current password shows the message and keeps what was typed', async () => {
    fakeServer({ passwordStatus: 400 });
    showProfile();
    type('Current password', 'wrongpass');
    type('New password', 'newpass456');
    type('Repeat new password', 'newpass456');
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));

    expect(await screen.findByText('Current password is wrong')).toBeTruthy();
    expect(screen.getByLabelText('Current password').value).toBe('wrongpass');
    expect(screen.queryByRole('heading', { name: 'Login page' })).toBeNull(); // 400, not signed out
  });

  test('the two new passwords must match, and nothing is sent if they do not', async () => {
    showProfile();
    type('Current password', 'oldpass123');
    type('New password', 'newpass456');
    type('Repeat new password', 'newpass789');
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));

    expect(await screen.findByText('The two new passwords do not match')).toBeTruthy();
    expect(calls().some((c) => c.url === '/me/password')).toBe(false);
  });

  test('links to the two-factor setup screen', async () => {
    showProfile();
    expect(screen.getByRole('link', { name: 'Set up two-factor login' }).getAttribute('href')).toBe('/two-factor/setup');
  });

  test('signed out goes to the login page', () => {
    showProfile({ signedIn: false });
    expect(screen.getByRole('heading', { name: 'Login page' })).toBeTruthy();
  });

  test('an administrator is sent to the admin area', () => {
    showProfile({ role: 'admin' });
    expect(screen.getByRole('heading', { name: 'Admin page' })).toBeTruthy();
  });
});

describe('wiring', () => {
  test('/account is routed to the profile screen, and the menu links to it', async () => {
    localStorage.setItem('token', makeToken('user'));
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/account']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByRole('heading', { name: 'My Profile' })).toBeTruthy();
    const links = screen.getAllByRole('link', { name: 'My Profile', hidden: true });
    expect(links.some((a) => a.getAttribute('href') === '/account')).toBe(true);
  });
});
