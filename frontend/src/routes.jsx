// routes.jsx: the router. It maps every URL to the page that shows it.
// Two frames (layouts) are used, plus Goals, which brings its own frame (AppShell):
//   Layout      - header with navigation + footer (Landing, workouts, NotFound)
//     AdminLayout - inside Layout: the admin bar for every /admin page, admins only (week 7)
//   AuthLayout  - centred logo + footer, no navigation (Login, Register)
// To add a page later: import it and add one line to the right group.

import { Navigate, useRoutes } from 'react-router-dom';
import Layout from './components/Layout';
import AuthLayout from './components/AuthLayout';
import AdminLayout from './pages/admin/AdminLayout'; // Yanna, week 7
import Landing from './pages/Landing';     // Andreas, week 1
import NotFound from './pages/NotFound';   // Andreas, week 1
import Register from './pages/Register';
import Login from './pages/Login';
import TwoFactorSetup from './pages/TwoFactorSetup';
import TwoFactorVerify from './pages/TwoFactorVerify';
import WorkoutNew from './pages/WorkoutNew';
import WorkoutList from './pages/WorkoutList';
import Goals from './pages/Goals';             // Bogdan C, week 6
import TemplateList from './pages/admin/TemplateList'; // Andreas, week 5
import TemplateForm from './pages/admin/TemplateForm'; // Andreas, week 7
import ExercisePlans from './pages/ExercisePlans';     // Andreas, week 7
import ShareAchievement from './pages/ShareAchievement'; // Andreas, week 9
import Users from './pages/admin/Users';               // Yanna, week 7
import Profile from './pages/Profile';                 // Yanna, week 8

export const routes = [
  // Goals and History have their own frame (AppShell: logo, three-line menu, title, footer),
  // so they sit outside Layout: one header and one footer.
  { path: '/goals', element: <Goals /> },               // goals with progress (RQ11, UC07)
  { path: '/workouts', element: <WorkoutList /> },      // history (RQ07), same frame as Goals
  { path: '/exercise-plans', element: <ExercisePlans /> }, // browse the admin's plans (RQ19), same frame
  { path: '/goals/:id/share', element: <ShareAchievement /> }, // share a completed goal (UC09), same frame
    // Profile and settings (RQ05, UC04), same frame. /account, not /profile: /profile is the API address.
  { path: '/account', element: <Profile /> },
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Landing /> },
      { path: '/workouts/new', element: <WorkoutNew /> },
      // Admin only (week 7): AdminLayout is the frame of every admin page and sends
      // everyone who is not an administrator away, so the pages inside need no guard of their own.
      {
        path: '/admin',
        element: <AdminLayout />,
        children: [
          // /admin on its own opens the first admin page instead of "Page not found".
          { index: true, element: <Navigate to="/admin/templates" replace /> },
          { path: 'templates', element: <TemplateList /> },
          { path: 'templates/new', element: <TemplateForm /> },            // create a template
          { path: 'templates/:kind/:id/edit', element: <TemplateForm /> }, // edit one
          { path: 'users', element: <Users /> },             // user accounts (RQ17, RQ18, UC10)
        ],
      },
      // Must stay last: any address that matches nothing shows NotFound.
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      { path: '/register', element: <Register /> },
      { path: '/login', element: <Login /> },
      { path: '/two-factor/setup', element: <TwoFactorSetup /> },   // after signing up
      { path: '/two-factor/verify', element: <TwoFactorVerify /> },  // after each login
    ],
  },
];

// Turns the list above into the component that App.jsx mounts.
export default function AppRoutes() {
  return useRoutes(routes);
}