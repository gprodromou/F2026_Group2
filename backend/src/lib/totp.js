// totp.js: the 6-digit code checker for 2FA (UC14), used by routes/auth.js and routes/twofactor.js.
// window: 1 means a code is also accepted one step (30 seconds) before or after the current one.
// So a code that runs out while the user is typing it, or a phone clock a few seconds off, still works.
// An older or a made-up code is still refused.
const { authenticator } = require('otplib');

authenticator.options = { window: 1 };

module.exports = { authenticator };
