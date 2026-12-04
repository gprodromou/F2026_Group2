// Users.test.jsx: checks the admin users screen (week 7; RQ17, RQ18, UC10).
//   - lists the accounts with their status, in Bogdan C's DataTable
//   - the search narrows the list by name or email
//   - searching for a user and suspending them (the journey in the plan)
//   - a suspended user can be reactivated
//   - delete asks for confirmation first, then deletes; closing the window does not
//   - a failed request shows the server's message
//   - /admin/users is routed inside the admin layout
// The API is replaced by a fake, so no server is needed (the same way as TemplateList.test.jsx).

import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Users, { filterUsers } from '../pages/admin/Users';
import AppRoutes from '../routes';
import { AuthProvider } from '../state/AuthContext';

const USERS = [
  { user_id: 1, name: 'Anna Smith', email: 'anna@example.com', role: 'user', account_status: 'active' },
  { user_id: 2, name: 'Ben Jones', email: 'ben@example.com', role: 'user', account_status: 'active' },
  { user_id: 3, name: 'Chris Lee', email: 'chris@test.org', role: 'user', account_status: 'deactivated' },
];

// The fake API: get gives back the three users (as { users: [...] }, like the server),
// patch and del record the call and answer like George's routes.
const mockApi = {
  get: jest.fn(() => Promise.resolve({ users: USERS })),
  patch: jest.fn(() => Promise.resolve({ updated: true })),
  del: jest.fn(() => Promise.resolve({ deleted: true })),
};

jest.mock('../api/client', () => ({ useApi: () => mockApi }));

function showScreen() {
  render(
    <MemoryRouter>
      <Users />
    </MemoryRouter>
  );
}

// The table row that holds a user's name, so its own buttons can be pressed.
const rowOf = (name) => screen.getByText(name).closest('tr');

beforeEach(() => {
  mockApi.get.mockImplementation(() => Promise.resolve({ users: USERS }));
  mockApi.patch.mockClear();
  mockApi.del.mockClear();
});

describe('filterUsers', () => {
  test('matches the name or the email, without caring about capital letters', () => {
    expect(filterUsers(USERS, 'ANNA').map((u) => u.user_id)).toEqual([1]);
    expect(filterUsers(USERS, 'test.org').map((u) => u.user_id)).toEqual([3]);
    expect(filterUsers(USERS, '   ')).toHaveLength(3); // an empty search keeps everyone
  });
});

describe('Users screen', () => {
  test('lists every account with its status', async () => {
    showScreen();

    expect(await screen.findByText('Anna Smith')).toBeTruthy();
    expect(screen.getByText('ben@example.com')).toBeTruthy();
    expect(within(rowOf('Anna Smith')).getByText('Active')).toBeTruthy();
    expect(within(rowOf('Chris Lee')).getByText('Suspended')).toBeTruthy();
    expect(mockApi.get).toHaveBeenCalledWith('/admin/users');
  });

  test('searching for a user and suspending them', async () => {
    showScreen();
    await screen.findByText('Anna Smith');

    // Search: only Ben is left in the table.
    fireEvent.change(screen.getByLabelText('Search users'), { target: { value: 'ben' } });
    expect(screen.queryByText('Anna Smith')).toBeNull();
    expect(screen.getByText('Ben Jones')).toBeTruthy();

    // Suspend him: the server is asked, and his row now says Suspended with a Reactivate button.
    fireEvent.click(within(rowOf('Ben Jones')).getByRole('button', { name: 'Suspend' }));
    await waitFor(() =>
      expect(mockApi.patch).toHaveBeenCalledWith('/admin/users/2', { accountStatus: 'deactivated' })
    );
    expect(await within(rowOf('Ben Jones')).findByText('Suspended')).toBeTruthy();
    expect(within(rowOf('Ben Jones')).getByRole('button', { name: 'Reactivate' })).toBeTruthy();
  });

  test('a search that matches nobody says so', async () => {
    showScreen();
    await screen.findByText('Anna Smith');

    fireEvent.change(screen.getByLabelText('Search users'), { target: { value: 'zzz' } });
    expect(screen.getByText('No user matches the search.')).toBeTruthy();
  });

  test('a suspended user can be reactivated', async () => {
    showScreen();
    await screen.findByText('Chris Lee');

    fireEvent.click(within(rowOf('Chris Lee')).getByRole('button', { name: 'Reactivate' }));
    await waitFor(() =>
      expect(mockApi.patch).toHaveBeenCalledWith('/admin/users/3', { accountStatus: 'active' })
    );
    expect(await within(rowOf('Chris Lee')).findByText('Active')).toBeTruthy();
  });

  test('delete asks for confirmation first, then deletes', async () => {
    showScreen();
    await screen.findByText('Anna Smith');

    fireEvent.click(within(rowOf('Anna Smith')).getByRole('button', { name: 'Delete' }));

    // The question is shown and nothing was deleted yet.
    expect(screen.getByText(/Are you sure you want to delete Anna Smith/)).toBeTruthy();
    expect(mockApi.del).not.toHaveBeenCalled();

    // Confirm: now the API is called and the row disappears.
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    await waitFor(() => expect(mockApi.del).toHaveBeenCalledWith('/admin/users/1'));
    await waitFor(() => expect(screen.queryByText('Anna Smith')).toBeNull());
  });

  test('closing the confirmation does not delete', async () => {
    showScreen();
    await screen.findByText('Anna Smith');

    fireEvent.click(within(rowOf('Anna Smith')).getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(mockApi.del).not.toHaveBeenCalled();
    expect(screen.getByText('Anna Smith')).toBeTruthy();
  });

  test('a failed request shows the server message, and the row stays as it was', async () => {
    mockApi.patch.mockImplementationOnce(() => Promise.reject(new Error('User not found')));
    showScreen();
    await screen.findByText('Anna Smith');

    fireEvent.click(within(rowOf('Anna Smith')).getByRole('button', { name: 'Suspend' }));

    expect((await screen.findByRole('alert')).textContent).toBe('User not found');
    expect(within(rowOf('Anna Smith')).getByText('Active')).toBeTruthy();
  });
});

describe('routing', () => {
  // A token with the same shape as the server's: header.payload.signature.
  function makeToken(role) {
    const encode = (obj) =>
      btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const payload = { user_id: 1, role, exp: Math.floor(Date.now() / 1000) + 3600 };
    return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.fake-signature`;
  }

  afterEach(() => localStorage.clear());

  test('/admin/users shows the users screen inside the admin layout, with Users in the admin bar', async () => {
    localStorage.setItem('token', makeToken('admin'));
    render(
      <MemoryRouter initialEntries={['/admin/users']}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'Users' })).toBeTruthy();
    const adminNav = screen.getByRole('navigation', { name: 'Admin navigation' });
    expect(within(adminNav).getByRole('link', { name: 'Users' }).className).toMatch(/active/);
    expect(screen.queryByRole('heading', { name: /^page not found$/i })).toBeNull();
  });
});
