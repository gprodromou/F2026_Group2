// AdminLayout.jsx: the frame shared by every admin page (Yanna, week 7; NFR02, NFR05).
//
//   main header (Layout)  ->  "Administration" + the admin navigation  ->  the admin page  ->  footer
//
// It sits inside Layout in routes.jsx, so admin pages keep the same header and footer as the
// rest of the site. Every admin page is a child route of /admin, so adding one is two lines:
// one route in routes.jsx and one entry in ADMIN_SECTIONS below.
//
// It also turns away anyone who is not an administrator, using RequireAdmin
// (signed out -> /login, signed in as a normal user -> /). Because the check is here, an admin
// page no longer needs its own <RequireAdmin> wrapper: being inside the layout is enough.
// This only decides what the SCREEN shows; the server still answers 403 to non-admins
// (middleware/role.js), so the real lock is on the backend.

import { NavLink, Outlet } from 'react-router-dom';
import RequireAdmin from '../../components/RequireAdmin';
import './AdminLayout.css';

// The admin pages, in the order the navigation shows them.
// The users screen (Users.jsx, RQ17/RQ18) is added here when it is built on Bogdan C's DataTable.
export const ADMIN_SECTIONS = [
  { to: '/admin/templates', label: 'Templates' }, // Andreas, weeks 5-7
];

export default function AdminLayout() {
  return (
    <RequireAdmin>
      <div className="admin-layout">
        <div className="admin-layout__bar">
          <p className="admin-layout__label">Administration</p>
          <nav className="admin-layout__nav" aria-label="Admin navigation">
            {ADMIN_SECTIONS.map((section) => (
              <NavLink key={section.to} to={section.to} className="admin-layout__link">
                {section.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* The admin page for the current address is drawn here. */}
        <div className="admin-layout__page">
          <Outlet />
        </div>
      </div>
    </RequireAdmin>
  );
}
