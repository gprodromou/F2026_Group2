// site.js: serves the built React website from Express (production build, runs locally).
// After "npm run build" in the frontend folder, the website is in frontend/dist:
// one index.html plus the JavaScript and CSS files it loads.
//
// The tricky part: pages and API routes share addresses. /workouts is a page (the history screen)
// AND an API route (the list of workouts). So we use the same rule as Vite (frontend/vite.config.mjs):
//   - the browser opening or reloading a page asks for text/html -> send the website (index.html)
//   - a fetch() from our code asks for JSON (or anything else)    -> go on to the API routes
// React then reads the address and shows the right screen.

const fs = require('fs');     // Node's file tools, to check that the website was built.
const path = require('path'); // Joins a folder and a file name the right way on Mac and Windows.
const express = require('express');

function serveSite(folder) {
  const router = express.Router();
  const indexFile = path.join(folder, 'index.html');

  // No build yet (or during the tests): give back an empty router, so nothing changes.
  if (!fs.existsSync(indexFile)) {
    return router;
  }

  // 1. The files the page loads (JavaScript, CSS, images), for example /assets/index-abc123.js.
  // index: false means "/" is NOT answered here, but by rule 2 below, like every other page.
  router.use(express.static(folder, { index: false }));

  // 2. A page request gets the website. /health stays JSON, so it can still be checked in the browser.
  router.use((req, res, next) => {
    const accept = req.headers.accept || '';
    if (req.method === 'GET' && accept.includes('text/html') && req.path !== '/health') {
      return res.sendFile(indexFile);
    }
    next(); // not a page: go on to the API routes
  });

  return router;
}

module.exports = { serveSite };
