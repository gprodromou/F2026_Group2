// auth.js: this file lets a user create an account and log in.
// Register (POST /auth/register):
//   - account created            -> answer 201 (Created)
//   - name, email or password missing -> answer 400 (Bad request)
//   - email is already used      -> answer 409 (Conflict)
// Login (POST /auth/login):
//   - email and password correct -> answer 200 (OK) and a token
//   - email or password wrong    -> answer 401 (Not allowed)
// This file has no SQL. All the database code is in db/users.js.

const express = require('express');
const users = require('../db/users');
const admins = require('../db/admins');
const password = require('../auth/password');
const jwt = require('../auth/jwt');
// NFR04: the input checks run before register (middleware/validate.js, schemas/register.js).
const { validate } = require('../middleware/validate');
const { checkRegister } = require('../schemas/register');
// The 6-digit 2FA code checker (lib/totp.js, a small setup of the otplib library).
const { authenticator } = require('../lib/totp');

const router = express.Router();

// ---------- REGISTER ----------
router.post('/register', validate(checkRegister), async (req, res) => {
  // The data the frontend sent (as JSON).
  const body = req.body || {};

  // 1. The email must not be used already (RQ02).
  // Emails are not case-sensitive: X@Mail.com and x@mail.com are the same address (RQ02).
  // So we always save and compare them in small letters, without spaces.
  body.email = body.email.trim().toLowerCase();
  const existingUser = users.findUserByEmail(body.email);
  if (existingUser) {
    return res.status(409).json({ error: 'This email is already registered' });
  }

  // 2. Hash the password. We never save the real password (NFR01).
  const passwordHash = await password.hashPassword(body.password);

  // 3. Save the new user in the database.
  const userId = users.createUser({
    name: body.name,
    email: body.email,
    passwordHash: passwordHash,
    dateOfBirth: body.dateOfBirth,
    height: body.height,
    weight: body.weight,
  });

  // 4. Answer 201 ("created") with the new user's id.
  res.status(201).json({ userId: userId });
});

//  LOGIN Function
router.post('/login', async (req, res) => {
  const body = req.body || {};

  // 1. Email and password must be filled in.
  if (!body.email || !body.password) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }

  // 2. Find the user with this email.
  // Emails are not case-sensitive: X@Mail.com and x@mail.com are the same address (RQ02).
  // So we always save and compare them in small letters, without spaces.
  body.email = body.email.trim().toLowerCase();
   const user = users.findUserByEmail(body.email);

  // Not a user? Then maybe it is an admin (admins are in their own table).
  if (!user) {
    const admin = admins.findAdminByEmail(body.email);
    if (!admin) {
      return res.status(401).json({ error: 'Wrong email or password' });
    }

    // Check the admin's password against the saved hash.
    const adminCorrect = await password.checkPassword(body.password, admin.password_hash);
    if (!adminCorrect) {
      return res.status(401).json({ error: 'Wrong email or password' });
    }

    // Correct: give back a token with the role 'admin' (NFR02).
    // The admin pages (requireRole('admin')) only let this kind of token in.
    const adminToken = jwt.createToken({ user_id: admin.admin_id, role: 'admin' });
    return res.status(200).json({ token: adminToken });
  }

  // 3. Check the password against the saved hash.
  const correct = await password.checkPassword(body.password, user.password_hash);
  if (!correct) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  // 3b. A deactivated account cannot log in (RQ18). 403: we know who you are, but you are not allowed.
  // Checked after the password, so a stranger can't use this to find out which emails are deactivated.
  if (user.account_status === 'deactivated') {
    return res.status(403).json({ error: 'This account is deactivated' });
  }

  // 4. 2FA check (UC14): if this user has 2FA on (totp_enabled is 1),
  //    they must also send the 6-digit code from their phone app.
  if (user.totp_enabled === 1) {
    // No code sent -> refuse with 401.
    if (!body.code) {
      return res.status(401).json({ error: '2FA code required' });
    }
    // Wrong code -> refuse with 401.
    if (!authenticator.check(String(body.code), user.totp_secret)) {
      return res.status(401).json({ error: 'Wrong 2FA code' });
    }
  }

  // 5. Everything is correct: give back a token.
  const token = jwt.createToken(user);
  res.status(200).json({ token: token });
});

module.exports = router;