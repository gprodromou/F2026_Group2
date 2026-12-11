// Users.jsx: the admin users screen (Yanna, week 7; RQ17, RQ18, UC10).
//
//   search box  ->  Bogdan C's DataTable of every user account (sortable, 10 a page)
//   each row:  Name, Email, Status, and the actions Suspend / Reactivate and Delete
//
// It talks to George's admin routes (backend/src/routes/admin.users.js) through the API client:
//   GET    /admin/users        the list                 -> { users: [...] }
//   PATCH  /admin/users/:id    { accountStatus }        suspend ('deactivated') or reactivate ('active')
//   DELETE /admin/users/:id    the account and all its workouts, goals and reports
//
// - "Suspend" is what the backend calls deactivating: the account stays, but it can no longer log in.
// - Delete cannot be undone, so it asks "Are you sure?" first (the same Modal as the templates screen).
// - The search only filters the list already on screen (by name or email), so typing sends no requests.
// - Only ordinary users are listed: administrators are kept in their own table on the server.
// The page sits inside AdminLayout (routes.jsx), which already sends non-admins away.

import { useEffect, useMemo, useState } from 'react';
import { useApi } from '../../api/client';
import { Button, Input, Modal, Spinner } from '../../components/ui';
import DataTable from '../../components/admin/DataTable';
import './Users.css';

const USERS_PATH = '/admin/users';

// What the admin sees for each account_status the server sends.
const STATUS_TEXT = { active: 'Active', deactivated: 'Suspended' };

// Keeps the users whose name or email contains the search text (capital letters do not matter).
// Exported so the test can check it on its own.
export function filterUsers(users, search) {
  const text = search.trim().toLowerCase();
  if (!text) return users;
  return users.filter(
    (user) =>
      String(user.name || '').toLowerCase().includes(text) ||
      String(user.email || '').toLowerCase().includes(text)
  );
}

export default function Users() {
  const api = useApi();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');          // a message to show if a request fails
  const [search, setSearch] = useState('');
  const [toDelete, setToDelete] = useState(null);  // the user waiting for confirmation, or null

  // When the screen opens: ask the server for every account.
  useEffect(() => {
    async function load() {
      try {
        const data = await api.get(USERS_PATH);
        setUsers(Array.isArray(data.users) ? data.users : []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [api]);

  // Suspend or reactivate one account. On success, only that row changes on screen.
  async function setStatus(user, accountStatus) {
    setError('');
    try {
      await api.patch(`${USERS_PATH}/${user.user_id}`, { accountStatus });
      setUsers((list) =>
        list.map((u) => (u.user_id === user.user_id ? { ...u, account_status: accountStatus } : u))
      );
    } catch (err) {
      setError(err.message);
    }
  }

  // The admin pressed "Yes, delete" in the confirmation window.
  async function confirmDelete() {
    const user = toDelete;
    setToDelete(null); // close the confirmation window
    setError('');
    try {
      await api.del(`${USERS_PATH}/${user.user_id}`);
      setUsers((list) => list.filter((u) => u.user_id !== user.user_id));
    } catch (err) {
      setError(err.message);
    }
  }

  const visible = useMemo(() => filterUsers(users, search), [users, search]);

  // The table's columns (Bogdan C's DataTable). Status sorts by the word shown, Actions does not sort.
  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'email', label: 'Email' },
    {
      key: 'account_status',
      label: 'Status',
      render: (user) => STATUS_TEXT[user.account_status] || user.account_status,
      sortValue: (user) => STATUS_TEXT[user.account_status] || user.account_status,
    },
    {
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (user) => (
        <span className="admin-users__actions">
          {user.account_status === 'deactivated' ? (
            <Button variant="secondary" onClick={() => setStatus(user, 'active')}>
              Reactivate
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => setStatus(user, 'deactivated')}>
              Suspend
            </Button>
          )}
          <Button variant="secondary" onClick={() => setToDelete(user)}>
            Delete
          </Button>
        </span>
      ),
    },
  ];

  if (loading) return <Spinner label="Loading users..." />;

  return (
    <section className="admin-users">
      <h1>Users</h1>

      {error && <p role="alert">{error}</p>}

      <Input
        id="user-search"
        type="search"
        label="Search users"
        placeholder="Name or email"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <DataTable
        caption="All user accounts"
        columns={columns}
        rows={visible}
        rowKey="user_id"
        pageSize={10}
        emptyText={search.trim() ? 'No user matches the search.' : 'No users yet.'}
        initialSort={{ key: 'name', direction: 'asc' }}
      />

      {/* The confirmation window. "Close" (from Modal) cancels, "Yes, delete" goes ahead. */}
      <Modal open={toDelete !== null} title="Delete user" onClose={() => setToDelete(null)}>
        {toDelete && (
          <p>
            Are you sure you want to delete {toDelete.name} ({toDelete.email})? Their workouts, goals and
            reports are deleted too, and this cannot be undone.
          </p>
        )}
        <Button onClick={confirmDelete}>Yes, delete</Button>
      </Modal>
    </section>
  );
}
