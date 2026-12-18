// app.js: creates the Express app and defines its routes.

// This file does NOT start the server (server.js does that).
// Keeping them separate lets the tests use the app without opening a real port.

// Each "const x = require(...)" line loads another file or library and stores what it exports under a name we can use in this file.
// "const" = constant means the name can't be changed to something else later, which protects us from overwriting it by mistake.

// Load the Express library (from node_modules), which handles web requests.
const express = require('express');

// Load our shared database connection from db/connection.js.
// "./" means "start from this file's folder" (src/).
const db = require('./db/connection');

// Calling express() creates our app. Routes are attached to this object.
const app = express();

// Lets routes read JSON sent by the frontend (for example a new workout from a form).
// Without this line, the data the frontend sends would arrive empty.
// Nothing uses it yet, but routes that receive data from the frontend (like saving a new workout) will need it.
app.use(express.json());

// The built website (middleware/site.js): a browser opening a page gets the React site,
// an API call from the site's code goes on to the routes below. Production build that runs locally.
// It must come BEFORE the routes, because pages and API routes share addresses such as /workouts.
// If the website was not built (npm run build in frontend), this does nothing.
const config = require('./config');
const { serveSite } = require('./middleware/site');
app.use(serveSite(config.frontendDist));

// Health check: a quick way to see if the backend is alive.
// Visit http://localhost:3000/health in the browser.
app.get('/health', (req, res) => {
  // "try" means: attempt this, and if anything fails,
  // jump to "catch" instead of crashing the server.
  try {
    // Ask SQLite the simplest possible question to prove it answers.
    db.prepare('SELECT 1').get();

    // Everything worked: send back status 200 (success) and JSON.
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    // The database didn't answer: send back status 500 and message "unreachable"
    res.status(500).json({ status: 'error', database: 'unreachable' });
  }
});

// The register and login routes (routes/auth.js), at /auth/register and /auth/login.
app.use('/auth', require('./routes/auth'));

// The login guard (middleware/auth.js).
const { requireAuth } = require('./middleware/auth');

// GET /me: the first protected route.
// /me is not a file. This line creates the address http://localhost:3000/me.
// requireAuth runs first. The arrow function only runs if the token is real, and by then req.user is filled in, so we just send it back.
// The website calls this when a page loads to ask "who is logged in?".
// Visit it in the browser without a token and you get 401 "Login required".
app.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// The admin routes for exercise plan templates (routes/admin.exercisePlans.js).
// requireAuth reads the token, then requireRole('admin') refuses anyone who is not an admin (403).
const { requireRole } = require('./middleware/role');
// The guard that shuts out deactivated and deleted accounts (middleware/active.js, RQ18, NFR02).
// Used on the normal user routes below, after requireRole('user').
const { requireActiveUser } = require('./middleware/active');

// The 2FA routes (routes/twofactor.js), at /auth/2fa/setup and /auth/2fa/enable.
// Moved here, under the guards, so they can use requireActiveUser like the other user routes (RQ18, NFR02):
// a deactivated or deleted account can no longer turn on 2FA with an old token.
app.use('/auth/2fa', requireAuth, requireRole('user'), requireActiveUser, require('./routes/twofactor'));

app.use('/admin/exercise-plans', requireAuth, requireRole('admin'), require('./routes/admin.exercisePlans'));

// The admin routes for goal templates (routes/admin.goalTemplates.js), behind the same two guards.
app.use('/admin/goal-templates', requireAuth, requireRole('admin'), require('./routes/admin.goalTemplates'));

// The exercise plans ordinary users can browse (routes/exercisePlans.js), read only (RQ19).
// requireAuth only: any signed-in person may read the plans the admin published (401 without a token).
app.use('/exercise-plans', requireAuth, require('./routes/exercisePlans'));

// The admin routes for user accounts (routes/admin.users.js): list, open, deactivate and delete (RQ17, RQ18, UC10).
// Behind the same two guards, so an ordinary user's token gets 403.
app.use('/admin/users', requireAuth, requireRole('admin'), require('./routes/admin.users'));

// The workout routes (routes/workouts.js), at /workouts.
// requireAuth runs first, so only logged-in users can use them (401 without a token).
// requireRole('user') keeps admins out (403): workouts and goals belong to normal users (NFR02).
app.use('/workouts', requireAuth, requireRole('user'), requireActiveUser, require('./routes/workouts'));

// The goal routes (routes/goals.js), at /goals.
// requireAuth runs first, so only logged-in users can use them (401 without a token).
app.use('/goals', requireAuth, requireRole('user'), requireActiveUser, require('./routes/goals'));


// The statistics routes (routes/stats.js), at /stats (RQ14, RQ15).
// They replace the temporary GET /stats; the answer of GET /stats stays the same.
app.use('/stats', requireAuth, requireRole('user'), requireActiveUser, require('./routes/stats'));

// The progress reports (routes/reports.js), at /reports (RQ14, RQ16).
app.use('/reports', requireAuth, requireRole('user'), requireActiveUser, require('./routes/reports'));

// Change password (routes/password.js), at PUT /me/password (UC04, NFR01).
// Same three guards as the other user routes: logged in, a normal user, and an active account.
app.use('/me/password', requireAuth, requireRole('user'), requireActiveUser, require('./routes/password'));

// The user's own profile (routes/profile.js), at GET and PUT /profile (RQ05, UC04).
// (GET /me above stays as it is: it only says who is logged in.)
app.use('/profile', requireAuth, requireRole('user'), requireActiveUser, require('./routes/profile'));

// Share an achievement (routes/share.js), at GET /share/goals/:id (UC09).
// Same three guards as the goal routes: logged in, a normal user, and an active account.
app.use('/share', requireAuth, requireRole('user'), requireActiveUser, require('./routes/share'));

// The admin's performance report about a user (routes/admin.reports.js), admins only (RQ21).
app.use('/admin/reports', requireAuth, requireRole('admin'), require('./routes/admin.reports'));


// Error handling (middleware/errors.js).
// These two lines MUST stay after all the routes: Express checks everything from top to bottom,
// so it only reaches these when no route above answered (notFound) or something broke (errorHandler).
const errors = require('./middleware/errors');
app.use(errors.notFound);
app.use(errors.errorHandler);

// With this command we share the app with the rest of the project.
// Two files get it with: const app = require('./app');
//   - server.js, which starts it listening on a port (npm start / npm run dev)
//   - tests/app.test.js, which sends it fake requests without starting it (npm test)
// This file only DEFINES the app, it never starts it. That is why the tests can check every route without opening a real port.
module.exports = app;