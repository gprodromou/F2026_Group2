// AdminLayout.test.jsx: the admin frame (week 7; NFR02, NFR05).
//   - an admin page is drawn inside the admin layout (the admin navigation is there)
//   - /admin on its own opens the first admin page instead of "Page not found"
//   - a normal user who types an admin address is sent to the home page
//   - a visitor who is not signed in is sent to the login page
// The real router (routes.jsx) and the real AuthProvider are used, with a fake login token,
// the same way routes.test.jsx and Nav.test.jsx do it.

import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AppRoutes from '../routes';
import { AuthProvider } from '../state/AuthContext';

// A token with the same shape as the server's: header.payload.signature.
function makeToken(role) {
  const encode = (obj) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const payload = { user_id: 1, role, exp: Math.floor(Date.now() / 1000) + 3600 };
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.fake-signature`;
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

const adminNav = () => screen.queryByRole('navigation', { name: 'Admin navigation' });

const realFetch = global.fetch;

beforeEach(() => {
  localStorage.clear();
  // The templates screen asks the server for its two lists; "none yet" is enough here.
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => [] }));
});

afterEach(() => {
  global.fetch = realFetch;
  localStorage.clear();
});

describe('AdminLayout', () => {
  test('an admin page is drawn inside the admin layout', async () => {
    localStorage.setItem('token', makeToken('admin'));
    renderAt('/admin/templates');

    expect(await screen.findByRole('heading', { name: 'Templates' })).toBeTruthy();
    expect(adminNav()).toBeTruthy();
    expect(screen.getByText('Administration')).toBeTruthy();
    // the link of the page being shown is marked as the current one
    expect(screen.getByRole('link', { name: 'Templates' }).className).toMatch(/active/);
  });

  test('/admin on its own opens the templates screen, not "Page not found"', async () => {
    localStorage.setItem('token', makeToken('admin'));
    renderAt('/admin');

    expect(await screen.findByRole('heading', { name: 'Templates' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /^page not found$/i })).toBeNull();
  });

  test('a normal user who reaches an admin address is sent to the home page', () => {
    localStorage.setItem('token', makeToken('user'));
    renderAt('/admin/templates');

    expect(screen.getByRole('heading', { name: /^fit4you$/i })).toBeTruthy(); // the landing page
    expect(adminNav()).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Templates' })).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled(); // the admin lists were never asked for
  });

  test('a visitor who is not signed in is sent to the login page', () => {
    renderAt('/admin');

    expect(screen.getByRole('heading', { name: /^login$/i })).toBeTruthy();
    expect(adminNav()).toBeNull();
  });
});
